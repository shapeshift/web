import { describe, expect, it } from 'vitest'

import type { Asset, AssetsListResponse } from './routes/assets/types'
import type { ChainsListResponse } from './routes/chains/types'
import type { QuoteResponse } from './routes/quote/types'
import { QuoteResponseSchema } from './routes/quote/types'
import type { RateResponse } from './routes/rates/types'
import { RateResponseSchema } from './routes/rates/types'

const API_URL = process.env.API_URL ?? `http://localhost:${process.env.PORT ?? '3001'}`

const VULTISIG_PARTNER_CODE = 'vultisig'

const ASSET_IDS = {
  ETH: 'eip155:1/slip44:60',
  USDC_ETH: 'eip155:1/erc20:0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
  USDT_ETH: 'eip155:1/erc20:0xdac17f958d2ee523a2206206994597c13d831ec7',
  USDC_ARB: 'eip155:42161/erc20:0xaf88d065e77c8cc2239327c5edb3a432268e5831',
  ETH_BASE: 'eip155:8453/slip44:60',
  BTC: 'bip122:000000000019d6689c085ae165831e93/slip44:0',
  ARC: 'eip155:5042/slip44:60',
  EURC_ARC: 'eip155:5042/erc20:0xbef5f6d51cb62b58e6a8f77868681825c6fe21c1',
  BOB: 'eip155:60808/slip44:60',
  ELYSIUM: 'eip155:99901/slip44:60',
  USDC_ELYSIUM: 'eip155:99901/erc20:0xb47c4c8f73f009cc0c0d3f92b388d13e293f0b65',
  HYPEREVM: 'eip155:999/slip44:60',
  KATANA: 'eip155:747474/slip44:60',
  MANTLE: 'eip155:5000/slip44:60',
  USDC_MANTLE: 'eip155:5000/erc20:0x09bc4e0d864854c6afb6eb9a9cdf58ac190d0df9',
  MEGAETH: 'eip155:4326/slip44:60',
  MONAD: 'eip155:143/slip44:60',
  PLASMA: 'eip155:9745/slip44:60',
  ROBINHOOD: 'eip155:4663/slip44:60',
  ZEC: 'bip122:00040fe8ec8471911baa1db1266ea15d/slip44:133',
  ATOM: 'cosmos:cosmoshub-4/slip44:118',
  RUNE: 'cosmos:thorchain-1/slip44:931',
  CACAO: 'cosmos:mayachain-mainnet-v1/slip44:931',
  SOL: 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp/slip44:501',
  TRX: 'tron:0x2b6653dc/slip44:195',
  USDT_TRON: 'tron:0x2b6653dc/trc20:TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
  SUI: 'sui:35834a8a/slip44:784',
  TON: 'ton:mainnet/slip44:607',
  NEAR: 'near:mainnet/slip44:397',
  STRK: 'starknet:SN_MAIN/slip44:9004',
} as const

const ADDRESS = {
  evm: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
  btc: 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq',
  zec: 't1Tcr8tigNAFvjm7tZ2Hq4bkFmsQzgY1TVZ',
  maya: 'maya1g98cy3n9mmjrpn0sxmn63lztelera37n8yyjwl',
  sol: 'GThUX1Atko4tqhN2NaiTazWSeFWMuiUvfFnyJyUghFMJ',
  tron: 'TT2T17KZhoDu47i2E4FWxfG79zdkEWkU9N',
} as const

// BOB Gateway compliance-screens both parties at order creation and flags the addresses above.
// Tron senders must also hold the sell amount, or fee estimation refuses to fall back.
const BOB_GATEWAY_ADDRESS = {
  evm: '0x90a48d5cf7343b08da12e067680b4c6dbfe551be',
  btc: 'bc1q9xrjfet2a05r3jvsxx66rru7pysevk5dvqasdw9eeea3rfqlk33qr4hghh',
  tron: 'TV6MuMXfmLbBqPZvBHdwFsDnQeVfnmiuSi',
} as const

