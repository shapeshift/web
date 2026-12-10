// Query for user-service GET /banxa/quotes/:direction, which forwards it to Banxa.
export type BanxaQuoteRequest = {
  paymentMethodId: string
  crypto: string
  blockchain: string
  fiat: string
  cryptoAmount?: string
  fiatAmount?: string
}
