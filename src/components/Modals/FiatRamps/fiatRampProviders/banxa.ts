import { adapters, fromAssetId } from '@shapeshiftoss/caip'
import axios from 'axios'

import { FiatRampAction } from '../FiatRampsCommon'
import type { CreateUrlProps } from '../types'

import { getConfig } from '@/config'
import type { CommonFiatCurrencies } from '@/lib/fiatCurrencies/fiatCurrencies'

export const getSupportedBanxaFiatCurrencies = (): CommonFiatCurrencies[] => {
  return [
    'AED',
    'AUD',
    'BRL',
    'CAD',
    'CHF',
    'CZK',
    'DKK',
    'EUR',
    'GBP',
    'HKD',
    'IDR',
    'INR',
    'JPY',
    'KRW',
    'MXN',
    'MYR',
    'NOK',
    'NZD',
    'PHP',
    'PLN',
    'QAR',
    'SAR',
    'SEK',
    'SGD',
    'THB',
    'TRY',
    'TWD',
    'USD',
    'VND',
    'ZAR',
  ]
}

const isBanxaCheckoutUrl = (value: string): boolean => {
  const url = new URL(value)
  if (url.username || url.password) return false
  if (import.meta.env.DEV && url.protocol === 'http:')
    return ['localhost', '127.0.0.1'].includes(url.hostname)
  return (
    url.protocol === 'https:' &&
    ['banxa.com', 'banxa-sandbox.com'].some(
      domain => url.hostname === domain || url.hostname.endsWith(`.${domain}`),
    )
  )
}

/**
 * Banxa no longer accepts orders built in the browser (referral links).
 * user-service creates the order through Banxa's API, binds it to this browser's IP,
 * and returns a single-use checkout URL that expires a minute after creation.
 */
export const createBanxaUrl = async ({
  assetId,
  address,
  action,
  fiatCurrency,
  fiatAmount,
  amountCryptoPrecision,
}: CreateUrlProps): Promise<string> => {
  const crypto = adapters.assetIdToBanxaTicker(assetId)
  if (!crypto) throw new Error('Asset not supported by Banxa')
  const blockchain = adapters.getBanxaBlockchainFromChainId(fromAssetId(assetId).chainId)
  if (!blockchain) throw new Error('Blockchain not supported by Banxa')
  const baseURL = getConfig().VITE_USER_SERVER_URL
  if (!baseURL) throw new Error('Banxa checkout service is not configured')

  const isSell = action === FiatRampAction.Sell
  // A sell is sized by the crypto being sold; never fall back to a fiat amount left over from a quote.
  if (isSell && !amountCryptoPrecision) throw new Error('Sell amount is required')
  const amount = isSell
    ? { cryptoAmount: amountCryptoPrecision }
    : { fiatAmount: fiatAmount || undefined }

  const { data } = await axios.post<{ checkoutUrl: string }>(
    '/banxa/orders',
    {
      action: isSell ? 'sell' : 'buy',
      // Banxa's API documents uppercase codes; the adapter's tickers are the lowercase referral-link form.
      crypto: crypto.toUpperCase(),
      blockchain,
      fiat: (fiatCurrency || 'USD').toUpperCase(),
      walletAddress: address,
      ...amount,
    },
    { baseURL, timeout: 15000 },
  )
  if (!isBanxaCheckoutUrl(data.checkoutUrl)) throw new Error('Invalid checkout URL')
  return data.checkoutUrl
}