const RATES: { label: string; sellAssetId: string; buyAssetId: string; amount: string }[] = [
  {
    label: 'Arc Chain',
    sellAssetId: ASSET_IDS.ARC,
    buyAssetId: ASSET_IDS.USDC_ETH,
    amount: '1000000000000000000',
  },
  {
    label: 'BOB Chain',
    sellAssetId: ASSET_IDS.BOB,
    buyAssetId: ASSET_IDS.USDC_ETH,
    amount: '1000000000000000000',
  },
  {
    label: 'Elysium Chain',
    sellAssetId: ASSET_IDS.ELYSIUM,
    buyAssetId: ASSET_IDS.USDC_ETH,
    amount: '1000000000000000000',
  },
  {
    label: 'HyperEVM Chain',
    sellAssetId: ASSET_IDS.HYPEREVM,
    buyAssetId: ASSET_IDS.USDC_ETH,
    amount: '1000000000000000000',
  },
  {
    label: 'Katana Chain',
    sellAssetId: ASSET_IDS.KATANA,
    buyAssetId: ASSET_IDS.USDC_ETH,
    amount: '1000000000000000000',
  },
  {
    label: 'Mantle Chain',
    sellAssetId: ASSET_IDS.MANTLE,
    buyAssetId: ASSET_IDS.USDC_ETH,
    amount: '10000000000000000000',
  },
  {
    label: 'MegaETH Chain',
    sellAssetId: ASSET_IDS.MEGAETH,
    buyAssetId: ASSET_IDS.USDC_ETH,
    amount: '1000000000000000000',
  },
  {
    label: 'Monad Chain',
    sellAssetId: ASSET_IDS.MONAD,
    buyAssetId: ASSET_IDS.USDC_ETH,
    amount: '1000000000000000000',
  },
  {
    label: 'Plasma Chain',
    sellAssetId: ASSET_IDS.PLASMA,
    buyAssetId: ASSET_IDS.USDC_ETH,
    amount: '1000000000000000000',
  },
  {
    label: 'Robinhood Chain',
    sellAssetId: ASSET_IDS.ROBINHOOD,
    buyAssetId: ASSET_IDS.USDC_ETH,
    amount: '100000000000000000',
  },
  {
    label: 'Zcash Chain',
    sellAssetId: ASSET_IDS.ZEC,
    buyAssetId: ASSET_IDS.BTC,
    amount: '100000000',
  },
  {
    label: 'Cosmos Chain',
    sellAssetId: ASSET_IDS.ATOM,
    buyAssetId: ASSET_IDS.BTC,
    amount: '10000000',
  },
  {
    label: 'THORChain Chain',
    sellAssetId: ASSET_IDS.RUNE,
    buyAssetId: ASSET_IDS.USDC_ETH,
    amount: '1000000000',
  },
  {
    label: 'Mayachain Chain',
    sellAssetId: ASSET_IDS.CACAO,
    buyAssetId: ASSET_IDS.BTC,
    amount: '1000000000000',
  },
  {
    label: 'Solana Chain',
    sellAssetId: ASSET_IDS.SOL,
    buyAssetId: ASSET_IDS.BTC,
    amount: '1000000000',
  },
]

// Destination-only chains - rejected as a sell asset, still valid as a buy asset
const NON_SELLABLE: { label: string; sellAssetId: string; buyAssetId: string; amount: string }[] = [
  {
    label: 'Sui',
    sellAssetId: ASSET_IDS.SUI,
    buyAssetId: ASSET_IDS.USDC_ETH,
    amount: '5000000000',
  },
  {
    label: 'TON',
    sellAssetId: ASSET_IDS.TON,
    buyAssetId: ASSET_IDS.USDC_ETH,
    amount: '5000000000',
  },
  {
    label: 'NEAR',
    sellAssetId: ASSET_IDS.NEAR,
    buyAssetId: ASSET_IDS.USDC_ETH,
    amount: '5000000000000000000000000',
  },
  {
    label: 'Starknet',
    sellAssetId: ASSET_IDS.STRK,
    buyAssetId: ASSET_IDS.USDC_ETH,
    amount: '50000000000000000000',
  },
]

