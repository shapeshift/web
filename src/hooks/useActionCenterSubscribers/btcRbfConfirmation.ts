import { btcChainId, fromAccountId } from '@shapeshiftoss/caip'
import { TxStatus } from '@shapeshiftoss/unchained-client'

import type { Action, GenericTransactionAction } from '@/state/slices/actionSlice/types'
import { ActionStatus, isSendAction } from '@/state/slices/actionSlice/types'
import type { TxHistoryById } from '@/state/slices/txHistorySlice/txHistorySlice'
import { serializeTxIndex } from '@/state/slices/txHistorySlice/utils'

type RbfAttempt = {
  txHash: string
  action: GenericTransactionAction | undefined
}

type BtcRbfConfirmation = {
  confirmedTxHash: string
  confirmedAction: GenericTransactionAction | undefined
  replacedActions: GenericTransactionAction[]
  droppedTxHashes: string[]
}

export const resolveBtcRbfConfirmation = (
  action: GenericTransactionAction,
  actionsById: Record<string, Action>,
  txs: TxHistoryById,
): BtcRbfConfirmation | undefined => {
  const { accountId, chainId, replacesTxHash } = action.transactionMetadata
  if (chainId !== btcChainId || !replacesTxHash) return

  const candidates = Object.values(actionsById).filter(
    (candidate): candidate is GenericTransactionAction =>
      isSendAction(candidate) && candidate.transactionMetadata.accountId === accountId,
  )
  const findAction = (txHash: string) =>
    candidates.find(candidate => candidate.transactionMetadata.txHash === txHash)

  const attempts: RbfAttempt[] = []
  const visitedTxHashes = new Set<string>()
  let current: RbfAttempt | undefined = { txHash: action.transactionMetadata.txHash, action }

  while (current && !visitedTxHashes.has(current.txHash)) {
    visitedTxHashes.add(current.txHash)
    attempts.push(current)
    const previousTxHash: string | undefined = current.action?.transactionMetadata.replacesTxHash
    current = previousTxHash
      ? { txHash: previousTxHash, action: findAction(previousTxHash) }
      : undefined
  }

  const accountAddress = fromAccountId(accountId).account
  const toTxId = (txHash: string) => serializeTxIndex(accountId, txHash, accountAddress)
  const confirmed = attempts.find(
    attempt => txs[toTxId(attempt.txHash)]?.status === TxStatus.Confirmed,
  )
  if (!confirmed) return

  const losingAttempts = attempts.filter(attempt => attempt !== confirmed)
  const isUnsettled = (
    attemptAction: GenericTransactionAction | undefined,
  ): attemptAction is GenericTransactionAction =>
    attemptAction?.status === ActionStatus.Pending ||
    (attemptAction?.status === ActionStatus.Replaced &&
      attemptAction.transactionMetadata.replacedByTxHash !== confirmed.txHash)

  return {
    confirmedTxHash: confirmed.txHash,
    confirmedAction: confirmed.action,
    replacedActions: losingAttempts.map(attempt => attempt.action).filter(isUnsettled),
    droppedTxHashes: losingAttempts.map(attempt => attempt.txHash),
  }
}
