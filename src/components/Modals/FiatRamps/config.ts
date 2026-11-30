import type { AssetId } from '@shapeshiftoss/caip'
import { adapters, fromAssetId, gnosisChainId } from '@shapeshiftoss/caip'

import { createBanxaUrl } from './fiatRampProviders/banxa'
import {
  createCoinbaseUrl,
  getCoinbaseQuote,
  getCoinbaseSupportedAssets,
} from './fiatRampProviders/coinbase'
import {
  createMtPelerinUrl,
  getMtPelerinAssets,
  getMtPelerinQuote,
} from './fiatRampProviders/mtpelerin'
import { createOnRamperUrl, getOnRamperAssets } from './fiatRampProviders/onramper'
import type { CreateUrlProps } from './types'

import { getBanxaQuote } from '@/components/Modals/FiatRamps/fiatRampProviders/banxa/utils'
import { getOnramperQuote } from '@/components/Modals/FiatRamps/fiatRampProviders/onramper/utils'
import type { FiatCurrencyItem } from '@/lib/fiatCurrencies/fiatCurrencies'

export type RampQuote = {
  id: string
  provider: FiatRamp
  providerLogo?: string
  fiatFee?: string
  networkFee?: string
  rate?: string
  amount?: string
  isBestRate?: boolean
  isCreditCard?: boolean
  isBankTransfer?: boolean
  isApplePay?: boolean
  isGooglePay?: boolean
  isSepa?: boolean
}

export type GetQuotesArgs = {
  fiatCurrency: FiatCurrencyItem
  crypto: string
  amount: string
  direction: 'buy' | 'sell'
}

export interface SupportedFiatRampConfig {
  id: FiatRamp
  getBuyAndSellList: () => Promise<[AssetId[], AssetId[]]>
  getQuotes: (args: GetQuotesArgs) => Promise<RampQuote | null>
  onSubmit: (args: CreateUrlProps) => Promise<string | undefined>
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const fiatRamps = ['Banxa', 'MtPelerin', 'OnRamper', 'Coinbase'] as const
export type FiatRamp = (typeof fiatRamps)[number]
export type SupportedFiatRamp = Record<FiatRamp, SupportedFiatRampConfig>

export const supportedFiatRamps: SupportedFiatRamp = {
  Coinbase: {
    id: 'Coinbase',
    getBuyAndSellList: () => {
      const buyList = getCoinbaseSupportedAssets().buy
      const sellList = getCoinbaseSupportedAssets().sell
      return Promise.resolve([buyList, sellList])
    },
    getQuotes: getCoinbaseQuote,
    onSubmit: props => {
      return Promise.resolve(createCoinbaseUrl(props))
    },
  },
  OnRamper: {
    id: 'OnRamper',
    getBuyAndSellList: async () => {
      const buyAndSellAssetIds = await getOnRamperAssets()
      // Gnosis network is listed in supported assets, but is not currently working (pending support ticket response)
      const filteredBuyAndSellAssetIds = buyAndSellAssetIds.filter(
        assetId => fromAssetId(assetId).chainId !== gnosisChainId,
      )
      return [filteredBuyAndSellAssetIds, filteredBuyAndSellAssetIds]
    },
    getQuotes: getOnramperQuote,
    onSubmit: createOnRamperUrl,
  },
  Banxa: {
    id: 'Banxa',
    getBuyAndSellList: () => {
      const buyAssetIds = adapters.getSupportedBanxaAssets().map(({ assetId }) => assetId)
      const sellAssetIds = adapters.getSupportedBanxaSellAssets()
      return Promise.resolve([buyAssetIds, sellAssetIds])
    },
    getQuotes: getBanxaQuote,
    onSubmit: props => {
      try {
        const banxaCheckoutUrl = createBanxaUrl(props)
        return Promise.resolve(banxaCheckoutUrl)
      } catch (err) {
        console.error(err)
        return Promise.resolve(undefined)
      }
    },
  },
  MtPelerin: {
    id: 'MtPelerin',
    getBuyAndSellList: async () => {
      const buyAndSellAssetIds = await getMtPelerinAssets()
      return [buyAndSellAssetIds, buyAndSellAssetIds]
    },
    getQuotes: getMtPelerinQuote,
    onSubmit: props => {
      try {
        const mtPelerinCheckoutUrl = createMtPelerinUrl(props)
        return Promise.resolve(mtPelerinCheckoutUrl)
      } catch (err) {
        console.error(err)
        return Promise.resolve(undefined)
      }
    },
  },
}