const QUOTES: {
  label: string
  sellAssetId: string
  buyAssetId: string
  swapperName: string
  sendAddress: string
  receiveAddress: string
  amount: string
}[] = [
  {
    label: 'Second-Class EVM Adapter (HyperEVM)',
    sellAssetId: ASSET_IDS.HYPEREVM,
    buyAssetId: ASSET_IDS.USDC_ETH,
    swapperName: 'Relay',
    sendAddress: ADDRESS.evm,
    receiveAddress: ADDRESS.evm,
    amount: '1000000000000000000',
  },
  {
    label: 'UTXO Adapter (Zcash)',
    sellAssetId: ASSET_IDS.ZEC,
    buyAssetId: ASSET_IDS.BTC,
    swapperName: 'MAYAChain',
    sendAddress: ADDRESS.zec,
    receiveAddress: ADDRESS.btc,
    amount: '100000000',
  },
  {
    label: 'CosmosSDK Adapter (Mayachain)',
    sellAssetId: ASSET_IDS.CACAO,
    buyAssetId: ASSET_IDS.BTC,
    swapperName: 'MAYAChain',
    sendAddress: ADDRESS.maya,
    receiveAddress: ADDRESS.btc,
    amount: '1000000000000',
  },
  {
    label: 'Solana Adapter',
    sellAssetId: ASSET_IDS.SOL,
    buyAssetId: ASSET_IDS.BTC,
    swapperName: 'Chainflip',
    sendAddress: ADDRESS.sol,
    receiveAddress: ADDRESS.btc,
    amount: '1000000000',
  },
  {
    label: 'Tron Adapter',
    sellAssetId: ASSET_IDS.TRX,
    buyAssetId: ASSET_IDS.USDC_ETH,
    swapperName: 'Relay',
    sendAddress: ADDRESS.tron,
    receiveAddress: ADDRESS.evm,
    amount: '50000000',
  },
  {
    label: 'Second-Class EVM Adapter (BOB)',
    sellAssetId: ASSET_IDS.BOB,
    buyAssetId: ASSET_IDS.USDC_ETH,
    swapperName: 'Relay',
    sendAddress: ADDRESS.evm,
    receiveAddress: ADDRESS.evm,
    amount: '1000000000000000000',
  },
  {
    label: 'BOB Gateway UTXO leg (BTC -> Ethereum)',
    sellAssetId: ASSET_IDS.BTC,
    buyAssetId: ASSET_IDS.USDT_ETH,
    swapperName: 'BOB Gateway',
    sendAddress: BOB_GATEWAY_ADDRESS.btc,
    receiveAddress: BOB_GATEWAY_ADDRESS.evm,
    amount: '1000000',
  },
  {
    label: 'BOB Gateway EVM leg (Ethereum -> BTC)',
    sellAssetId: ASSET_IDS.USDT_ETH,
    buyAssetId: ASSET_IDS.BTC,
    swapperName: 'BOB Gateway',
    sendAddress: BOB_GATEWAY_ADDRESS.evm,
    receiveAddress: BOB_GATEWAY_ADDRESS.btc,
    amount: '50000000',
  },
  {
    label: 'BOB Gateway Tron leg (Tron -> BTC)',
    sellAssetId: ASSET_IDS.USDT_TRON,
    buyAssetId: ASSET_IDS.BTC,
    swapperName: 'BOB Gateway',
    sendAddress: BOB_GATEWAY_ADDRESS.tron,
    receiveAddress: BOB_GATEWAY_ADDRESS.btc,
    amount: '50000000',
  },
  {
    label: 'Second-Class EVM Adapter (Elysium)',
    sellAssetId: ASSET_IDS.ELYSIUM,
    buyAssetId: ASSET_IDS.USDC_ETH,
    swapperName: 'Relay',
    sendAddress: ADDRESS.evm,
    receiveAddress: ADDRESS.evm,
    amount: '1000000000000000000',
  },
  {
    label: 'Elysium same-chain (HYPE -> USDC)',
    sellAssetId: ASSET_IDS.ELYSIUM,
    buyAssetId: ASSET_IDS.USDC_ELYSIUM,
    swapperName: '0x',
    sendAddress: ADDRESS.evm,
    receiveAddress: ADDRESS.evm,
    amount: '1000000000000000000',
  },
  {
    label: 'Second-Class EVM Adapter (Arc)',
    sellAssetId: ASSET_IDS.ARC,
    buyAssetId: ASSET_IDS.USDC_ETH,
    swapperName: 'Relay',
    sendAddress: ADDRESS.evm,
    receiveAddress: ADDRESS.evm,
    amount: '1000000000000000000',
  },
  {
    label: 'Arc same-chain (USDC -> EURC)',
    sellAssetId: ASSET_IDS.ARC,
    buyAssetId: ASSET_IDS.EURC_ARC,
    swapperName: '0x',
    sendAddress: ADDRESS.evm,
    receiveAddress: ADDRESS.evm,
    amount: '1000000000000000000',
  },
  {
    label: 'Second-Class EVM Adapter (Robinhood)',
    sellAssetId: ASSET_IDS.ROBINHOOD,
    buyAssetId: ASSET_IDS.USDC_ETH,
    swapperName: 'Relay',
    sendAddress: ADDRESS.evm,
    receiveAddress: ADDRESS.evm,
    amount: '100000000000000000',
  },
  {
    label: 'Second-Class EVM Adapter (Mantle)',
    sellAssetId: ASSET_IDS.MANTLE,
    buyAssetId: ASSET_IDS.USDC_ETH,
    swapperName: 'Relay',
    sendAddress: ADDRESS.evm,
    receiveAddress: ADDRESS.evm,
    amount: '10000000000000000000',
  },
  {
    label: 'Mantle same-chain (MNT -> USDC)',
    sellAssetId: ASSET_IDS.MANTLE,
    buyAssetId: ASSET_IDS.USDC_MANTLE,
    swapperName: '0x',
    sendAddress: ADDRESS.evm,
    receiveAddress: ADDRESS.evm,
    amount: '10000000000000000000',
  },
  {
    label: 'KyberSwap (native sell)',
    sellAssetId: ASSET_IDS.ETH,
    buyAssetId: ASSET_IDS.USDC_ETH,
    swapperName: 'KyberSwap',
    sendAddress: ADDRESS.evm,
    receiveAddress: ADDRESS.evm,
    amount: '100000000000000000',
  },
  {
    label: 'KyberSwap (ERC20 sell)',
    sellAssetId: ASSET_IDS.USDC_ETH,
    buyAssetId: ASSET_IDS.ETH,
    swapperName: 'KyberSwap',
    sendAddress: ADDRESS.evm,
    receiveAddress: ADDRESS.evm,
    amount: '100000000',
  },
  {
    label: 'Across (ERC20 bridge)',
    sellAssetId: ASSET_IDS.USDC_ETH,
    buyAssetId: ASSET_IDS.USDC_ARB,
    swapperName: 'Across',
    sendAddress: ADDRESS.evm,
    receiveAddress: ADDRESS.evm,
    amount: '100000000',
  },
  {
    label: 'Across (native bridge)',
    sellAssetId: ASSET_IDS.ETH,
    buyAssetId: ASSET_IDS.ETH_BASE,
    swapperName: 'Across',
    sendAddress: ADDRESS.evm,
    receiveAddress: ADDRESS.evm,
    amount: '100000000000000000',
  },
]

