import { describe, expect, it } from 'vitest'

import type { TradeRate } from '../../types'
import { SwapperName } from '../../types'
import {
  getActiveRate,
  isExternalPaymentRate,
  isSwappableRate,
  pickDefaultRate,
  pickDepositRate,
  shouldUseDepositFlow,
} from '../depositFlow'

const makeRate = (overrides: Partial<TradeRate>): TradeRate =>
  ({
    swapperName: SwapperName.Chainflip,
    rate: '1',
    buyAmountCryptoBaseUnit: '1',
    sellAmountCryptoBaseUnit: '1',
    steps: 1,
    shapeshiftBps: '0',
    affiliateBps: '0',
    ...overrides,
  }) as TradeRate

describe('isExternalPaymentRate', () => {
  it('is true when the rate reports deposit-address support', () => {
    expect(isExternalPaymentRate(makeRate({ supportsExternalPayment: true }))).toBe(true)
  })

  it('is false when the flag is absent', () => {
    expect(isExternalPaymentRate(makeRate({}))).toBe(false)
  })
})

describe('shouldUseDepositFlow', () => {
  it('is true for a deposit-capable rate with no wallet on the sell chain', () => {
    const rate = makeRate({ supportsExternalPayment: true })
    expect(shouldUseDepositFlow({ rate, hasWalletForSellChain: false })).toBe(true)
  })

  it('is false once a wallet is connected for the sell chain', () => {
    const rate = makeRate({ supportsExternalPayment: true })
    expect(shouldUseDepositFlow({ rate, hasWalletForSellChain: true })).toBe(false)
  })

  it('is false for a wallet-only swapper', () => {
    expect(shouldUseDepositFlow({ rate: makeRate({}), hasWalletForSellChain: false })).toBe(false)
  })

  it('is false with no rate', () => {
    expect(shouldUseDepositFlow({ rate: undefined, hasWalletForSellChain: false })).toBe(false)
  })
})

describe('pickDepositRate', () => {
  const chainflip = makeRate({ supportsExternalPayment: true })
  const near = makeRate({
    swapperName: SwapperName.NearIntents,
    supportsExternalPayment: true,
  })
  const relay = makeRate({ swapperName: SwapperName.Relay })

  it('keeps the swapper that was already quoted', () => {
    expect(pickDepositRate([relay, chainflip, near], 'NEAR Intents')).toBe(near)
  })

  it('falls back to the best externally payable rate when that swapper no longer rates', () => {
    expect(pickDepositRate([relay, chainflip, near], 'THORChain')).toBe(chainflip)
  })

  it('never picks a wallet-only swapper', () => {
    expect(pickDepositRate([relay], 'Relay')).toBeUndefined()
  })

  it('is undefined with no rates', () => {
    expect(pickDepositRate(undefined, 'Chainflip')).toBeUndefined()
  })
})

describe('isSwappableRate', () => {
  it('is any route on a chain the widget signs for', () => {
    expect(isSwappableRate(true, makeRate({ supportsExternalPayment: false }))).toBe(true)
    expect(isSwappableRate(true, makeRate({ supportsExternalPayment: true }))).toBe(true)
  })

  it('is only an externally paid route on a chain the widget cannot sign for', () => {
    expect(isSwappableRate(false, makeRate({ supportsExternalPayment: true }))).toBe(true)
    expect(isSwappableRate(false, makeRate({ supportsExternalPayment: false }))).toBe(false)
    expect(isSwappableRate(false, makeRate({}))).toBe(false)
  })
})

describe('pickDefaultRate', () => {
  const maya = makeRate({
    swapperName: SwapperName.Mayachain,
    supportsExternalPayment: false,
  })
  const near = makeRate({
    swapperName: SwapperName.NearIntents,
    supportsExternalPayment: true,
  })

  it('takes the best rate on a chain the widget signs for', () => {
    expect(pickDefaultRate([maya, near], true)).toBe(maya)
  })

  it('takes the best swappable rate on a chain the widget cannot sign for', () => {
    expect(pickDefaultRate([maya, near], false)).toBe(near)
  })

  it('falls back to the best rate when none can run here', () => {
    expect(pickDefaultRate([maya], false)).toBe(maya)
    expect(pickDefaultRate(undefined, false)).toBeUndefined()
  })
})

describe('getActiveRate', () => {
  const maya = makeRate({
    swapperName: SwapperName.Mayachain,
    supportsExternalPayment: false,
  })
  const near = makeRate({
    swapperName: SwapperName.NearIntents,
    supportsExternalPayment: true,
  })
  const staleMaya = { ...maya, buyAmountCryptoBaseUnit: '2' }

  it('follows the picked swapper into each new poll', () => {
    expect(getActiveRate([near, maya], staleMaya, false)).toBe(maya)
  })

  it('falls back to the default when the picked swapper stopped quoting', () => {
    expect(getActiveRate([near], staleMaya, false)).toBe(near)
  })

  it('is the default when nothing was picked', () => {
    expect(getActiveRate([maya, near], null, false)).toBe(near)
  })
})
