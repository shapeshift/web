import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

import type { ApiClient } from '../../api/client'
import type { SwapWalletContextValue } from '../../contexts/SwapWalletContext'
import { SwapWalletProvider } from '../../contexts/SwapWalletContext'
import { SwapMachineCtx } from '../../machines/SwapMachineContext'
import type { Asset, QuoteResponse, TradeRate } from '../../types'
import { useDepositPolling } from '../useDepositPolling'
import { useStatusPolling } from '../useStatusPolling'
import { useSwapApproval } from '../useSwapApproval'
import { useSwapExecution } from '../useSwapExecution'
import { useSwapQuoting } from '../useSwapQuoting'

const waitForReceiptMock = vi.fn()

vi.mock('viem', async importOriginal => {
  const actual = await importOriginal<Record<string, unknown>>()
  return {
    ...actual,
    createPublicClient: () => ({
      waitForTransactionReceipt: waitForReceiptMock,
    }),
  }
})

type Deferred<T> = {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (reason?: unknown) => void
}

const createDeferred = <T,>(): Deferred<T> => {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const TEST_ETH: Asset = {
  assetId: 'eip155:1/slip44:60',
  chainId: 'eip155:1',
  symbol: 'ETH',
  name: 'Ethereum',
  precision: 18,
}

const TEST_USDC: Asset = {
  assetId: 'eip155:1/erc20:0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
  chainId: 'eip155:1',
  symbol: 'USDC',
  name: 'USD Coin',
  precision: 6,
}

const TEST_RATE: TradeRate = {
  swapperName: 'THORChain' as TradeRate['swapperName'],
  rate: '1500',
  buyAmountCryptoBaseUnit: '1500000000',
  sellAmountCryptoBaseUnit: '1000000000000000000',
  steps: 1,
  affiliateBps: '0',
  shapeshiftBps: '0',
}

const makeQuote = (quoteId: string, withApproval = false): QuoteResponse =>
  ({
    quoteId,
    expiresAt: Date.now() + 60_000,
    sellAsset: withApproval ? TEST_USDC : TEST_ETH,
    buyAsset: withApproval ? TEST_ETH : TEST_USDC,
    steps: [
      {
        transactionData: {
          type: 'evm',
          chainId: 1,
          to: '0x1111111111111111111111111111111111111111',
          data: '0x1234',
          value: '0',
        },
      },
    ],
    approval: withApproval
      ? {
          isRequired: true,
          spender: '0x2222222222222222222222222222222222222222',
          approvalTxs: [
            {
              to: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
              data: '0x095ea7b3',
              value: '0',
            },
            {
              to: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
              data: '0x095ea7b4',
              value: '0',
            },
          ],
        }
      : { isRequired: false, spender: '', approvalTxs: [] },
  }) as unknown as QuoteResponse

const makeWalletValue = (sendTransaction: ReturnType<typeof vi.fn>): SwapWalletContextValue => ({
  sendAddress: '0x3333333333333333333333333333333333333333',
  walletSendAddress: '0x3333333333333333333333333333333333333333',
  setCustomRefundAddress: vi.fn(),
  receiveAddress: '0x4444444444444444444444444444444444444444',
  isReceiveAddressResolving: false,
  isReceiveAddressBlocked: false,
  customReceiveAddress: '',
  setCustomReceiveAddress: vi.fn(),
  evm: {
    address: '0x3333333333333333333333333333333333333333',
    isConnected: true,
    walletClient: {
      getChainId: vi.fn().mockResolvedValue(1),
      sendTransaction,
    } as unknown as SwapWalletContextValue['evm']['walletClient'],
  },
  bitcoin: undefined,
  solana: undefined,
  canSignSellChain: true,
})

const createWrapper =
  (wallet: SwapWalletContextValue) =>
  ({ children }: { children: ReactNode }) => (
    <SwapMachineCtx.Provider>
      <SwapWalletProvider value={wallet}>{children}</SwapWalletProvider>
    </SwapMachineCtx.Provider>
  )

describe('swap session race conditions', () => {
  it('ignores stale QUOTE_SUCCESS and allows a new session to quote immediately after RESET', async () => {
    const firstQuote = createDeferred<QuoteResponse>()
    const secondQuote = createDeferred<QuoteResponse>()
    const getQuote = vi
      .fn()
      .mockReturnValueOnce(firstQuote.promise)
      .mockReturnValueOnce(secondQuote.promise)

    const apiClient = { getQuote } as unknown as ApiClient
    const wallet = makeWalletValue(vi.fn())

    const { result } = renderHook(
      () => {
        useSwapQuoting({ apiClient, rates: [TEST_RATE], sellAssetBalance: undefined })
        return {
          snapshot: SwapMachineCtx.useSelector(s => s),
          actorRef: SwapMachineCtx.useActorRef(),
        }
      },
      { wrapper: createWrapper(wallet) },
    )

    // Session 1 starts quoting
    act(() => {
      result.current.actorRef.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '',
      })
      result.current.actorRef.send({ type: 'FETCH_QUOTE' })
    })
    expect(getQuote).toHaveBeenCalledTimes(1)

    // Reset and immediately start Session 2 while Session 1's quote is still pending
    act(() => {
      result.current.actorRef.send({ type: 'RESET' })
      result.current.actorRef.send({ type: 'FETCH_QUOTE' })
    })
    expect(result.current.snapshot.value).toBe('quoting')
    expect(result.current.snapshot.context.sessionId).toBe(2)
    expect(getQuote).toHaveBeenCalledTimes(2)

    // Resolve Session 1's stale quote — must NOT transition Session 2
    await act(async () => {
      firstQuote.resolve(makeQuote('stale-quote'))
      await firstQuote.promise
    })
    expect(result.current.snapshot.value).toBe('quoting')
    expect(result.current.snapshot.context.quote).toBeNull()

    // Resolve Session 2's quote — succeeds normally
    const fresh = makeQuote('fresh-quote')
    await act(async () => {
      secondQuote.resolve(fresh)
      await secondQuote.promise
    })
    expect(result.current.snapshot.value).toBe('executing')
    expect(result.current.snapshot.context.quote?.quoteId).toBe('fresh-quote')
  })

  it('ignores stale QUOTE_ERROR arriving during a new quoting session', async () => {
    const firstQuote = createDeferred<QuoteResponse>()
    const secondQuote = createDeferred<QuoteResponse>()
    const getQuote = vi
      .fn()
      .mockReturnValueOnce(firstQuote.promise)
      .mockReturnValueOnce(secondQuote.promise)

    const apiClient = { getQuote } as unknown as ApiClient
    const wallet = makeWalletValue(vi.fn())

    const { result } = renderHook(
      () => {
        useSwapQuoting({ apiClient, rates: [TEST_RATE], sellAssetBalance: undefined })
        return {
          snapshot: SwapMachineCtx.useSelector(s => s),
          actorRef: SwapMachineCtx.useActorRef(),
        }
      },
      { wrapper: createWrapper(wallet) },
    )

    act(() => {
      result.current.actorRef.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '',
      })
      result.current.actorRef.send({ type: 'FETCH_QUOTE' })
    })
    expect(getQuote).toHaveBeenCalledTimes(1)

    act(() => {
      result.current.actorRef.send({ type: 'RESET' })
      result.current.actorRef.send({ type: 'FETCH_QUOTE' })
    })
    expect(getQuote).toHaveBeenCalledTimes(2)

    await act(async () => {
      firstQuote.reject(new Error('Stale quote failure'))
      await firstQuote.promise.catch(() => undefined)
    })

    expect(result.current.snapshot.value).toBe('quoting')
    expect(result.current.snapshot.context.error).toBeNull()
  })

  it('stops multi-step approval after RESET and ignores stale approval resolution in a new session', async () => {
    const firstTx = createDeferred<`0x${string}`>()
    const firstReceipt = createDeferred<{ status: 'success' }>()
    const secondSessionTx = createDeferred<`0x${string}`>()
    const secondSessionReceipt = createDeferred<{ status: 'success' }>()

    const sendTransaction = vi
      .fn()
      .mockReturnValueOnce(firstTx.promise)
      .mockReturnValueOnce(secondSessionTx.promise)

    waitForReceiptMock.mockReset()
    waitForReceiptMock
      .mockReturnValueOnce(firstReceipt.promise)
      .mockReturnValueOnce(secondSessionReceipt.promise)

    const wallet = makeWalletValue(sendTransaction)

    const { result } = renderHook(
      () => {
        useSwapApproval()
        return {
          snapshot: SwapMachineCtx.useSelector(s => s),
          actorRef: SwapMachineCtx.useActorRef(),
        }
      },
      { wrapper: createWrapper(wallet) },
    )

    // Session 1 enters approving (with 2-step approvalTxs)
    act(() => {
      result.current.actorRef.send({ type: 'SET_SELL_ASSET', asset: TEST_USDC })
      result.current.actorRef.send({ type: 'SET_BUY_ASSET', asset: TEST_ETH })
      result.current.actorRef.send({
        type: 'SET_SELL_AMOUNT',
        amount: '10',
        amountBaseUnit: '10000000',
        fiatValue: '',
      })
      result.current.actorRef.send({ type: 'FETCH_QUOTE' })
      result.current.actorRef.send({ type: 'QUOTE_SUCCESS', quote: makeQuote('q1', true) })
      result.current.actorRef.send({ type: 'APPROVE' })
    })
    // Let getChainId resolve and tx 0 sendTransaction be called
    await act(async () => {
      await Promise.resolve()
    })
    expect(sendTransaction).toHaveBeenCalledTimes(1)

    // RESET -> Session 2 immediately starts a new approval
    act(() => {
      result.current.actorRef.send({ type: 'RESET' })
      result.current.actorRef.send({ type: 'FETCH_QUOTE' })
      result.current.actorRef.send({ type: 'QUOTE_SUCCESS', quote: makeQuote('q2', true) })
      result.current.actorRef.send({ type: 'APPROVE' })
    })
    await act(async () => {
      await Promise.resolve()
    })
    expect(result.current.snapshot.context.sessionId).toBe(2)
    expect(result.current.snapshot.value).toBe('approving')
    // Session 2 is NOT blocked by Session 1's pending approval
    expect(sendTransaction).toHaveBeenCalledTimes(2)

    // Resolve Session 1's first approval tx & receipt: must NOT broadcast Session 1's second approval tx!
    await act(async () => {
      firstTx.resolve('0xStaleApprovalTx1')
      firstReceipt.resolve({ status: 'success' })
      await firstReceipt.promise
    })
    expect(sendTransaction).toHaveBeenCalledTimes(2)
    expect(result.current.snapshot.value).toBe('approving')
    expect(result.current.snapshot.context.approvalTxHash).toBeNull()
  })

  it('ignores stale EXECUTE_SUCCESS and EXECUTE_ERROR during a new execution session', async () => {
    const firstExec = createDeferred<`0x${string}`>()
    const secondExec = createDeferred<`0x${string}`>()
    const sendTransaction = vi
      .fn()
      .mockReturnValueOnce(firstExec.promise)
      .mockReturnValueOnce(secondExec.promise)

    const wallet = makeWalletValue(sendTransaction)

    const { result } = renderHook(
      () => {
        useSwapExecution()
        return {
          snapshot: SwapMachineCtx.useSelector(s => s),
          actorRef: SwapMachineCtx.useActorRef(),
        }
      },
      { wrapper: createWrapper(wallet) },
    )

    // Session 1 enters executing
    act(() => {
      result.current.actorRef.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '',
      })
      result.current.actorRef.send({ type: 'FETCH_QUOTE' })
      result.current.actorRef.send({ type: 'QUOTE_SUCCESS', quote: makeQuote('exec-1') })
    })
    await act(async () => {
      await Promise.resolve()
    })
    expect(sendTransaction).toHaveBeenCalledTimes(1)

    // RESET -> Session 2 enters executing
    act(() => {
      result.current.actorRef.send({ type: 'RESET' })
      result.current.actorRef.send({ type: 'FETCH_QUOTE' })
      result.current.actorRef.send({ type: 'QUOTE_SUCCESS', quote: makeQuote('exec-2') })
    })
    await act(async () => {
      await Promise.resolve()
    })
    expect(result.current.snapshot.value).toBe('executing')
    expect(result.current.snapshot.context.sessionId).toBe(2)
    expect(sendTransaction).toHaveBeenCalledTimes(2)

    // Stale Session 1 EXECUTE_SUCCESS must not transition Session 2
    await act(async () => {
      firstExec.resolve('0xStaleExecHash')
      await firstExec.promise
    })
    expect(result.current.snapshot.value).toBe('executing')
    expect(result.current.snapshot.context.txHash).toBeNull()

    // Session 2's own execution succeeds normally
    await act(async () => {
      secondExec.resolve('0xFreshExecHash')
      await secondExec.promise
    })
    expect(result.current.snapshot.value).toBe('polling_status')
    expect(result.current.snapshot.context.txHash).toBe('0xFreshExecHash')

    // Also verify stale EXECUTE_ERROR cannot affect a new executing session
    const thirdExec = createDeferred<`0x${string}`>()
    const fourthExec = createDeferred<`0x${string}`>()
    sendTransaction.mockReturnValueOnce(thirdExec.promise).mockReturnValueOnce(fourthExec.promise)

    act(() => {
      result.current.actorRef.send({ type: 'RESET' })
      result.current.actorRef.send({ type: 'FETCH_QUOTE' })
      result.current.actorRef.send({ type: 'QUOTE_SUCCESS', quote: makeQuote('exec-3') })
    })
    await act(async () => {
      await Promise.resolve()
    })

    act(() => {
      result.current.actorRef.send({ type: 'RESET' })
      result.current.actorRef.send({ type: 'FETCH_QUOTE' })
      result.current.actorRef.send({ type: 'QUOTE_SUCCESS', quote: makeQuote('exec-4') })
    })
    await act(async () => {
      await Promise.resolve()
    })

    await act(async () => {
      thirdExec.reject(new Error('Stale wallet rejection'))
      await thirdExec.promise.catch(() => undefined)
    })
    expect(result.current.snapshot.value).toBe('executing')
    expect(result.current.snapshot.context.error).toBeNull()
  })

  it('does not call sendTransaction when RESET occurs while getChainId is pending in executing', async () => {
    const pendingChainId = createDeferred<number>()
    const sendTransaction = vi.fn()
    const wallet = makeWalletValue(sendTransaction)
    ;(wallet.evm.walletClient as unknown as { getChainId: ReturnType<typeof vi.fn> }).getChainId =
      vi.fn().mockReturnValueOnce(pendingChainId.promise)

    const { result } = renderHook(
      () => {
        useSwapExecution()
        return {
          snapshot: SwapMachineCtx.useSelector(s => s),
          actorRef: SwapMachineCtx.useActorRef(),
        }
      },
      { wrapper: createWrapper(wallet) },
    )

    act(() => {
      result.current.actorRef.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '',
      })
      result.current.actorRef.send({ type: 'FETCH_QUOTE' })
      result.current.actorRef.send({ type: 'QUOTE_SUCCESS', quote: makeQuote('exec-chain-race') })
    })
    expect(result.current.snapshot.value).toBe('executing')

    // RESET before getChainId resolves
    act(() => {
      result.current.actorRef.send({ type: 'RESET' })
    })
    expect(result.current.snapshot.value).toBe('input')

    await act(async () => {
      pendingChainId.resolve(1)
      await pendingChainId.promise
    })

    expect(sendTransaction).not.toHaveBeenCalled()
    expect(result.current.snapshot.value).toBe('input')
  })

  it('recovers an expired deposit tracking window via RETRY, receives subsequent updates, and ignores stale polls after RESET', async () => {
    vi.useFakeTimers()
    try {
      const now = 1_700_000_000_000
      vi.setSystemTime(now)
      const originalObservedAt = now - 25 * 60 * 60 * 1000

      const getSwapStatus = vi
        .fn()
        .mockResolvedValueOnce({ status: 'submitted', txHash: '0xDepositTx' })
        .mockResolvedValueOnce({ status: 'submitted', txHash: '0xDepositTx' })
        .mockResolvedValueOnce({ status: 'confirmed', buyTxLink: 'https://explorer/tx/0xBuy' })

      const apiClient = { getSwapStatus } as unknown as ApiClient
      const wallet = makeWalletValue(vi.fn())

      const { result } = renderHook(
        () => {
          useDepositPolling({ apiClient })
          return {
            snapshot: SwapMachineCtx.useSelector(s => s),
            actorRef: SwapMachineCtx.useActorRef(),
          }
        },
        { wrapper: createWrapper(wallet) },
      )

      const depositQuote = {
        ...makeQuote('dep-recover-1'),
        depositAddress: 'bc1qdeposit',
        expiresAt: originalObservedAt - 10_000,
      } as unknown as QuoteResponse

      // Restore funded deposit whose 24h window already expired
      await act(async () => {
        result.current.actorRef.send({
          type: 'RESTORE_DEPOSIT',
          quote: depositQuote,
          sendAddress: 'bc1qrefund',
          receiveAddress: '0xreceive',
          sellAmountBaseUnit: '10000000',
          buyAmountBaseUnit: undefined,
          txHash: '0xDepositTx',
          depositObservedAt: originalObservedAt,
          txLink: 'https://explorer/tx/0xDepositTx',
        })
        await Promise.resolve()
      })

      // First poll sees original window expired -> TRACKING_TIMEOUT
      expect(result.current.snapshot.value).toBe('error')
      expect(result.current.snapshot.context.errorSource).toBe('TRACKING_TIMEOUT')

      // Resume Tracking -> polling_status with trackingResumedAt set and original depositObservedAt preserved
      await act(async () => {
        result.current.actorRef.send({ type: 'RETRY' })
        await Promise.resolve()
      })
      expect(result.current.snapshot.value).toBe('polling_status')
      expect(result.current.snapshot.context.depositObservedAt).toBe(originalObservedAt)
      expect(result.current.snapshot.context.trackingResumedAt).toBe(now)
      expect(result.current.snapshot.context.txHash).toBe('0xDepositTx')
      expect(result.current.snapshot.context.txLink).toBe('https://explorer/tx/0xDepositTx')

      // Advance timer to next poll -> confirmed!
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10_000)
      })
      expect(result.current.snapshot.value).toBe('complete')
      expect(result.current.snapshot.context.buyTxLink).toBe('https://explorer/tx/0xBuy')

      // Also verify RESET during resumed polling ignores a late status response
      const latePoll = createDeferred<{ status: 'confirmed' }>()
      getSwapStatus.mockReturnValueOnce(latePoll.promise)

      await act(async () => {
        result.current.actorRef.send({ type: 'RESET' })
        result.current.actorRef.send({
          type: 'RESTORE_DEPOSIT',
          quote: depositQuote,
          sendAddress: 'bc1qrefund',
          receiveAddress: '0xreceive',
          sellAmountBaseUnit: '10000000',
          buyAmountBaseUnit: undefined,
          txHash: '0xDepositTx2',
          depositObservedAt: now,
        })
        await Promise.resolve()
      })
      expect(result.current.snapshot.value).toBe('polling_status')

      act(() => {
        result.current.actorRef.send({ type: 'RESET' })
      })
      expect(result.current.snapshot.value).toBe('input')

      await act(async () => {
        latePoll.resolve({ status: 'confirmed' })
        await latePoll.promise
      })
      expect(result.current.snapshot.value).toBe('input')
    } finally {
      vi.useRealTimers()
    }
  })

  it('resumes non-deposit status polling after TRACKING_TIMEOUT without re-executing', async () => {
    const getSwapStatus = vi
      .fn()
      .mockResolvedValueOnce({ status: 'submitted' })
      .mockResolvedValueOnce({ status: 'confirmed', buyTxLink: 'https://explorer/tx/0xOut' })
    const apiClient = { getSwapStatus } as unknown as ApiClient
    const sendTransaction = vi.fn().mockResolvedValue('0xSwapTx')
    const wallet = makeWalletValue(sendTransaction)

    const { result } = renderHook(
      () => {
        useSwapExecution()
        useStatusPolling({ apiClient })
        return {
          snapshot: SwapMachineCtx.useSelector(s => s),
          actorRef: SwapMachineCtx.useActorRef(),
        }
      },
      { wrapper: createWrapper(wallet) },
    )

    act(() => {
      result.current.actorRef.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '',
      })
      result.current.actorRef.send({ type: 'FETCH_QUOTE' })
      result.current.actorRef.send({ type: 'QUOTE_SUCCESS', quote: makeQuote('non-dep-1') })
    })
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(sendTransaction).toHaveBeenCalledTimes(1)

    // Simulate tracking timeout then RETRY
    act(() => {
      result.current.actorRef.send({ type: 'TRACKING_TIMEOUT' })
    })
    expect(result.current.snapshot.value).toBe('error')

    await act(async () => {
      result.current.actorRef.send({ type: 'RETRY' })
      await Promise.resolve()
    })

    // Must NOT call sendTransaction again; status polling confirms directly
    expect(sendTransaction).toHaveBeenCalledTimes(1)
    expect(result.current.snapshot.value).toBe('complete')
    expect(result.current.snapshot.context.txHash).toBe('0xSwapTx')
  })
})
