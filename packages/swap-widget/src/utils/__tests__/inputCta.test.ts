import { describe, expect, it } from 'vitest'

import { getInputCta } from '../inputCta'

const base = {
  isDepositRoute: false,
  hasWalletForSellChain: true,
  isSellChainTypeConnected: true,
  sellChainName: 'Bitcoin',
  isUnsupportedChain: false,
  supportsDepositRoute: false,
  allowShapeshiftRedirect: true,
  hasReceiveAddress: true,
  hasSendAddress: true,
  hasAmount: true,
  isLoadingBalance: false,
  hasInsufficientBalance: false,
  isLoadingRates: false,
  hasRates: true,
  hasRatesError: false,
}

const noWallet = { hasWalletForSellChain: false, isSellChainTypeConnected: false }

describe('getInputCta', () => {
  it('offers a deposit when the selected rate supports it', () => {
    const cta = getInputCta({ ...base, ...noWallet, isDepositRoute: true })
    expect(cta).toEqual({ text: 'Continue without a wallet', disabled: false, action: 'deposit' })
  })

  it('asks for a refund address before it can quote a deposit', () => {
    const cta = getInputCta({ ...base, ...noWallet, isDepositRoute: true, hasSendAddress: false })
    expect(cta).toEqual({ text: 'Enter refund address', disabled: true, action: 'none' })
  })

  it('asks for a receive address before it can quote a deposit', () => {
    const cta = getInputCta({
      ...base,
      ...noWallet,
      isDepositRoute: true,
      hasReceiveAddress: false,
    })
    expect(cta).toEqual({ text: 'Enter receive address', disabled: true, action: 'none' })
  })

  it('falls back to connect when the selected rate is wallet-only', () => {
    const cta = getInputCta({ ...base, ...noWallet })
    expect(cta).toEqual({ text: 'Connect Bitcoin wallet', disabled: false, action: 'connect' })
  })

  it('redirects when the connected wallet cannot serve the sell chain', () => {
    const cta = getInputCta({ ...base, hasWalletForSellChain: false })
    expect(cta).toEqual({ text: 'Proceed on ShapeShift', disabled: false, action: 'redirect' })
  })

  it('blocks a sell chain the connected wallet cannot serve when the redirect is disabled', () => {
    const cta = getInputCta({
      ...base,
      hasWalletForSellChain: false,
      allowShapeshiftRedirect: false,
    })
    expect(cta).toEqual({
      text: 'Route not supported',
      disabled: true,
      action: 'none',
      isError: true,
    })
  })

  it('swaps normally with a connected wallet', () => {
    expect(getInputCta(base)).toEqual({ text: 'Swap', disabled: false, action: 'quote' })
  })

  it('blocks a wallet swap when the sell amount exceeds the balance', () => {
    const cta = getInputCta({ ...base, hasInsufficientBalance: true })
    expect(cta).toEqual({
      text: 'Insufficient balance',
      disabled: true,
      action: 'none',
      isError: true,
    })
  })

  it('waits for the wallet balance before allowing a swap', () => {
    const cta = getInputCta({ ...base, isLoadingBalance: true })
    expect(cta).toEqual({ text: 'Loading balance…', disabled: true, action: 'none' })
  })

  it('does not wait for the wallet balance on a deposit route', () => {
    const cta = getInputCta({ ...base, isDepositRoute: true, isLoadingBalance: true })
    expect(cta.action).toBe('deposit')
  })

  it('ignores the connected wallet balance on a deposit route', () => {
    const cta = getInputCta({ ...base, isDepositRoute: true, hasInsufficientBalance: true })
    expect(cta.action).toBe('deposit')
  })

  it('asks to connect before reporting an insufficient balance', () => {
    const cta = getInputCta({ ...base, ...noWallet, hasInsufficientBalance: true })
    expect(cta.action).toBe('connect')
  })

  it('offers a deposit on a chain the widget cannot sign for', () => {
    const cta = getInputCta({
      ...base,
      ...noWallet,
      isUnsupportedChain: true,
      supportsDepositRoute: true,
      isDepositRoute: true,
    })
    expect(cta.action).toBe('deposit')
  })

  it('asks for an amount on an unsupported chain where a deposit route can exist', () => {
    const cta = getInputCta({
      ...base,
      ...noWallet,
      isUnsupportedChain: true,
      supportsDepositRoute: true,
      hasAmount: false,
      hasRates: false,
    })
    expect(cta).toEqual({ text: 'Enter an amount', disabled: true, action: 'none' })
  })

  it('waits for rates on an unsupported chain where a deposit route can exist', () => {
    const cta = getInputCta({
      ...base,
      ...noWallet,
      isUnsupportedChain: true,
      supportsDepositRoute: true,
      isLoadingRates: true,
      hasRates: false,
    })
    expect(cta).toEqual({ text: 'Finding rates…', disabled: true, action: 'none' })
  })

  it('redirects straight away on an unsupported chain with no deposit route, before any amount', () => {
    const cta = getInputCta({
      ...base,
      ...noWallet,
      isUnsupportedChain: true,
      hasAmount: false,
      hasRates: false,
    })
    expect(cta).toEqual({ text: 'Proceed on ShapeShift', disabled: false, action: 'redirect' })
  })

  it('redirects an unsupported chain once rates show no deposit route, even if they failed', () => {
    const redirect = { text: 'Proceed on ShapeShift', disabled: false, action: 'redirect' }
    const unsupported = {
      ...base,
      ...noWallet,
      isUnsupportedChain: true,
      supportsDepositRoute: true,
    }

    expect(getInputCta(unsupported)).toEqual(redirect)
    expect(getInputCta({ ...unsupported, hasRates: false })).toEqual(redirect)
    expect(getInputCta({ ...unsupported, hasRates: false, hasRatesError: true })).toEqual(redirect)
  })

  it('blocks an unsupported chain when the redirect is disabled', () => {
    const cta = getInputCta({
      ...base,
      ...noWallet,
      isUnsupportedChain: true,
      hasRates: false,
      allowShapeshiftRedirect: false,
    })
    expect(cta).toEqual({
      text: 'Route not supported',
      disabled: true,
      action: 'none',
      isError: true,
    })
  })

  it('flags only dead-end states as errors', () => {
    expect(getInputCta({ ...base, hasRatesError: true }).isError).toBe(true)
    expect(getInputCta({ ...base, hasRates: false }).isError).toBe(true)
    expect(getInputCta({ ...base, hasAmount: false }).isError).toBeUndefined()
    expect(getInputCta({ ...base, isLoadingRates: true }).isError).toBeUndefined()
    expect(getInputCta({ ...base, hasReceiveAddress: false }).isError).toBeUndefined()
  })

  it('reports rate loading and failure states', () => {
    expect(getInputCta({ ...base, isLoadingRates: true }).text).toBe('Finding rates…')
    expect(getInputCta({ ...base, hasRatesError: true }).text).toBe('Rates unavailable')
    expect(getInputCta({ ...base, hasRates: false }).text).toBe('No routes found')
    expect(getInputCta({ ...base, hasAmount: false }).text).toBe('Enter an amount')
  })

  describe('minimumAmount priority', () => {
    const unsupportedDoge = {
      ...base,
      ...noWallet,
      sellChainName: 'Dogecoin',
      isUnsupportedChain: true,
      supportsDepositRoute: true,
      isDepositRoute: false,
      hasRates: false,
    }

    it('shows minimum amount on an unsupported chain with deposit support when minimumAmount is set', () => {
      const cta = getInputCta({
        ...unsupportedDoge,
        minimumAmount: '1 DOGE',
      })
      expect(cta).toEqual({
        text: 'Minimum is 1 DOGE',
        disabled: true,
        action: 'none',
        isError: true,
      })
    })

    it('falls back to ShapeShift redirect when unsupported chain has no minimumAmount and redirect is enabled', () => {
      const cta = getInputCta({
        ...unsupportedDoge,
        allowShapeshiftRedirect: true,
      })
      expect(cta).toEqual({
        text: 'Proceed on ShapeShift',
        disabled: false,
        action: 'redirect',
      })
    })

    it('falls back to Route not supported when unsupported chain has no minimumAmount and redirect is disabled', () => {
      const cta = getInputCta({
        ...unsupportedDoge,
        allowShapeshiftRedirect: false,
      })
      expect(cta).toEqual({
        text: 'Route not supported',
        disabled: true,
        action: 'none',
        isError: true,
      })
    })

    it('does not show minimum amount while rates are loading or when no amount is entered', () => {
      expect(
        getInputCta({
          ...unsupportedDoge,
          isLoadingRates: true,
          minimumAmount: '1 DOGE',
        }),
      ).toEqual({
        text: 'Finding rates…',
        disabled: true,
        action: 'none',
      })

      expect(
        getInputCta({
          ...unsupportedDoge,
          hasAmount: false,
          minimumAmount: '1 DOGE',
        }),
      ).toEqual({
        text: 'Enter an amount',
        disabled: true,
        action: 'none',
      })
    })

    it('retains early unsupported-chain fallback when supportsDepositRoute is false even if minimumAmount is passed', () => {
      expect(
        getInputCta({
          ...unsupportedDoge,
          supportsDepositRoute: false,
          minimumAmount: '1 DOGE',
        }),
      ).toEqual({
        text: 'Proceed on ShapeShift',
        disabled: false,
        action: 'redirect',
      })
    })
  })
})
