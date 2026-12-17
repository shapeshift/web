import { mayachainAssetId } from '@shapeshiftoss/caip'
import type { MarketData, MarketDataArgs } from '@shapeshiftoss/types'
import { fetchMayanodeBtcPool, getCacaoUsdPrice } from '@shapeshiftoss/utils'

import type { MarketService } from '../api'

import { getConfig } from '@/config'

export class MayachainAssetsMarketService implements MarketService {
  baseUrl = getConfig().VITE_MAYACHAIN_NODE_URL

  constructor(private readonly findBtcMarketData: () => Promise<MarketData | null>) {}

  async findAll() {
    try {
      const marketData = await this.findByAssetId({ assetId: mayachainAssetId })
      return marketData ? { [mayachainAssetId]: marketData } : {}
    } catch (e) {
      console.warn(e)
      return {}
    }
  }

  async findByAssetId({ assetId }: MarketDataArgs): Promise<MarketData | null> {
    if (assetId !== mayachainAssetId) return null

    try {
      const [btcMarketData, pool] = await Promise.all([
        this.findBtcMarketData(),
        fetchMayanodeBtcPool(this.baseUrl),
      ])
      if (!btcMarketData) return null

      const price = getCacaoUsdPrice(pool, btcMarketData.price)
      if (!price) return null

      return {
        price,
        marketCap: '0',
        volume: '0',
        changePercent24Hr: 0,
      }
    } catch (e) {
      console.warn(e)
      throw new Error('MayachainAssetsMarketService(findByAssetId): error fetching market data')
    }
  }

  findPriceHistoryByAssetId() {
    return Promise.resolve([])
  }
}
