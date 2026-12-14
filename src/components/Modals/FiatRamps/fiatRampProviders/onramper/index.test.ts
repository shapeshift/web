import { beforeEach, describe, expect, it, vi } from 'vitest'

import { FiatRampAction } from '../../FiatRampsCommon'
import { createOnRamperUrl } from './index'

const { post } = vi.hoisted(() => ({ post: vi.fn() }))

vi.mock('axios', () => ({
  default: {
    post,
    isAxiosError: (error: unknown) =>
      Boolean(error && typeof error === 'object' && 'response' in error),
  },
}))
vi.mock('@/config', () => ({
  getConfig: () => ({
    VITE_PROXY_API_BASE_URL: 'https://api.proxy.shapeshift.com',
    VITE_ONRAMPER_WIDGET_URL: 'https://buy.onramper.com/',
  }),
}))
vi.mock('./utils', () => ({
  onramperCurrenciesQueryOptions: {},
  findAssetIdByOnramperCrypto: vi.fn(),
  findOnramperTokenIdByAssetId: vi.fn(),
}))

const props = {
  action: FiatRampAction.Buy,
  assetId: 'eip155:1/slip44:60',
  address: '0x' + '11'.repeat(20),
  fiatCurrency: 'usd',
  fiatAmount: '100',
  options: { language: 'en', mode: 'dark' as const, currentUrl: 'https://app.shapeshift.com/buy' },
}

const signedUrl = 'https://buy.onramper.com/?sigV2=v2%3Atest'

beforeEach(() => {
  post.mockReset().mockResolvedValue({ data: { url: signedUrl } })
})

describe('createOnRamperUrl', () => {
  it('posts one checkout request to the proxy signer with the buy wallet prefill', async () => {
    expect(await createOnRamperUrl(props)).toBe(signedUrl)

    expect(post).toHaveBeenCalledTimes(1)
    expect(post).toHaveBeenCalledWith(
      'https://api.proxy.shapeshift.com/api/v1/onramper/sign',
      {
        crypto: 'eth',
        fiat: 'USD',
        action: 'buy',
        amount: '100',
        language: 'en',
        theme: 'dark',
        redirectUrl: 'https://app.shapeshift.com/buy',
        wallet: { chainId: 'eip155:1', address: props.address },
      },
      expect.objectContaining({ timeout: expect.any(Number) }),
    )
  })

  it('sends the crypto amount for a sell', async () => {
    await createOnRamperUrl({
      ...props,
      action: FiatRampAction.Sell,
      amountCryptoPrecision: '0.02',
    })

    expect(post.mock.calls[0][1]).toMatchObject({ action: 'sell', amount: '0.02' })
    expect(post.mock.calls[0][1]).not.toHaveProperty('wallet')
  })

  it('omits the wallet until the receive address is known', async () => {
    await createOnRamperUrl({ ...props, address: '' })

    expect(post.mock.calls[0][1]).not.toHaveProperty('wallet')
  })

  it.each([
    ['100.', '100'],
    ['.5', '0.5'],
  ])('normalizes a partially typed amount %s to %s', async (fiatAmount, amount) => {
    await createOnRamperUrl({ ...props, fiatAmount })

    expect(post.mock.calls[0][1]).toMatchObject({ amount })
  })

  it('omits the amount when none is entered', async () => {
    await createOnRamperUrl({ ...props, fiatAmount: undefined })

    expect(post.mock.calls[0][1]).not.toHaveProperty('amount')
  })

  it.each(['https://localhost:3000/buy', 'https://release.shapeshift.com/buy'])(
    'sends the redirect from https app url %s',
    async currentUrl => {
      await createOnRamperUrl({ ...props, options: { ...props.options, currentUrl } })

      expect(post.mock.calls[0][1]).toMatchObject({ redirectUrl: currentUrl })
    },
  )

  it.each([
    'http://localhost:3000/buy',
    'https://preview.pages.dev/buy',
    'https://evilshapeshift.com/buy',
  ])('omits the redirect from %s', async currentUrl => {
    await createOnRamperUrl({ ...props, options: { ...props.options, currentUrl } })

    expect(post.mock.calls[0][1]).not.toHaveProperty('redirectUrl')
  })

  it.each([
    'https://evil.example/',
    'https://buy.onramper.com.evil.example/',
    'http://buy.onramper.com/',
    'https://user:pass@buy.onramper.com/',
    'https://buy.onramper.com/elsewhere',
  ])('rejects a signer response pointing at %s', async url => {
    post.mockResolvedValueOnce({ data: { url } })

    await expect(createOnRamperUrl(props)).rejects.toThrow('Invalid checkout URL')
  })

  it('surfaces the signer error message', async () => {
    post.mockRejectedValueOnce({ response: { status: 400, data: { error: 'Invalid fiat' } } })

    await expect(createOnRamperUrl(props)).rejects.toThrow('Invalid fiat')
  })
})
