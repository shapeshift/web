import { fromAssetId, isAssetReference, solanaChainId } from '@shapeshiftoss/caip'
import type { solana } from '@shapeshiftoss/chain-adapters'
import type { Asset } from '@shapeshiftoss/types'
import { bn } from '@shapeshiftoss/utils'
import type { Result } from '@sniptt/monads'
import { Err, Ok } from '@sniptt/monads'
import { PublicKey, TransactionInstruction } from '@solana/web3.js'
import { zeroAddress } from 'viem'

import type { SwapErrorRight } from '../../../types'
import { TradeQuoteError } from '../../../types'
import { makeSwapErrorRight } from '../../../utils'
import {
  ACROSS_SOLANA_DEPOSIT_ACCOUNT_SIZE,
  ACROSS_SOLANA_NATIVE_TOKEN_ADDRESS,
  chainIdToAcrossChainId,
  DEFAULT_ACROSS_EVM_USER_ADDRESS,
  DEFAULT_ACROSS_SOLANA_USER_ADDRESS,
} from '../constant'
import type { AcrossSolanaInstruction } from './types'

export const getAcrossAssetAddress = (assetId: string): string => {
  const { chainId, assetReference } = fromAssetId(assetId)

  if (!isAssetReference(assetReference)) return assetReference

  return chainId === solanaChainId ? ACROSS_SOLANA_NATIVE_TOKEN_ADDRESS : zeroAddress
}

export const getDefaultUserAddress = (chainId: string): string => {
  if (chainId === solanaChainId) return DEFAULT_ACROSS_SOLANA_USER_ADDRESS
  return DEFAULT_ACROSS_EVM_USER_ADDRESS
}

export const assertValidTrade = ({
  sellAsset,
  buyAsset,
  isSolanaEnabled,
}: {
  sellAsset: Asset
  buyAsset: Asset
  isSolanaEnabled: boolean
}): Result<{ sellAcrossChainId: number; buyAcrossChainId: number }, SwapErrorRight> => {
  if (sellAsset.chainId === buyAsset.chainId) {
    return Err(
      makeSwapErrorRight({
        message: 'Across does not support same-chain swaps',
        code: TradeQuoteError.UnsupportedTradePair,
      }),
    )
  }

  const sellAcrossChainId = chainIdToAcrossChainId[sellAsset.chainId]
  const buyAcrossChainId = chainIdToAcrossChainId[buyAsset.chainId]

  if (sellAcrossChainId === undefined) {
    return Err(
      makeSwapErrorRight({
        message: `Sell asset chain '${sellAsset.chainId}' not supported by Across`,
        code: TradeQuoteError.UnsupportedChain,
      }),
    )
  }

  if (buyAcrossChainId === undefined) {
    return Err(
      makeSwapErrorRight({
        message: `Buy asset chain '${buyAsset.chainId}' not supported by Across`,
        code: TradeQuoteError.UnsupportedChain,
      }),
    )
  }

  const isSolanaRoute = sellAsset.chainId === solanaChainId || buyAsset.chainId === solanaChainId

  if (isSolanaRoute && !isSolanaEnabled) {
    return Err(
      makeSwapErrorRight({
        message: 'Across Solana routes are not enabled',
        code: TradeQuoteError.UnsupportedChain,
      }),
    )
  }

  return Ok({ sellAcrossChainId, buyAcrossChainId })
}

export const convertAcrossSolanaInstruction = (
  instruction: AcrossSolanaInstruction,
): TransactionInstruction =>
  new TransactionInstruction({
    programId: new PublicKey(instruction.programId),
    keys: instruction.accounts.map(({ address, role }) => ({
      pubkey: new PublicKey(address),
      isSigner: role === 'readonly_signer' || role === 'writable_signer',
      isWritable: role === 'writable' || role === 'writable_signer',
    })),
    data: Buffer.from(instruction.data, 'base64'),
  })

let depositAccountRentLamports: Promise<number> | undefined

export const withDepositAccountRent = async (
  adapter: solana.ChainAdapter,
  transactionFeeCryptoBaseUnit: string,
): Promise<string> => {
  depositAccountRentLamports ??= adapter
    .getConnection()
    .getMinimumBalanceForRentExemption(ACROSS_SOLANA_DEPOSIT_ACCOUNT_SIZE)
    .catch(error => {
      depositAccountRentLamports = undefined
      throw error
    })

  return bn(transactionFeeCryptoBaseUnit)
    .plus(await depositAccountRentLamports)
    .toFixed(0)
}
