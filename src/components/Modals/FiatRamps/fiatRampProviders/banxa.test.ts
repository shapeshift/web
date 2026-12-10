import { beforeEach, describe, expect, it, vi } from 'vitest'

import { FiatRampAction } from '../FiatRampsCommon'
import { createBanxaUrl } from './banxa'

const { post } = vi.hoisted(() => ({ post: vi.fn() }))
vi.mock('axios', () => ({ default: { post } }))
vi.mock('@/config', () => ({
  getConfig: () => ({ VITE_USER_SERVER_URL: 'https://api.user-service.example' }),
}))

const address = '0x' + '11'.repeat(20)
const props = {
  action: FiatRampAction.Buy,
  assetId: 'eip155:1/slip44:60',
  address,
  fiatCurrency: 'usd',
  fiatAmount: '100',
  amountCryptoPrecision: undefined as string | undefined,
  options: { language: 'en', mode: 'dark' as const },
}
const checkoutUrl = 'https://shapeshift.banxa.com/portal?oid=1&signature=abc'

describe('createBanxaUrl', () => {
  beforeEach(() => {
    post.mockReset()
    post.mockResolvedValue({ data: { checkoutUrl } })
  })

  it('asks user-service to create the order instead of building a referral link', async () => {
    await expect(createBanxaUrl(props)).resolves.toBe(checkoutUrl)
    expect(post).toHaveBeenCalledWith(
      '/banxa/orders',
      {
        action: 'buy',
        crypto: 'ETH',
        blockchain: 'ETH',
        fiat: 'USD',
        walletAddress: address,
        fiatAmount: '100',
      },
      expect.objectContaining({ baseURL: 'https://api.user-service.example' }),
    )
  })

  it('sells the entered crypto amount', async () => {
    await createBanxaUrl({ ...props, action: FiatRampAction.Sell, amountCryptoPrecision: '0.5' })
    expect(post.mock.calls[0][1]).toMatchObject({ action: 'sell', cryptoAmount: '0.5' })
    expect(post.mock.calls[0][1]).not.toHaveProperty('fiatAmount')
  })

  it('refuses a sell without a crypto amount instead of sending the fiat amount', async () => {
    await expect(
      createBanxaUrl({ ...props, action: FiatRampAction.Sell, amountCryptoPrecision: '' }),
    ).rejects.toThrow('Sell amount is required')
    expect(post).not.toHaveBeenCalled()
  })

  it.each([
    'https://banxa.com.evil.example/portal',
    'http://shapeshift.banxa.com/portal',
    'https://user:pass@shapeshift.banxa.com/portal',
  ])('refuses a checkout URL off Banxa: %s', async url => {
    post.mockResolvedValue({ data: { checkoutUrl: url } })
    await expect(createBanxaUrl(props)).rejects.toThrow('Invalid checkout URL')
  })

  it('accepts the sandbox checkout domain', async () => {
    const sandbox = 'https://shapeshift.banxa-sandbox.com/portal?oid=1'
    post.mockResolvedValue({ data: { checkoutUrl: sandbox } })
    await expect(createBanxaUrl(props)).resolves.toBe(sandbox)
  })

  it('rejects assets Banxa does not list', async () => {
    await expect(createBanxaUrl({ ...props, assetId: 'eip155:1/erc20:0xdead' })).rejects.toThrow(
      'Asset not supported by Banxa',
    )
    expect(post).not.toHaveBeenCalled()
  })
})