const TEST_PAIRS = {
  evmSameChain: {
    sellAssetId: ASSET_IDS.ETH,
    buyAssetId: ASSET_IDS.USDC_ETH,
    sellAmountCryptoBaseUnit: '100000000000000000',
  },
  crossChain: {
    sellAssetId: ASSET_IDS.ETH,
    buyAssetId: ASSET_IDS.BTC,
    sellAmountCryptoBaseUnit: '100000000000000000',
  },
}

describe('health', () => {
  it('returns ok', async () => {
    const res = await fetch(`${API_URL}/health`)
    expect(res.ok).toBe(true)
    const data = (await res.json()) as { status: string }
    expect(data.status).toBe('ok')
  })
})

describe('/v1/chains', () => {
  it('returns a non-empty list of chains', async () => {
    const res = await fetch(`${API_URL}/v1/chains`)
    expect(res.ok).toBe(true)
    const data = (await res.json()) as ChainsListResponse
    expect(Array.isArray(data.chains)).toBe(true)
    expect(data.chains.length).toBeGreaterThan(0)
    const [first] = data.chains
    expect(first).toMatchObject({ chainId: expect.any(String), name: expect.any(String) })
  })

  it('flags destination-only chains as not sell supported', async () => {
    const res = await fetch(`${API_URL}/v1/chains`)
    expect(res.ok).toBe(true)
    const data = (await res.json()) as ChainsListResponse
    const byChainId = new Map(data.chains.map(chain => [chain.chainId, chain]))

    expect(byChainId.get('eip155:1')?.isSellSupported).toBe(true)
    for (const { sellAssetId } of NON_SELLABLE) {
      const [chainId = ''] = sellAssetId.split('/')
      expect(byChainId.get(chainId)?.isSellSupported).toBe(false)
    }
  })
})

