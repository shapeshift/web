import type { AssetId } from '@shapeshiftoss/caip'
import { foxAssetId } from '@shapeshiftoss/caip'

import type { RampQuote } from '../config'
import type { CreateUrlProps } from '../types'

import CoinbaseLogo from '@/assets/coinbase-logo.svg'

type SupportedAssetReturn = {
  buy: AssetId[]
  sell: AssetId[]
}

export const getCoinbaseSupportedAssets = (): SupportedAssetReturn => {
  return {
    buy: [foxAssetId],
    sell: [foxAssetId],
  }
}

export const createCoinbaseUrl = ({ assetId }: CreateUrlProps): string => {
  // this is a very specific use case and doesn't need an adapter
  const tickers = { [foxAssetId]: 'fox-token' }
  const ticker = tickers[assetId]
  return `https://www.coinbase.com/price/${ticker}`
}

export const getCoinbaseQuote = (): Promise<RampQuote> =>
  Promise.resolve({ id: 'coinbase', provider: 'Coinbase', providerLogo: CoinbaseLogo })
