import groupBy from 'lodash/groupBy'
import type { PersistPartial } from 'redux-persist/es/persistReducer'

import type { TxHistory } from '@/state/slices/txHistorySlice/txHistorySlice'
import { deserializeTxIndex } from '@/state/slices/txHistorySlice/utils'

// Indexes the stored txs by account once, rather than refetching the whole tx history
export const addTxIndexesByAccountId = (
  state: TxHistory & PersistPartial,
): TxHistory & PersistPartial => {
  const byAccountId = groupBy(state.txs.ids, txIndex => deserializeTxIndex(txIndex).accountId)

  return { ...state, txs: { ...state.txs, byAccountId } }
}