describe('/v1/assets', () => {
  it('returns a non-empty list of assets', async () => {
    const res = await fetch(`${API_URL}/v1/assets?limit=10`)
    expect(res.ok).toBe(true)
    const data = (await res.json()) as AssetsListResponse
    expect(Array.isArray(data.assets)).toBe(true)
    expect(data.assets.length).toBeGreaterThan(0)
  })

  it('returns a single asset by id', async () => {
    const res = await fetch(`${API_URL}/v1/assets/${encodeURIComponent(ASSET_IDS.ETH)}`)
    expect(res.ok).toBe(true)
    const asset = (await res.json()) as Asset
    expect(asset).toMatchObject({ chainId: expect.any(String), symbol: expect.any(String) })
  })
})

describe('/v1/swap/rates', () => {
  it('does not require authentication', { retry: 2 }, async () => {
    const params = new URLSearchParams({
      sellAssetId: ASSET_IDS.ETH,
      buyAssetId: ASSET_IDS.USDC_ETH,
      sellAmountCryptoBaseUnit: '100000000000000000',
    })
    const res = await fetch(`${API_URL}/v1/swap/rates?${params}`)
    expect(res.status).not.toBe(401)
  })

  it('returns rates for an EVM same-chain pair', async () => {
    const { sellAssetId, buyAssetId, sellAmountCryptoBaseUnit } = TEST_PAIRS.evmSameChain
    const params = new URLSearchParams({ sellAssetId, buyAssetId, sellAmountCryptoBaseUnit })
    const res = await fetch(`${API_URL}/v1/swap/rates?${params}`, {
      headers: { 'X-Partner-Code': VULTISIG_PARTNER_CODE },
    })
    expect(res.ok).toBe(true)
    const data = (await res.json()) as RateResponse
    expect(Array.isArray(data.rates)).toBe(true)
    const validRates = data.rates.filter(
      r => !r.error && r.buyAmountCryptoBaseUnit && r.buyAmountCryptoBaseUnit !== '0',
    )
    expect(validRates.length).toBeGreaterThan(0)
  })

  it('returns rates for a cross-chain pair', async () => {
    const { sellAssetId, buyAssetId, sellAmountCryptoBaseUnit } = TEST_PAIRS.crossChain
    const params = new URLSearchParams({ sellAssetId, buyAssetId, sellAmountCryptoBaseUnit })
    const res = await fetch(`${API_URL}/v1/swap/rates?${params}`, {
      headers: { 'X-Partner-Code': VULTISIG_PARTNER_CODE },
    })
    expect(res.ok).toBe(true)
    const data = (await res.json()) as RateResponse
    expect(Array.isArray(data.rates)).toBe(true)
    const validRates = data.rates.filter(
      r => !r.error && r.buyAmountCryptoBaseUnit && r.buyAmountCryptoBaseUnit !== '0',
    )
    expect(validRates.length).toBeGreaterThan(0)
  })

  it('uses default affiliate bps when no partner code is provided', async () => {
    const { sellAssetId, buyAssetId, sellAmountCryptoBaseUnit } = TEST_PAIRS.evmSameChain
    const params = new URLSearchParams({ sellAssetId, buyAssetId, sellAmountCryptoBaseUnit })
    const res = await fetch(`${API_URL}/v1/swap/rates?${params}`)
    expect(res.ok).toBe(true)
    const data = (await res.json()) as RateResponse
    const [first] = data.rates
    expect(first.affiliateBps).toBe('60')
  })

  it('uses resolved affiliate bps when a valid partner code is provided', async () => {
    const { sellAssetId, buyAssetId, sellAmountCryptoBaseUnit } = TEST_PAIRS.evmSameChain
    const params = new URLSearchParams({ sellAssetId, buyAssetId, sellAmountCryptoBaseUnit })
    const res = await fetch(`${API_URL}/v1/swap/rates?${params}`, {
      headers: { 'X-Partner-Code': VULTISIG_PARTNER_CODE },
    })
    expect(res.ok).toBe(true)
    const data = (await res.json()) as RateResponse
    const [first] = data.rates
    expect(typeof first.affiliateBps).toBe('string')
    expect(Number(first.affiliateBps)).toBeGreaterThan(0)
  })

  it.each(RATES)(
    'returns a rate for $label',
    { timeout: 30_000, retry: 2 },
    async ({ sellAssetId, buyAssetId, amount }) => {
      const params = new URLSearchParams({
        sellAssetId,
        buyAssetId,
        sellAmountCryptoBaseUnit: amount,
      })
      const res = await fetch(`${API_URL}/v1/swap/rates?${params}`)
      expect(res.ok).toBe(true)
      const data = (await res.json()) as RateResponse
      const parsed = RateResponseSchema.safeParse(data)
      expect(parsed.success ? [] : parsed.error.issues).toEqual([])
      const validRates = data.rates.filter(
        r => !r.error && r.buyAmountCryptoBaseUnit && r.buyAmountCryptoBaseUnit !== '0',
      )
      expect(validRates.length).toBeGreaterThan(0)
    },
  )

  it.each(NON_SELLABLE)('rejects $label as a sell asset', async ({ sellAssetId, buyAssetId }) => {
    const params = new URLSearchParams({
      sellAssetId,
      buyAssetId,
      sellAmountCryptoBaseUnit: '1000000',
    })
    const res = await fetch(`${API_URL}/v1/swap/rates?${params}`)
    expect(res.status).toBe(400)
    const data = (await res.json()) as { error: string; code: string }
    expect(data.code).toBe('UNSUPPORTED_SELL_CHAIN')
  })

  it.each(NON_SELLABLE)(
    'returns a rate buying into $label',
    { timeout: 30_000, retry: 2 },
    async ({ sellAssetId: buyAssetId }) => {
      const params = new URLSearchParams({
        sellAssetId: ASSET_IDS.USDC_ETH,
        buyAssetId,
        sellAmountCryptoBaseUnit: '100000000',
      })
      const res = await fetch(`${API_URL}/v1/swap/rates?${params}`)
      expect(res.ok).toBe(true)
      const data = (await res.json()) as RateResponse
      const validRates = data.rates.filter(
        r => !r.error && r.buyAmountCryptoBaseUnit && r.buyAmountCryptoBaseUnit !== '0',
      )
      expect(validRates.length).toBeGreaterThan(0)
    },
  )
})

