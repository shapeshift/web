export type BanxaQuoteRequest = {
  paymentMethodId: string
  crypto: string
  blockchain: string
  fiat: string
  cryptoAmount?: string
  fiatAmount?: string
}

export type BanxaQuoteResponse = {
  cryptoAmount: string
  fiatAmount: string
  processingFee?: string
  networkFee?: string
  partnerFee?: string
}
