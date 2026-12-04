import { configureStore } from '@reduxjs/toolkit'
import type { GetTradeRateInput } from '@shapeshiftoss/swapper'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { Provider } from 'react-redux'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useGetTradeRates } from './useGetTradeRates'

import { swapperApi } from '@/state/apis/swapper/swapperApi'
import type { ApiQuote } from '@/state/apis/swapper/types'

const mocks = vi.hoisted(() => ({
  input: null as GetTradeRateInput | null,
  dispatch: vi.fn(),
  fetchRates: vi.fn(),
}))

vi.mock('../useGetTradeRateInput', () => ({ useGetTradeRateInput: () => mocks.input }))
vi.mock('@shapeshiftoss/swapper', () => ({ isThorTradeRate: () => false }))
vi.mock('@/lib/mixpanel/helpers', () => ({ getMaybeCompositeAssetSymbol: vi.fn() }))
vi.mock('@/lib/mixpanel/mixPanelSingleton', () => ({ getMixPanel: () => undefined }))
vi.mock('@/lib/utils', () => ({ isSome: (value: unknown) => value != null }))
vi.mock('@/state/apis/swapper/selectors', () => ({
  selectIsBatchTradeRateQueryLoading: () => false,
}))
vi.mock('@/state/slices/selectors', () => ({ selectAssets: vi.fn() }))
vi.mock('@/state/slices/tradeInputSlice/selectors', () => ({
  selectInputBuyAsset: vi.fn(),
  selectInputSellAmountUsd: vi.fn(),
  selectInputSellAsset: vi.fn(),
}))
vi.mock('@/state/slices/tradeQuoteSlice/selectors', () => ({
  selectActiveQuoteMetaOrDefault: () => undefined,
  selectSortedTradeQuotes: () => [],
}))
vi.mock('@/state/slices/tradeQuoteSlice/tradeQuoteSlice', () => ({
  tradeQuoteSlice: {
    actions: {
      upsertTradeQuotes: (payload: unknown) => ({ type: 'rates', payload }),
      setActiveQuote: vi.fn(),
    },
  },
}))
vi.mock('@/state/store', () => ({
  store: { getState: () => ({}) },
  useAppDispatch: () => mocks.dispatch,
  useAppSelector: (selector: (state: unknown) => unknown) => selector({}),
}))
vi.mock('@/state/apis/swapper/swapperApi', async () => {
  const { createApi, fakeBaseQuery } = await import('@reduxjs/toolkit/query/react')
  const api = createApi({
    reducerPath: 'swapperApi',
    baseQuery: fakeBaseQuery(),
    keepUnusedDataFor: Number.MAX_SAFE_INTEGER,
    endpoints: build => ({
      getTradeRates: build.query<Record<string, Record<string, ApiQuote>>, GetTradeRateInput>({
        queryFn: async input => ({ data: await mocks.fetchRates(input) }),
      }),
    }),
  })
  return { swapperApi: api, useGetTradeRatesQuery: api.useGetTradeRatesQuery }
})

const input = { sellAmountIncludingProtocolFeesCryptoBaseUnit: '100000000' } as GetTradeRateInput
const rates = { THORChain: { quote: { id: 'quote' } } }

const createWrapper = () => {
  const store = configureStore({
    reducer: { [swapperApi.reducerPath]: swapperApi.reducer },
    middleware: getDefaultMiddleware => getDefaultMiddleware().concat(swapperApi.middleware),
  })
  const wrapper = ({ children }: PropsWithChildren) => <Provider store={store}>{children}</Provider>
  return { store, wrapper }
}

describe('useGetTradeRates cached results', () => {
  beforeEach(() => {
    mocks.input = input
    mocks.fetchRates.mockResolvedValue(rates)
  })

  afterEach(cleanup)

  it('restores cached rates after clearing and re-entering the same amount', async () => {
    const { store, wrapper } = createWrapper()
    const { rerender, unmount } = renderHook(() => useGetTradeRates(), { wrapper })
    await waitFor(() =>
      expect(mocks.dispatch).toHaveBeenCalledWith({ type: 'rates', payload: rates }),
    )

    mocks.input = null
    rerender()
    mocks.dispatch.mockClear()
    mocks.input = input
    rerender()

    await waitFor(() =>
      expect(mocks.dispatch).toHaveBeenCalledWith({ type: 'rates', payload: rates }),
    )
    expect(mocks.fetchRates).toHaveBeenCalledTimes(1)
    unmount()
    store.dispatch(swapperApi.util.resetApiState())
  })

  it('does not restore the previous input results while another request is pending', async () => {
    const { store, wrapper } = createWrapper()
    const { rerender, unmount } = renderHook(() => useGetTradeRates(), { wrapper })
    await waitFor(() =>
      expect(mocks.dispatch).toHaveBeenCalledWith({ type: 'rates', payload: rates }),
    )

    const nextRates = { THORChain: { quote: { id: 'other' } } }
    let resolveRates!: (value: typeof rates) => void
    const pendingRates = new Promise<typeof rates>(resolve => {
      resolveRates = resolve
    })
    mocks.fetchRates.mockReturnValueOnce(pendingRates)
    mocks.dispatch.mockClear()
    mocks.input = { ...input, sellAmountIncludingProtocolFeesCryptoBaseUnit: '200000000' }
    rerender()
    await waitFor(() => expect(mocks.fetchRates).toHaveBeenCalledTimes(2))
    expect(mocks.dispatch).not.toHaveBeenCalled()

    act(() => resolveRates(nextRates))
    await waitFor(() =>
      expect(mocks.dispatch).toHaveBeenCalledWith({ type: 'rates', payload: nextRates }),
    )
    unmount()
    store.dispatch(swapperApi.util.resetApiState())
  })
})
