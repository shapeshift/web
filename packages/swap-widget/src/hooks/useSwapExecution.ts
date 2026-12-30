import { useEffect, useRef } from 'react'
import type { Hex, WalletClient } from 'viem'
import { getAddress } from 'viem'

import { switchOrAddChain, VIEM_CHAINS_BY_ID } from '../constants/viemChains'
import { useSwapWallet } from '../contexts/SwapWalletContext'
import { SwapMachineCtx } from '../machines/SwapMachineContext'
import type { EvmTransactionData } from '../types'
import { getErrorMessage } from '../utils/errors'

const executeEvm = async (
  txData: EvmTransactionData,
  walletClient: unknown,
  walletAddress: string | undefined,
  isSessionActive: () => boolean,
): Promise<string | undefined> => {
  if (!walletClient || !walletAddress) throw new Error('No wallet connected')

  if (!txData.to || !txData.data) {
    console.error('Incomplete EVM transaction data', txData)
    throw new Error('Failed to execute swap — please try again')
  }

  const client = walletClient as WalletClient
  const requiredChainId = txData.chainId

  const currentChainId = await client.getChainId()
  if (!isSessionActive()) return undefined
  if (currentChainId !== requiredChainId) {
    await switchOrAddChain(client, requiredChainId)
    if (!isSessionActive()) return undefined
  }

  const chain = VIEM_CHAINS_BY_ID[requiredChainId]
  if (!chain) {
    console.error('Missing viem chain config for EVM chain ID', requiredChainId)
    throw new Error('This network is not yet supported — please try a different route')
  }

  return client.sendTransaction({
    to: getAddress(txData.to),
    data: txData.data as Hex,
    value: BigInt(txData.value ?? '0'),
    gas: txData.gasLimit ? BigInt(txData.gasLimit) : undefined,
    chain,
    account: getAddress(walletAddress),
  })
}

const requireWallet = <Wallet>(wallet: Wallet | undefined, chainName: string): Wallet => {
  if (!wallet) throw new Error(`${chainName} wallet not connected`)
  return wallet
}

export const useSwapExecution = () => {
  const stateValue = SwapMachineCtx.useSelector(s => s.value)
  const currentSessionId = SwapMachineCtx.useSelector(s => s.context.sessionId)
  const actorRef = SwapMachineCtx.useActorRef()

  const { evm, bitcoin, solana } = useSwapWallet()
  const { walletClient, address: walletAddress } = evm

  const activeSessionRef = useRef<number | null>(null)

  useEffect(() => {
    const snap = actorRef.getSnapshot()
    const sessionId = snap.context.sessionId
    if (!snap.matches('executing') || activeSessionRef.current === sessionId) return
    activeSessionRef.current = sessionId

    const isCurrentSession = () => actorRef.getSnapshot().context.sessionId === sessionId
    const isSessionActive = () => isCurrentSession() && actorRef.getSnapshot().matches('executing')

    const executeSwap = async () => {
      try {
        const quote = actorRef.getSnapshot().context.quote
        if (!quote) {
          console.error('Reached executing state without a quote in context')
          if (!isCurrentSession()) return
          actorRef.send({
            type: 'EXECUTE_ERROR',
            error: 'Failed to execute swap — please try again',
            sessionId,
          })
          return
        }

        if (Date.now() >= quote.expiresAt) {
          if (!isCurrentSession()) return
          actorRef.send({ type: 'QUOTE_EXPIRED', sessionId })
          return
        }

        const txData = quote.steps[0]?.transactionData
        if (!txData) {
          console.error('Quote missing transactionData in steps[0]', quote)
          if (!isCurrentSession()) return
          actorRef.send({
            type: 'EXECUTE_ERROR',
            error: 'Failed to execute swap — please try again',
            sessionId,
          })
          return
        }

        const txHash = await ((): Promise<string | undefined> => {
          switch (txData.type) {
            case 'evm':
              return executeEvm(txData, walletClient, walletAddress, isSessionActive)
            case 'utxo':
              return requireWallet(bitcoin, 'Bitcoin').sendTransaction(txData)
            case 'solana_instructions':
              return requireWallet(solana, 'Solana').sendInstructions(txData)
            case 'solana_serialized_tx':
              return requireWallet(solana, 'Solana').sendSerializedTransaction(txData)
            case 'cosmossdk_msg_send':
            case 'cosmossdk_msg_deposit':
            case 'tron':
              throw new Error('This swap is not yet supported — please try a different route')
            default: {
              const _exhaustive: never = txData
              console.error(
                'Unhandled transaction data type',
                (_exhaustive as { type?: string }).type,
              )
              throw new Error('Failed to execute swap — please try again')
            }
          }
        })()

        if (!isSessionActive() || !txHash) return
        actorRef.send({ type: 'EXECUTE_SUCCESS', txHash, sessionId })
      } catch (error) {
        if (!isCurrentSession()) return
        actorRef.send({
          type: 'EXECUTE_ERROR',
          error: getErrorMessage(error, 'Failed to execute swap — please try again'),
          sessionId,
        })
      } finally {
        if (activeSessionRef.current === sessionId) {
          activeSessionRef.current = null
        }
      }
    }

    executeSwap()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-fire on state machine transitions or new sessions; wallet handles close over the latest render
  }, [stateValue, currentSessionId])
}
