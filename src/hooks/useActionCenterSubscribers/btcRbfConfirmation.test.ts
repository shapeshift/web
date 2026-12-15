import { btcAssetId, btcChainId, fromAccountId } from '@shapeshiftoss/caip'
import { TxStatus } from '@shapeshiftoss/unchained-client'
import { describe, expect, it } from 'vitest'

import { resolveBtcRbfConfirmation } from './btcRbfConfirmation'

import type { GenericTransactionAction } from '@/state/slices/actionSlice/types'
import {
  ActionStatus,
  ActionType,
  GenericTransactionDisplayType,
} from '@/state/slices/actionSlice/types'
import type { TxHistoryById } from '@/state/slices/txHistorySlice/txHistorySlice'
import { serializeTxIndex } from '@/state/slices/txHistorySlice/utils'
import { BtcSend } from '@/test/mocks/txs'

const accountId = `${btcChainId}:zpub-test`
const otherAccountId = `${btcChainId}:other-zpub`

const makeAction = (
  txHash: string,
  status: ActionStatus,
  replacesTxHash?: string,
): GenericTransactionAction => ({
  id: txHash,
  type: ActionType.Send,
  status,
  createdAt: 1,
  updatedAt: 1,
  transactionMetadata: {
    displayType: GenericTransactionDisplayType.SEND,
    txHash,
    chainId: btcChainId,
    accountId,
    assetId: btcAssetId,
    amountCryptoPrecision: '0.001',
    message: 'modals.send.status.pendingBody',
    replacesTxHash,
  },
})

const txHistory = (
  statusByTxHash: Record<string, TxStatus>,
  txAccountId: string = accountId,
): TxHistoryById => {
  const pubkey = fromAccountId(txAccountId).account
  return Object.fromEntries(
    Object.entries(statusByTxHash).map(([txid, status]) => [
      serializeTxIndex(txAccountId, txid, pubkey),
      { ...BtcSend, txid, pubkey, status },
    ]),
  )
}

const resolve = (
  pending: GenericTransactionAction,
  actions: GenericTransactionAction[],
  txs: TxHistoryById,
) => {
  const result = resolveBtcRbfConfirmation(
    pending,
    Object.fromEntries(actions.map(action => [action.id, action])),
    txs,
  )
  if (!result) return
  return {
    confirmedTxHash: result.confirmedTxHash,
    confirmedId: result.confirmedAction?.id,
    replacedIds: result.replacedActions.map(action => action.id).sort(),
    droppedTxHashes: result.droppedTxHashes.sort(),
  }
}

describe('resolveBtcRbfConfirmation', () => {
  const { Confirmed, Pending } = TxStatus
  const original = makeAction('original', ActionStatus.Replaced)
  const replacement = makeAction('replacement', ActionStatus.Pending, 'original')

  it('completes the original and drops the acceleration when the original confirms', () => {
    const txs = txHistory({ original: Confirmed, replacement: Pending })

    expect(resolve(replacement, [original, replacement], txs)).toEqual({
      confirmedTxHash: 'original',
      confirmedId: 'original',
      replacedIds: ['replacement'],
      droppedTxHashes: ['replacement'],
    })
  })

  it('completes the acceleration and drops the original when the acceleration confirms', () => {
    const txs = txHistory({ original: Pending, replacement: Confirmed })

    expect(resolve(replacement, [original, replacement], txs)).toEqual({
      confirmedTxHash: 'replacement',
      confirmedId: 'replacement',
      replacedIds: ['original'],
      droppedTxHashes: ['original'],
    })
  })

  it.each(['original', 'middle', 'latest'])(
    'settles every attempt of two accelerations when %s confirms',
    winner => {
      const middle = makeAction('middle', ActionStatus.Replaced, 'original')
      const latest = makeAction('latest', ActionStatus.Pending, 'middle')
      const losers = ['latest', 'middle', 'original'].filter(txHash => txHash !== winner)
      const txs = txHistory({
        original: Pending,
        middle: Pending,
        latest: Pending,
        [winner]: Confirmed,
      })

      expect(resolve(latest, [original, middle, latest], txs)).toEqual({
        confirmedTxHash: winner,
        confirmedId: winner,
        replacedIds: losers,
        droppedTxHashes: losers,
      })
    },
  )

  it('follows transaction hashes independently of action ids', () => {
    const legacyOriginal = { ...original, id: 'legacy-id' }

    expect(
      resolve(replacement, [legacyOriginal, replacement], txHistory({ original: Confirmed })),
    ).toMatchObject({ confirmedId: 'legacy-id', replacedIds: ['replacement'] })
  })

  it('replaces the acceleration when an original without an action confirms', () => {
    const txs = txHistory({ original: Confirmed, replacement: Pending })

    expect(resolve(replacement, [replacement], txs)).toEqual({
      confirmedTxHash: 'original',
      confirmedId: undefined,
      replacedIds: ['replacement'],
      droppedTxHashes: ['replacement'],
    })
  })

  it('drops an original without an action when the acceleration confirms', () => {
    const txs = txHistory({ original: Pending, replacement: Confirmed })

    expect(resolve(replacement, [replacement], txs)).toEqual({
      confirmedTxHash: 'replacement',
      confirmedId: 'replacement',
      replacedIds: [],
      droppedTxHashes: ['original'],
    })
  })

  it('starts from the pending action when another action shares its hash', () => {
    const duplicate = { ...makeAction('replacement', ActionStatus.Complete), id: 'duplicate' }
    const txs = txHistory({ original: Pending, replacement: Confirmed })

    expect(resolve(replacement, [duplicate, original, replacement], txs)).toMatchObject({
      confirmedId: 'replacement',
    })
  })

  it('skips attempts already replaced by the confirmed attempt', () => {
    const settledOriginal = {
      ...original,
      transactionMetadata: { ...original.transactionMetadata, replacedByTxHash: 'replacement' },
    }
    const txs = txHistory({ original: Pending, replacement: Confirmed })

    expect(resolve(replacement, [settledOriginal, replacement], txs)).toMatchObject({
      replacedIds: [],
      droppedTxHashes: ['original'],
    })
  })

  it('does not follow an attempt from another account', () => {
    const otherAccountOriginal = {
      ...original,
      transactionMetadata: { ...original.transactionMetadata, accountId: otherAccountId },
    }
    const txs = txHistory({ original: Confirmed }, otherAccountId)

    expect(resolve(replacement, [otherAccountOriginal, replacement], txs)).toBeUndefined()
  })

  it('terminates on a cyclic replacement chain', () => {
    const cyclicOriginal = makeAction('original', ActionStatus.Replaced, 'replacement')

    expect(resolve(replacement, [cyclicOriginal, replacement], txHistory({}))).toBeUndefined()
  })

  it('stays unresolved until an attempt confirms', () => {
    const txs = txHistory({ original: Pending, replacement: Pending })

    expect(resolve(replacement, [original, replacement], txs)).toBeUndefined()
  })

  it('ignores a send that replaces nothing', () => {
    const regularSend = makeAction('regular', ActionStatus.Pending)

    expect(resolve(regularSend, [regularSend], txHistory({ regular: Confirmed }))).toBeUndefined()
  })
})
