import { adapters, fromAssetId } from '@shapeshiftoss/caip'
import axios from 'axios'

import { FiatRampAction } from '../../FiatRampsCommon'
import type { CreateUrlProps } from '../../types'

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

export const getBanxaPaymentMethodId = (
  fiat: string,
  direction: 'buy' | 'sell',
): string | undefined => {
  if (direction === 'sell') return BANXA_SELL_PAYMENT_METHODS[fiat as CommonFiatCurrencies]
  if (BANXA_CARD_FIAT_CURRENCIES.includes(fiat as CommonFiatCurrencies)) return 'debit-credit-card'
}

const assertBanxaCheckoutUrl = (checkoutUrl: string): string => {
  const url = new URL(checkoutUrl)

  if (
    url.protocol !== 'https:' ||
    !url.hostname.endsWith('.banxa.com') ||
    url.username ||
    url.password
  ) {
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
  const crypto = adapters.assetIdToBanxaTicker(assetId)
  if (!crypto) throw new Error('Asset not supported by Banxa')

  const blockchain = adapters.getBanxaBlockchainFromChainId(fromAssetId(assetId).chainId)

  const isSell = action === FiatRampAction.Sell
  if (isSell && !amountCryptoPrecision) throw new Error('Sell amount is required')

  const fiat = (fiatCurrency || 'USD').toUpperCase()
  const paymentMethodId = getBanxaPaymentMethodId(fiat, action)
  if (!paymentMethodId) throw new Error('Fiat currency not supported by Banxa')

  const amount = isSell
    ? { cryptoAmount: amountCryptoPrecision }
    : { fiatAmount: fiatAmount || undefined }

  try {
    const { data } = await axios.post<{ checkoutUrl: string }>(
      `${getConfig().VITE_PROXY_API_BASE_URL}/api/v1/banxa/orders/${action}`,
      {
        crypto,
        blockchain,
        fiat,
        walletAddress: address,
        paymentMethodId,
        ...amount,
      },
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
