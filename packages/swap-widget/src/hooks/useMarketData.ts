import { adapters, btcAssetId, mayachainAssetId } from '@shapeshiftoss/caip'
import {
  BigAmount,
  bn,
  fetchMayanodeBtcPool,
  getCacaoUsdPrice,
  isFulfilled,
  isRejected,
} from '@shapeshiftoss/utils'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'

import type { AssetId } from '../types'

const MAYANODE_URL = 'https://api.mayachain.shapeshift.com/lcd'

const MARKET_DATA_STALE_TIME = 10 * 60 * 1000
const MARKET_DATA_GC_TIME = 60 * 60 * 1000

const TOP_MARKETS_PAGE_SIZE = 250
const TOP_MARKETS_PAGES = [1, 2]

const marketDataQueryOptions = {
  staleTime: MARKET_DATA_STALE_TIME,
  gcTime: MARKET_DATA_GC_TIME,
  retry: 1,
  retryDelay: 5000,
} as const

type MarketData = {
  price: string
  marketCap: string
  volume: string
  changePercent24Hr: number
}

export type MarketDataById = Record<AssetId, MarketData>

type CoinGeckoMarketCap = {
  id: string
  symbol: string
  current_price: number
  market_cap: number
  total_volume: number
  price_change_percentage_24h: number
}

const fetchWithRetry = async (url: string, retries = 2, delay = 1000): Promise<Response> => {
  for (let i = 0; i <= retries; i++) {
    try {
      const response = await fetch(url)
      if (response.ok) return response
      if (response.status === 429 && i < retries) {
        await new Promise(r => setTimeout(r, delay * (i + 1)))
        continue
      }
      return response
    } catch (error) {
      if (i === retries) throw error
      await new Promise(r => setTimeout(r, delay * (i + 1)))
    }
  }
  throw new Error('Failed after retries')
}

const fetchMarkets = async (params: Record<string, string>): Promise<CoinGeckoMarketCap[]> => {
  const query = new URLSearchParams({ vs_currency: 'usd', sparkline: 'false', ...params })
  const response = await fetchWithRetry(`${adapters.coingeckoBaseUrl}/coins/markets?${query}`)
  if (!response.ok) throw new Error(`CoinGecko markets request failed: ${response.status}`)
  return response.json()
}

const toMarketData = (asset: CoinGeckoMarketCap): MarketData => ({
  price: asset.current_price?.toString() ?? '0',
  marketCap: asset.market_cap?.toString() ?? '0',
  volume: asset.total_volume?.toString() ?? '0',
  changePercent24Hr: asset.price_change_percentage_24h ?? 0,
})

const toMarketDataById = (markets: CoinGeckoMarketCap[]): MarketDataById => {
  const result: MarketDataById = {}

  for (const asset of markets) {
    const assetIds = adapters.coingeckoToAssetIds(asset.id)
    if (!assetIds?.length) continue

    const marketData = toMarketData(asset)
    for (const assetId of assetIds) {
      result[assetId] = marketData
    }
  }

  return result
}

const fetchTopMarketData = async (): Promise<MarketDataById> => {
  const [firstPage, ...remainingPages] = await Promise.allSettled(
    TOP_MARKETS_PAGES.map(page =>
      fetchMarkets({
        order: 'market_cap_desc',
        per_page: String(TOP_MARKETS_PAGE_SIZE),
        page: String(page),
      }),
    ),
  )

  // The first page holds the majors, so retry rather than cache prices without them
  if (isRejected(firstPage)) throw new Error('CoinGecko top markets request failed')

  const remainingMarkets = remainingPages.filter(isFulfilled).flatMap(page => page.value)

  return toMarketDataById([...firstPage.value, ...remainingMarkets])
}

const fetchMarketDataByCoingeckoIds = async (coingeckoIds: string[]): Promise<MarketDataById> =>
  toMarketDataById(
    await fetchMarkets({ ids: coingeckoIds.join(','), per_page: String(coingeckoIds.length) }),
  )

export const useAllMarketData = (): { data: MarketDataById | undefined } => {
  const { data: topMarketData } = useQuery({
    queryKey: ['topMarketData'],
    queryFn: fetchTopMarketData,
    ...marketDataQueryOptions,
  })

  const { data: mayanodeBtcPool } = useQuery({
    queryKey: ['mayanodeBtcPool'],
    queryFn: () => fetchMayanodeBtcPool(MAYANODE_URL),
    ...marketDataQueryOptions,
  })

  // CoinGecko no longer lists CACAO, so price it against BTC in MAYAChain's deepest pool
  const data = useMemo(() => {
    const btcUsdPrice = topMarketData?.[btcAssetId]?.price
    const price =
      mayanodeBtcPool && btcUsdPrice ? getCacaoUsdPrice(mayanodeBtcPool, btcUsdPrice) : undefined
    if (!topMarketData || !price) return topMarketData

    return {
      ...topMarketData,
      [mayachainAssetId]: { price, marketCap: '0', volume: '0', changePercent24Hr: 0 },
    }
  }, [topMarketData, mayanodeBtcPool])

  return { data }
}

export const useMarketData = (assetIds: AssetId[]): { data: MarketDataById } => {
  const { data: allMarketData } = useAllMarketData()

  // The top-markets snapshot only covers the largest caps, so look up the rest by id
  const missingCoingeckoIds = (() => {
    if (!allMarketData) return []

    const ids = assetIds
      .filter(assetId => assetId !== mayachainAssetId && !allMarketData[assetId])
      .map(assetId => adapters.assetIdToCoingecko(assetId))
      .filter((id): id is string => !!id)

    return [...new Set(ids)].sort()
  })()

  const { data: missingMarketData } = useQuery({
    queryKey: ['marketDataByCoingeckoIds', missingCoingeckoIds],
    queryFn: () => fetchMarketDataByCoingeckoIds(missingCoingeckoIds),
    enabled: missingCoingeckoIds.length > 0,
    placeholderData: keepPreviousData,
    ...marketDataQueryOptions,
  })

  const filteredData = (() => {
    if (!allMarketData) return {}

    const result: MarketDataById = {}
    for (const assetId of assetIds) {
      const marketData = allMarketData[assetId] ?? missingMarketData?.[assetId]
      if (marketData) result[assetId] = marketData
    }
    return result
  })()

  return { data: filteredData }
}

export const formatUsdValue = (
  cryptoAmount: string,
  precision: number,
  usdPrice: string | undefined,
): string => {
  if (!usdPrice || usdPrice === '0') return '$0.00'

  const amount = BigAmount.fromBaseUnit({ value: cryptoAmount, precision }).toPrecision()
  const usdValue = bn(amount).times(usdPrice).toNumber()

  if (usdValue < 0.01) return '< $0.01'
  if (usdValue < 1000) return `$${usdValue.toFixed(2)}`
  if (usdValue < 1000000) return `$${(usdValue / 1000).toFixed(2)}K`
  return `$${(usdValue / 1000000).toFixed(2)}M`
}

export type { MarketData }
