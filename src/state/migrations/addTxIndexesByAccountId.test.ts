import type { PersistPartial } from 'redux-persist/es/persistReducer'
import { describe, expect, it } from 'vitest'

import { addTxIndexesByAccountId } from './addTxIndexesByAccountId'

import type { TxHistory } from '@/state/slices/txHistorySlice/txHistorySlice'
import { serializeTxIndex } from '@/state/slices/txHistorySlice/utils'
import { BtcSend, EthReceive, EthSend } from '@/test/mocks/txs'

describe('addTxIndexesByAccountId', () => {
  it('indexes every stored tx by its account, newest first', () => {
    const ethAccountId = `${EthSend.chainId}:0xdef1cafe`
    const btcAccountId = `${BtcSend.chainId}:zpub`
    const ethSendIndex = serializeTxIndex(ethAccountId, EthSend.txid, EthSend.pubkey)
    const ethReceiveIndex = serializeTxIndex(ethAccountId, EthReceive.txid, EthReceive.pubkey)
    const btcSendIndex = serializeTxIndex(btcAccountId, BtcSend.txid, BtcSend.pubkey)
    const state = {
      txs: {
        byId: { [ethSendIndex]: EthSend, [ethReceiveIndex]: EthReceive, [btcSendIndex]: BtcSend },
        byAccountIdAssetId: {},
        ids: [ethReceiveIndex, btcSendIndex, ethSendIndex],
      },
      hydrationMeta: {},
      _persist: { version: 9, rehydrated: false },
    } as unknown as TxHistory & PersistPartial

    const migrated = addTxIndexesByAccountId(state)

    expect(migrated.txs.byAccountId).toEqual({
      [ethAccountId]: [ethReceiveIndex, ethSendIndex],
      [btcAccountId]: [btcSendIndex],
    })
    expect(migrated.txs.byId).toBe(state.txs.byId)
  })
})
