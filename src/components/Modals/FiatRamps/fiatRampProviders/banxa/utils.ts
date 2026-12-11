import type { AssetId } from '@shapeshiftoss/caip'
import { adapters, fromAssetId } from '@shapeshiftoss/caip'
import axios from 'axios'
import { QUOTE_TIMEOUT_MS } from 'packages/swapper/src/constants'

import type { GetQuotesArgs, RampQuote } from '../../config'
import { getBanxaPaymentMethodId } from './banxa'
import type { BanxaQuoteRequest } from './types'

import banxaLogo from '@/assets/banxa.png'
import { getConfig } from '@/config'
import { bnOrZero } from '@/lib/bignumber/bignumber'

/**
 * Get Banxa quote for crypto-fiat conversion
 */
export const getBanxaQuote = async ({
  fiatCurrency,
  crypto,
  amount,
  direction,
}: GetQuotesArgs): Promise<RampQuote | null> => {
  const paymentMethodId = getBanxaPaymentMethodId(fiatCurrency.code, direction)
  if (!paymentMethodId) return null

  const banxaTicker = adapters.assetIdToBanxaTicker(crypto as AssetId)
  if (!banxaTicker) {
    console.warn(`Asset ${crypto} not supported by Banxa`)
    return null
  }

  const blockchain = adapters.getBanxaBlockchainFromChainId(fromAssetId(crypto as AssetId).chainId)

  const params: BanxaQuoteRequest = {
    crypto: banxaTicker,
    blockchain,
    fiat: fiatCurrency.code,
    paymentMethodId,
    ...(direction === 'buy' ? { fiatAmount: amount } : { cryptoAmount: amount }),
  }

  const { data: quote } = await axios.get<any>(
    `${getConfig().VITE_PROXY_API_BASE_URL}/api/v1/banxa/quotes/${direction}`,
    { params, timeout: QUOTE_TIMEOUT_MS },
  )

  // The API returns a flat response with cryptoAmount, fiatAmount, etc.
  // Check for the expected fields
  if (!quote) {
    console.error('[Banxa] No response from API')
    return null
  }

  const cryptoAmount = quote.cryptoAmount
  const fiatAmount = quote.fiatAmount

  const rate = bnOrZero(fiatAmount).div(cryptoAmount).toString()

  return {
    id: `banxa-${fiatCurrency.code}-${banxaTicker}-${Date.now()}`,
    provider: 'Banxa',
    providerLogo: banxaLogo,
    rate,
    fiatFee: bnOrZero(quote.processingFee).plus(bnOrZero(quote.partnerFee)).toFixed(),
    networkFee: bnOrZero(quote.networkFee).toFixed(),
    amount: direction === 'buy' ? cryptoAmount : fiatAmount,
    isBestRate: false,
    isCreditCard: direction === 'buy' ? true : false,
    isBankTransfer: direction === 'buy' ? false : true,
    isApplePay: false,
    isGooglePay: false,
    isSepa: paymentMethodId === 'sepa-bank-transfer',
  }
}