describe('/v1/swap/quote', () => {
  it('does not require authentication', { retry: 2 }, async () => {
    const res = await fetch(`${API_URL}/v1/swap/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sellAssetId: ASSET_IDS.ETH,
        buyAssetId: ASSET_IDS.USDC_ETH,
        sellAmountCryptoBaseUnit: '100000000000000000',
        sendAddress: ADDRESS.evm,
        receiveAddress: ADDRESS.evm,
        swapperName: '0x',
      }),
    })
    expect(res.status).not.toBe(401)
    const data = (await res.json()) as QuoteResponse
    expect(data).toMatchObject({ quoteId: expect.any(String), swapperName: expect.any(String) })
  })

  it.each(QUOTES)(
    'returns a quote $label via $swapperName',
    { timeout: 30_000, retry: 2 },
    async ({ sellAssetId, buyAssetId, swapperName, sendAddress, receiveAddress, amount }) => {
      const res = await fetch(`${API_URL}/v1/swap/quote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sellAssetId,
          buyAssetId,
          sellAmountCryptoBaseUnit: amount,
          sendAddress,
          receiveAddress,
          swapperName,
        }),
      })
      const data = (await res.json()) as QuoteResponse & { error?: unknown }
      expect(res.ok).toBe(true)
      expect(data.quoteId).toEqual(expect.any(String))
      const parsed = QuoteResponseSchema.safeParse(data)
      expect(parsed.success ? [] : parsed.error.issues).toEqual([])
    },
  )

  it.each(NON_SELLABLE)('rejects $label as a sell asset', async ({ sellAssetId, buyAssetId }) => {
    const res = await fetch(`${API_URL}/v1/swap/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sellAssetId,
        buyAssetId,
        sellAmountCryptoBaseUnit: '1000000',
        sendAddress: ADDRESS.evm,
        receiveAddress: ADDRESS.evm,
        swapperName: 'NEAR Intents',
      }),
    })
    expect(res.status).toBe(400)
    const data = (await res.json()) as { error: string; code: string }
    expect(data.code).toBe('UNSUPPORTED_SELL_CHAIN')
  })

  it.each([
    {
      label: 'a receive address from another chain',
      body: { receiveAddress: ADDRESS.evm },
      code: 'INVALID_RECEIVE_ADDRESS',
    },
    {
      label: 'a send address with a bad checksum',
      body: { sendAddress: 't1Tcr8tigNAFvjm7tZ2Hq4bkFmsQzhuhUfd' },
      code: 'INVALID_SEND_ADDRESS',
    },
    {
      label: 'an xpub that does not decode',
      body: { xpub: 'xpub-not-a-key' },
      code: 'INVALID_XPUB',
    },
  ])('rejects $label', async ({ body, code }) => {
    const res = await fetch(`${API_URL}/v1/swap/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sellAssetId: ASSET_IDS.ZEC,
        buyAssetId: ASSET_IDS.BTC,
        sellAmountCryptoBaseUnit: '100000000',
        sendAddress: ADDRESS.zec,
        receiveAddress: ADDRESS.btc,
        swapperName: 'MAYAChain',
        ...body,
      }),
    })
    expect(res.status).toBe(400)
    const data = (await res.json()) as { error: string; code: string }
    expect(data.code).toBe(code)
  })

  it.each(QUOTES)(
    'returns transactionData for $label',
    { timeout: 30_000, retry: 2 },
    async ({ sellAssetId, buyAssetId, swapperName, sendAddress, receiveAddress, amount }) => {
      const res = await fetch(`${API_URL}/v1/swap/quote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sellAssetId,
          buyAssetId,
          sellAmountCryptoBaseUnit: amount,
          sendAddress,
          receiveAddress,
          swapperName,
        }),
      })
      expect(res.ok).toBe(true)
      const data = (await res.json()) as QuoteResponse
      expect(data.steps[0].transactionData).toBeDefined()
    },
  )
})
