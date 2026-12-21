import type { Provider } from '@reown/appkit-adapter-solana/react'
import type { AddressLookupTableAccount, Connection } from '@solana/web3.js'
import {
  ComputeBudgetProgram,
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from '@solana/web3.js'

import type { SolanaSerializedTxTransactionData, SolanaTransactionData } from '../../types'
import { getErrorMessage, isUserRejection } from '../../utils/errors'

export type SolanaSigner = {
  provider: Provider
  address: string
  connection: Connection
}

const send = async (
  { provider, connection }: SolanaSigner,
  transaction: VersionedTransaction,
): Promise<string> => {
  try {
    const signature = await provider.sendTransaction(transaction, connection)
    if (!signature) throw new Error('Transaction submitted but no signature returned')
    return signature
  } catch (error) {
    if (isUserRejection(getErrorMessage(error, ''))) throw new Error('Transaction rejected by user')
    throw error
  }
}

export const sendInstructions = async (
  txData: SolanaTransactionData,
  signer: SolanaSigner,
): Promise<string> => {
  const { address, connection } = signer

  const instructions = txData.instructions.map(ix => {
    return new TransactionInstruction({
      keys: ix.keys.map(key => ({
        pubkey: new PublicKey(key.pubkey),
        isSigner: key.isSigner,
        isWritable: key.isWritable,
      })),
      programId: new PublicKey(ix.programId),
      data: Buffer.from(ix.data, 'base64'),
    })
  })

  // Quote instructions carry the static compute unit limit - append only the dynamic priority
  // fee here; plain native transfers carry no compute budget and broadcast without one
  const includeComputeBudget = instructions.some(ix =>
    ix.programId.equals(ComputeBudgetProgram.programId),
  )

  if (includeComputeBudget) {
    const recentFees = await connection.getRecentPrioritizationFees()
    const fees = recentFees
      .map(fee => fee.prioritizationFee)
      .filter(fee => fee > 0)
      .sort((a, b) => a - b)
    // 75th percentile of recent fees approximates a fast priority fee
    const priorityFee = fees[Math.floor(fees.length * 0.75)] ?? 0

    if (priorityFee > 0) {
      instructions.push(ComputeBudgetProgram.setComputeUnitPrice({ microLamports: priorityFee }))
    }
  }

  const lookupTableAccounts = (
    await Promise.all(
      txData.addressLookupTableAddresses.map(async lookupTableAddress => {
        const { value } = await connection.getAddressLookupTable(new PublicKey(lookupTableAddress))
        return value
      }),
    )
  ).filter((account): account is AddressLookupTableAccount => account !== null)

  const { blockhash } = await connection.getLatestBlockhash('confirmed')

  const message = new TransactionMessage({
    payerKey: new PublicKey(address),
    recentBlockhash: blockhash,
    instructions,
  }).compileToV0Message(lookupTableAccounts)

  return send(signer, new VersionedTransaction(message))
}

export const sendSerializedTransaction = (
  txData: SolanaSerializedTxTransactionData,
  signer: SolanaSigner,
): Promise<string> =>
  send(
    signer,
    VersionedTransaction.deserialize(new Uint8Array(Buffer.from(txData.serializedTx, 'base64'))),
  )
