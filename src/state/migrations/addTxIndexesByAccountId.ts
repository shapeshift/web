import type { AccountId } from '@shapeshiftoss/caip'
import type { PartialRecord } from '@shapeshiftoss/types'
import type { PersistPartial } from 'redux-persist/es/persistReducer'

import type { TxHistory, TxId } from '@/state/slices/txHistorySlice/txHistorySlice'
import { deserializeTxIndex } from '@/state/slices/txHistorySlice/utils'

// Indexes the stored txs by account once, rather than refetching the whole tx history
export const addTxIndexesByAccountId = (
  state: TxHistory & PersistPartial,
): TxHistory & PersistPartial => {
  const byAccountId: PartialRecord<AccountId, TxId[]> = {}
  state.txs.ids.forEach(txIndex => {
    ;(byAccountId[deserializeTxIndex(txIndex).accountId] ??= []).push(txIndex)
  })

  return { ...state, txs: { ...state.txs, byAccountId } }
}
