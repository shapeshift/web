import type { AssetId } from '@shapeshiftoss/caip'
import axios from 'axios'
import { QUOTE_TIMEOUT_MS } from 'packages/swapper/src/constants'

import type { GetQuotesArgs, RampQuote } from '../../config'
import { getBanxaRequest } from './banxa'
import type { BanxaQuoteResponse } from './types'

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
  const params = getBanxaRequest({
    assetId: crypto as AssetId,
    fiat: fiatCurrency.code,
    direction,
    amount,
  })
  if (!params) return null

  const { data: quote } = await axios.get<BanxaQuoteResponse | undefined>(
    `${getConfig().VITE_PROXY_API_BASE_URL}/api/v1/banxa/quotes/${direction}`,
    { params, timeout: QUOTE_TIMEOUT_MS },
  )

  if (!quote) return null

  const { cryptoAmount, fiatAmount } = quote

  const rate = bnOrZero(fiatAmount).div(cryptoAmount).toString()

  return {
    id: `banxa-${params.fiat}-${params.crypto}-${Date.now()}`,
    provider: 'Banxa',
    providerLogo: banxaLogo,
    rate,
    fiatFee: bnOrZero(quote.processingFee).plus(bnOrZero(quote.partnerFee)).toFixed(),
    networkFee: bnOrZero(quote.networkFee).toFixed(),
    amount: direction === 'buy' ? cryptoAmount : fiatAmount,
    isBestRate: false,
    isCreditCard: params.paymentMethodId === 'debit-credit-card',
    isBankTransfer: params.paymentMethodId.endsWith('-bank-transfer'),
    isApplePay: false,
    isGooglePay: false,
    isSepa: params.paymentMethodId === 'sepa-bank-transfer',
  }
}
