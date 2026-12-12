import type { AssetId } from '@shapeshiftoss/caip'
import { adapters, fromAssetId } from '@shapeshiftoss/caip'
import axios from 'axios'

import { FiatRampAction } from '../../FiatRampsCommon'
import type { CreateUrlProps } from '../../types'
import type { BanxaRequest } from './types'

import { getConfig } from '@/config'
import type { CommonFiatCurrencies } from '@/lib/fiatCurrencies/fiatCurrencies'

const BANXA_CARD_FIAT_CURRENCIES: CommonFiatCurrencies[] = [
  'AUD',
  'CAD',
  'CHF',
  'CZK',
  'DKK',
  'EUR',
  'GBP',
  'HKD',
  'IDR',
  'JPY',
  'MXN',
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

const BANXA_SELL_PAYMENT_METHODS: Partial<Record<CommonFiatCurrencies, string>> = {
  AUD: 'payid-bank-transfer',
  CAD: 'interac-bank-transfer',
  EUR: 'sepa-bank-transfer',
  USD: 'ach-bank-transfer',
}

const getBanxaPaymentMethodId = (fiat: string, direction: 'buy' | 'sell'): string | undefined => {
  if (direction === 'sell') return BANXA_SELL_PAYMENT_METHODS[fiat as CommonFiatCurrencies]
  if (BANXA_CARD_FIAT_CURRENCIES.includes(fiat as CommonFiatCurrencies)) return 'debit-credit-card'
}

export const getBanxaRequest = ({
  assetId,
  fiat,
  direction,
  amount,
}: {
  assetId: AssetId
  fiat: string
  direction: 'buy' | 'sell'
  amount: string | undefined
}): BanxaRequest | undefined => {
  const fiatCode = fiat.toUpperCase()
  const crypto = adapters.assetIdToBanxaTicker(assetId)
  const paymentMethodId = getBanxaPaymentMethodId(fiatCode, direction)
  if (!crypto || !paymentMethodId) return

  return {
    crypto,
    blockchain: adapters.getBanxaBlockchainFromChainId(fromAssetId(assetId).chainId),
    fiat: fiatCode,
    paymentMethodId,
    ...(direction === 'sell' ? { cryptoAmount: amount } : { fiatAmount: amount }),
  }
}

const BANXA_CHECKOUT_ORIGIN = 'https://shapeshift.banxa.com'

const assertBanxaCheckoutUrl = (checkoutUrl: string): string => {
  const url = new URL(checkoutUrl)

  if (url.origin !== BANXA_CHECKOUT_ORIGIN || url.username || url.password) {
    throw new Error('Invalid checkout URL')
  }

  return url.href
}

// Banxa checkout URLs are single-use and expire a minute after creation, so create one per click
export const createBanxaUrl = async ({
  assetId,
  address,
  action,
  fiatCurrency,
  fiatAmount,
  amountCryptoPrecision,
}: CreateUrlProps): Promise<string> => {
  const isSell = action === FiatRampAction.Sell
  if (isSell && !amountCryptoPrecision) throw new Error('Sell amount is required')

  const request = getBanxaRequest({
    assetId,
    fiat: fiatCurrency || 'USD',
    direction: action,
    amount: isSell ? amountCryptoPrecision : fiatAmount,
  })
  if (!request) throw new Error('Asset or currency not supported by Banxa')

  try {
    const { data } = await axios.post<{ checkoutUrl: string }>(
      `${getConfig().VITE_PROXY_API_BASE_URL}/api/v1/banxa/orders/${action}`,
      { ...request, walletAddress: address },
      { timeout: 15_000 },
    )

    return assertBanxaCheckoutUrl(data.checkoutUrl)
  } catch (error) {
    if (
      axios.isAxiosError<{ error?: string; message?: string; errors?: Record<string, string[]> }>(
        error,
      )
    ) {
      const data = error.response?.data
      const message = Object.values(data?.errors ?? {}).flat()[0] ?? data?.error ?? data?.message
      if (message) throw new Error(message, { cause: error })
    }

    throw error
  }
}
