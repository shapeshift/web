import { useEffect, useRef } from 'react'
import type { WalletClient } from 'viem'
import { createPublicClient, http } from 'viem'

import { getBaseAsset } from '../constants/chains'
import { switchOrAddChain, VIEM_CHAINS_BY_ID } from '../constants/viemChains'
import { useSwapWallet } from '../contexts/SwapWalletContext'
import { SwapMachineCtx } from '../machines/SwapMachineContext'
import { getEvmNetworkId } from '../types'
import { getErrorMessage } from '../utils/errors'

export const useSwapApproval = () => {
  const stateValue = SwapMachineCtx.useSelector(s => s.value)
  const currentSessionId = SwapMachineCtx.useSelector(s => s.context.sessionId)
  const actorRef = SwapMachineCtx.useActorRef()

  const { evm } = useSwapWallet()
  const { walletClient, address: walletAddress } = evm

  const activeSessionRef = useRef<number | null>(null)

  useEffect(() => {
    const snap = actorRef.getSnapshot()
    const sessionId = snap.context.sessionId
    if (!snap.matches('approving') || activeSessionRef.current === sessionId) return
    activeSessionRef.current = sessionId

    const isCurrentSession = () => actorRef.getSnapshot().context.sessionId === sessionId
    const isSessionActive = () => isCurrentSession() && actorRef.getSnapshot().matches('approving')

    const executeApproval = async () => {
      try {
        if (!walletClient || !walletAddress) {
          if (!isCurrentSession()) return
          actorRef.send({ type: 'APPROVAL_ERROR', error: 'No wallet connected', sessionId })
          return
        }

        const { quote, sellAsset, sellAmountBaseUnit } = actorRef.getSnapshot().context

        if (!quote?.approval?.spender) {
          if (!isCurrentSession()) return
          actorRef.send({
            type: 'APPROVAL_ERROR',
            error: 'Could not prepare the approval — please try again',
            sessionId,
          })
          return
        }

        if (!sellAmountBaseUnit || sellAmountBaseUnit === '0') {
          if (!isCurrentSession()) return
          actorRef.send({
            type: 'APPROVAL_ERROR',
            error: 'Could not prepare the approval — please try again',
            sessionId,
          })
          return
        }

        // api-supplied approvals are exact and in broadcast order (reset-then-approve for USDT-likes)
        const approvalTxs = quote.approval.approvalTxs
        if (!approvalTxs?.length) {
          if (!isCurrentSession()) return
          actorRef.send({
            type: 'APPROVAL_ERROR',
            error: 'Could not prepare the approval — please try again',
            sessionId,
          })
          return
        }

        const requiredChainId = getEvmNetworkId(sellAsset.chainId)
        const client = walletClient as WalletClient

        const currentChainId = await client.getChainId()
        if (!isSessionActive()) return
        if (currentChainId !== requiredChainId) {
          await switchOrAddChain(client, requiredChainId)
          if (!isSessionActive()) return
        }

        const baseAsset = getBaseAsset(sellAsset.chainId)
        const nativeCurrency = baseAsset
          ? { name: baseAsset.name, symbol: baseAsset.symbol, decimals: baseAsset.precision }
          : { name: 'ETH', symbol: 'ETH', decimals: 18 }

        const viemChain = VIEM_CHAINS_BY_ID[requiredChainId]
        const chain = viemChain ?? {
          id: requiredChainId,
          name: baseAsset?.networkName ?? baseAsset?.name ?? 'Chain',
          nativeCurrency,
          rpcUrls: { default: { http: [] } },
        }

        const rpcUrl = chain.rpcUrls?.default?.http?.[0]
        const publicClient = createPublicClient({
          chain,
          transport: rpcUrl ? http(rpcUrl) : http(),
        })

        let approvalHash: `0x${string}` | undefined
        for (const [index, approvalTx] of approvalTxs.entries()) {
          if (!isSessionActive()) return
          actorRef.send({ type: 'APPROVAL_TX_STARTED', index, sessionId })
          approvalHash = await client.sendTransaction({
            to: approvalTx.to as `0x${string}`,
            data: approvalTx.data as `0x${string}`,
            value: BigInt(approvalTx.value),
            chain,
            account: walletAddress as `0x${string}`,
          })
          const receipt = await publicClient.waitForTransactionReceipt({ hash: approvalHash })
          if (!isSessionActive()) return
          if (receipt.status !== 'success') throw new Error('Approval transaction reverted')
        }

        if (!isSessionActive()) return
        if (!approvalHash) throw new Error('Expected at least one approval transaction')

        actorRef.send({ type: 'APPROVAL_SUCCESS', txHash: approvalHash, sessionId })
      } catch (error) {
        if (!isCurrentSession()) return
        actorRef.send({
          type: 'APPROVAL_ERROR',
          error: getErrorMessage(error, 'Approval failed'),
          sessionId,
        })
      } finally {
        if (activeSessionRef.current === sessionId) {
          activeSessionRef.current = null
        }
      }
    }

    executeApproval()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-fire on state machine transitions or new sessions; wallet handles close over the latest render
  }, [stateValue, currentSessionId])
}
