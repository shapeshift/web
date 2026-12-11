import { btcAssetId, btcChainId } from '@shapeshiftoss/caip'
import { TxStatus } from '@shapeshiftoss/unchained-client'
import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useSendActionSubscriber } from './useSendActionSubscriber'

import type { GenericTransactionAction } from '@/state/slices/actionSlice/types'
import {
  ActionStatus,
  ActionType,
  GenericTransactionDisplayType,
} from '@/state/slices/actionSlice/types'
import { serializeTxIndex } from '@/state/slices/txHistorySlice/utils'

const mocks = vi.hoisted(() => ({
  actions: {} as Record<string, GenericTransactionAction>,
  txs: {} as Record<string, { status: TxStatus }>,
  dispatch: vi.fn(),
  toast: Object.assign(vi.fn(), { isActive: () => false, closeAll: vi.fn() }),
}))

vi.mock('@/constants/chains', () => ({ SECOND_CLASS_CHAINS: [] }))
vi.mock('@/state/slices/txHistorySlice/txHistorySlice', () => ({
  txHistory: { actions: { onMessage: vi.fn() } },
}))
vi.mock('@shapeshiftoss/chain-adapters', () => ({ isSecondClassEvmAdapter: () => false }))
vi.mock('../useNotificationToast', () => ({ useNotificationToast: () => mocks.toast }))
vi.mock('@/components/Layout/Header/ActionCenter/ActionCenterContext', () => ({
  useActionCenterContext: () => ({ isDrawerOpen: false, openActionCenter: vi.fn() }),
}))
vi.mock(
  '@/components/Layout/Header/ActionCenter/components/Notifications/GenericTransactionNotification',
  () => ({ GenericTransactionNotification: () => null }),
)
vi.mock('@/context/PluginProvider/chainAdapterSingleton', () => ({
  getChainAdapterManager: vi.fn(),
}))
vi.mock('@/lib/utils/aptos', () => ({
  getAptosTransactionStatus: vi.fn(),
  isAptosChainAdapter: vi.fn(),
}))
vi.mock('@/lib/utils/near', () => ({ getNearTransactionStatus: vi.fn() }))
vi.mock('@/lib/utils/starknet', () => ({
  getStarknetTransactionStatus: vi.fn(),
  isStarknetChainAdapter: vi.fn(),
}))
vi.mock('@/lib/utils/sui', () => ({ getSuiTransactionStatus: vi.fn() }))
vi.mock('@/lib/utils/ton', () => ({ getTonTransactionStatus: vi.fn(), isTonChainAdapter: vi.fn() }))
vi.mock('@/lib/utils/tron', () => ({ getTronTransactionStatus: vi.fn() }))
vi.mock('@/state/slices/portfolioSlice/portfolioSlice', () => ({ portfolioApi: { endpoints: {} } }))
vi.mock('@/state/slices/selectors', () => ({ selectTxs: () => mocks.txs }))
vi.mock('@/state/slices/actionSlice/selectors', () => ({
  selectPendingWalletSendActions: () =>
    Object.values(mocks.actions).filter(action => action.status === 'Pending'),
}))
vi.mock('@/state/store', () => ({
  useAppDispatch: () => mocks.dispatch,
  useAppSelector: (selector: (state: unknown) => unknown) =>
    selector({ action: { byId: mocks.actions, ids: Object.keys(mocks.actions) } }),
}))

const account = `${btcChainId}:zpub-test`
const makeAction = (
  hash: string,
  status: ActionStatus,
  replacesTxHash?: string,
): GenericTransactionAction => ({
  id: hash,
  type: ActionType.Send,
  status,
  createdAt: 1,
  updatedAt: 1,
  transactionMetadata: {
    displayType: GenericTransactionDisplayType.SEND,
    txHash: hash,
    chainId: btcChainId,
    accountId: account,
    assetId: btcAssetId,
    amountCryptoPrecision: '0.001',
    message:
      status === ActionStatus.Replaced
        ? 'transactionHistory.replaced'
        : 'modals.send.status.pendingBody',
    replacesTxHash,
  },
})
const confirm = (hash: string) => {
  mocks.txs[serializeTxIndex(account, hash, 'zpub-test')] = { status: TxStatus.Confirmed }
}
const updates = () =>
  mocks.dispatch.mock.calls.map(([action]) => action.payload as GenericTransactionAction)

beforeEach(() => {
  mocks.actions = {}
  mocks.txs = {}
})
afterEach(cleanup)

