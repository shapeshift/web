import { describe, expect, it } from 'vitest'

import { getCacaoUsdPrice } from '../cacaoPrice'

describe('getCacaoUsdPrice', () => {
  it('prices CACAO (10dp) against the pool asset (8dp) at its usd price', () => {
    // 10 BTC against 1,000,000 CACAO at $50,000/BTC => $0.50
    expect(
      getCacaoUsdPrice(
        { balance_asset: '1000000000', balance_cacao: '10000000000000000' },
        '50000',
      ),
    ).toBe('0.5')
  })

  it('returns undefined for an empty pool', () => {
    expect(
      getCacaoUsdPrice({ balance_asset: '1000000000', balance_cacao: '0' }, '50000'),
    ).toBeUndefined()
  })

  it('returns undefined without a pool asset price', () => {
    expect(
      getCacaoUsdPrice({ balance_asset: '1000000000', balance_cacao: '10000000000000000' }, '0'),
    ).toBeUndefined()
  })
})
