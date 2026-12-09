import { btcChainId, fromAccountId } from '@shapeshiftoss/caip'
import { TxStatus } from '@shapeshiftoss/unchained-client'

import type { Action, GenericTransactionAction } from '@/state/slices/actionSlice/types'
import { ActionStatus, isSendAction } from '@/state/slices/actionSlice/types'
import type { TxHistoryById } from '@/state/slices/txHistorySlice/txHistorySlice'
import { serializeTxIndex } from '@/state/slices/txHistorySlice/utils'

type BtcRbfConfirmation = {
  confirmedAction: GenericTransactionAction
  replacedActions: GenericTransactionAction[]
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
      isSendAction(candidate) &&
      candidate.transactionMetadata.accountId === accountId &&
      candidate.transactionMetadata.chainId === chainId,
  )
  const chain: GenericTransactionAction[] = []
  const visited = new Set<string>()

  for (
    let current: GenericTransactionAction | undefined = action;
    current && !visited.has(current.id);
    current = candidates.find(
      candidate =>
        candidate.transactionMetadata.txHash === current?.transactionMetadata.replacesTxHash,
    )
  ) {
    visited.add(current.id)
    chain.push(current)
  }

  const accountAddress = fromAccountId(accountId).account
  const confirmedAction = chain.find(candidate => {
    const index = serializeTxIndex(accountId, candidate.transactionMetadata.txHash, accountAddress)
    return txs[index]?.status === TxStatus.Confirmed
  })
  if (!confirmedAction) return

  return {
    confirmedAction: {
      ...confirmedAction,
      transactionMetadata: { ...confirmedAction.transactionMetadata, replacedByTxHash: undefined },
    },
    replacedActions: chain.filter(
      candidate =>
        candidate.id !== confirmedAction.id &&
        (candidate.status === ActionStatus.Pending || candidate.status === ActionStatus.Replaced),
    ),
  }
}