describe('Bitcoin replacement confirmation', () => {
  it('completes the original and replaces the pending acceleration when the original confirms', () => {
    const original = makeAction('original', ActionStatus.Replaced)
    original.transactionMetadata.replacedByTxHash = 'replacement'
    mocks.actions = {
      original,
      replacement: makeAction('replacement', ActionStatus.Pending, 'original'),
    }
    confirm('original')
    renderHook(() => useSendActionSubscriber())
    expect(updates()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'original',
          status: ActionStatus.Complete,
          transactionMetadata: expect.objectContaining({
            replacedByTxHash: undefined,
            message: 'modals.send.youHaveSent',
          }),
        }),
        expect.objectContaining({
          id: 'replacement',
          status: ActionStatus.Replaced,
          transactionMetadata: expect.objectContaining({ replacedByTxHash: 'original' }),
        }),
      ]),
    )
  })

  it('completes the replacement when it confirms', () => {
    mocks.actions = {
      original: makeAction('original', ActionStatus.Replaced),
      replacement: makeAction('replacement', ActionStatus.Pending, 'original'),
    }
    confirm('replacement')
    renderHook(() => useSendActionSubscriber())
    expect(updates()).toContainEqual(
      expect.objectContaining({ id: 'replacement', status: ActionStatus.Complete }),
    )
    expect(updates()).not.toContainEqual(
      expect.objectContaining({ id: 'original', status: ActionStatus.Complete }),
    )
  })

  it('finds a confirmed original through two acceleration attempts', () => {
    mocks.actions = {
      original: makeAction('original', ActionStatus.Replaced),
      middle: makeAction('middle', ActionStatus.Replaced, 'original'),
      latest: makeAction('latest', ActionStatus.Pending, 'middle'),
    }
    confirm('original')
    renderHook(() => useSendActionSubscriber())
    expect(updates()).toContainEqual(
      expect.objectContaining({ id: 'original', status: ActionStatus.Complete }),
    )
    for (const id of ['middle', 'latest'])
      expect(updates()).toContainEqual(
        expect.objectContaining({
          id,
          status: ActionStatus.Replaced,
          transactionMetadata: expect.objectContaining({ replacedByTxHash: 'original' }),
        }),
      )
  })

  it.each(['middle', 'latest'])('settles all attempts when %s confirms', winner => {
    mocks.actions = {
      original: makeAction('original', ActionStatus.Replaced),
      middle: makeAction('middle', ActionStatus.Replaced, 'original'),
      latest: makeAction('latest', ActionStatus.Pending, 'middle'),
    }
    confirm(winner)
    renderHook(() => useSendActionSubscriber())
    expect(updates()).toContainEqual(
      expect.objectContaining({ id: winner, status: ActionStatus.Complete }),
    )
    for (const id of ['original', 'middle', 'latest'].filter(id => id !== winner))
      expect(updates()).toContainEqual(
        expect.objectContaining({
          id,
          status: ActionStatus.Replaced,
          transactionMetadata: expect.objectContaining({ replacedByTxHash: winner }),
        }),
      )
  })

  it('matches transaction hashes independently of action IDs', () => {
    const original = { ...makeAction('original', ActionStatus.Replaced), id: 'legacy-id' }
    mocks.actions = {
      'legacy-id': original,
      replacement: makeAction('replacement', ActionStatus.Pending, 'original'),
    }
    confirm('original')
    renderHook(() => useSendActionSubscriber())
    expect(updates()).toContainEqual(
      expect.objectContaining({ id: 'legacy-id', status: ActionStatus.Complete }),
    )
  })

  it('does not follow a replacement belonging to another account', () => {
    const original = makeAction('original', ActionStatus.Replaced)
    original.transactionMetadata.accountId = `${btcChainId}:other-account`
    mocks.actions = {
      original,
      replacement: makeAction('replacement', ActionStatus.Pending, 'original'),
    }
    confirm('original')
    renderHook(() => useSendActionSubscriber())
    expect(mocks.dispatch).not.toHaveBeenCalled()
  })

  it('handles a missing predecessor when the replacement confirms', () => {
    mocks.actions = { replacement: makeAction('replacement', ActionStatus.Pending, 'missing') }
    confirm('replacement')
    renderHook(() => useSendActionSubscriber())
    expect(updates()).toContainEqual(
      expect.objectContaining({ id: 'replacement', status: ActionStatus.Complete }),
    )
  })

  it('terminates a cyclic replacement chain', () => {
    mocks.actions = {
      original: makeAction('original', ActionStatus.Replaced, 'replacement'),
      replacement: makeAction('replacement', ActionStatus.Pending, 'original'),
    }
    renderHook(() => useSendActionSubscriber())
    expect(mocks.dispatch).not.toHaveBeenCalled()
  })

  it('still completes a regular Bitcoin send', () => {
    mocks.actions = { original: makeAction('original', ActionStatus.Pending) }
    confirm('original')
    renderHook(() => useSendActionSubscriber())
    expect(updates()).toContainEqual(
      expect.objectContaining({ id: 'original', status: ActionStatus.Complete }),
    )
  })

  it('keeps both attempts unsettled until one confirms', () => {
    mocks.actions = {
      original: makeAction('original', ActionStatus.Replaced),
      replacement: makeAction('replacement', ActionStatus.Pending, 'original'),
    }
    renderHook(() => useSendActionSubscriber())
    expect(mocks.dispatch).not.toHaveBeenCalled()
  })
})
