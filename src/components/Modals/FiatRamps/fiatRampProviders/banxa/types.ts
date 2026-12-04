export type BanxaQuoteRequest = {
  partner: string
  paymentMethodId?: string
  crypto: string
  blockchain: string
  fiat: string
  cryptoAmount?: string
  fiatAmount?: string
  externalCustomerId?: string
  ipAddress?: string
  discountCode?: string
}
