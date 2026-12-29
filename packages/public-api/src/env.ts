import { z } from 'zod'

const url = z.string().url()
const flag = z.enum(['true', 'false']).transform(v => v === 'true')

const envSchema = z.object({
  // Server
  PORT: z.string().regex(/^\d+$/, 'PORT must be numeric').default('3005'),
  NODE_ENV: z.string().default('development'),

  // Swap service
  SWAP_SERVICE_BASE_URL: url,
  SWAP_SERVICE_API_KEY: z.string().min(1),

  // ShapeShift-hosted APIs
  SHAPESHIFT_API_PREFIX: z.enum(['api', 'dev-api']).default('api'),

  // Swapper API keys
  BEBOP_API_KEY: z.string().min(1),
  BOB_GATEWAY_API_KEY: z.string().default(''),
  PANORA_API_KEY: z.string().default(''),
  CHAINFLIP_API_KEY: z.string().min(1),
  NEAR_INTENTS_API_KEY: z.string().min(1),
  RELAY_API_KEY: z.string().min(1),
  TRON_GRID_API_KEY: z.string().default(''),

  // Feature flags
  FEATURE_THORCHAINSWAP_LONGTAIL: flag,
  FEATURE_THORCHAINSWAP_L1_TO_LONGTAIL: flag,
  FEATURE_CHAINFLIP_SWAP_DCA: flag,

  // Affiliate
  DEFAULT_AFFILIATE_BPS: z.string().regex(/^\d+$/, 'DEFAULT_AFFILIATE_BPS must be numeric'),

  // Rate limiting
  RATE_LIMIT_GLOBAL_MAX: z.coerce.number().int().min(1),
  RATE_LIMIT_DATA_MAX: z.coerce.number().int().min(1),
  RATE_LIMIT_SWAP_RATES_MAX: z.coerce.number().int().min(1),
  RATE_LIMIT_SWAP_QUOTE_MAX: z.coerce.number().int().min(1),
  RATE_LIMIT_SWAP_STATUS_MAX: z.coerce.number().int().min(1),
  RATE_LIMIT_AFFILIATE_STATS_MAX: z.coerce.number().int().min(1),
  RATE_LIMIT_AFFILIATE_MUTATION_MAX: z.coerce.number().int().min(1),
  RATE_LIMIT_ACCOUNT_MAX: z.coerce.number().int().min(1).default(10),
})

const result = envSchema.safeParse(process.env)

if (!result.success) {
  console.error('Missing or invalid environment variables:')
  for (const issue of result.error.issues) {
    console.error(`  ${issue.path.join('.')}: ${issue.message}`)
  }
  process.exit(1)
}

const apiPrefix = result.data.SHAPESHIFT_API_PREFIX
const httpUrl = (subdomain: string) => `https://${apiPrefix}.${subdomain}.shapeshift.com`
const proxyUrl = (path: string) => `${httpUrl('proxy')}/api/v1/${path}`

export const firstClassEvmNodeUrls = {
  VITE_ETHEREUM_NODE_URL: `${httpUrl('ethereum')}/api/v1/jsonrpc`,
  VITE_BNBSMARTCHAIN_NODE_URL: `${httpUrl('bnbsmartchain')}/api/v1/jsonrpc`,
  VITE_AVALANCHE_NODE_URL: `${httpUrl('avalanche')}/api/v1/jsonrpc`,
  VITE_ARBITRUM_NODE_URL: `${httpUrl('arbitrum')}/api/v1/jsonrpc`,
  VITE_OPTIMISM_NODE_URL: `${httpUrl('optimism')}/api/v1/jsonrpc`,
  VITE_GNOSIS_NODE_URL: `${httpUrl('gnosis')}/api/v1/jsonrpc`,
  VITE_POLYGON_NODE_URL: `${httpUrl('polygon')}/api/v1/jsonrpc`,
  VITE_BASE_NODE_URL: `${httpUrl('base')}/api/v1/jsonrpc`,
}

export const env = Object.freeze({
  ...result.data,
  ...firstClassEvmNodeUrls,
  UNCHAINED_ETHEREUM_HTTP_URL: httpUrl('ethereum'),
  UNCHAINED_BITCOIN_HTTP_URL: httpUrl('bitcoin'),
  UNCHAINED_THORCHAIN_HTTP_URL: httpUrl('thorchain'),
  UNCHAINED_MAYACHAIN_HTTP_URL: httpUrl('mayachain'),
  UNCHAINED_COSMOS_HTTP_URL: httpUrl('cosmos'),
  UNCHAINED_AVALANCHE_HTTP_URL: httpUrl('avalanche'),
  UNCHAINED_BNBSMARTCHAIN_HTTP_URL: httpUrl('bnbsmartchain'),
  UNCHAINED_BASE_HTTP_URL: httpUrl('base'),
  UNCHAINED_ARBITRUM_HTTP_URL: httpUrl('arbitrum'),
  UNCHAINED_OPTIMISM_HTTP_URL: httpUrl('optimism'),
  UNCHAINED_POLYGON_HTTP_URL: httpUrl('polygon'),
  UNCHAINED_GNOSIS_HTTP_URL: httpUrl('gnosis'),
  UNCHAINED_DOGECOIN_HTTP_URL: httpUrl('dogecoin'),
  UNCHAINED_LITECOIN_HTTP_URL: httpUrl('litecoin'),
  UNCHAINED_BITCOINCASH_HTTP_URL: httpUrl('bitcoincash'),
  UNCHAINED_ZCASH_HTTP_URL: httpUrl('zcash'),
  UNCHAINED_SOLANA_HTTP_URL: httpUrl('solana'),
  UNCHAINED_THORCHAIN_V1_HTTP_URL: httpUrl('thorchain-v1'),
  SOLANA_NODE_URL: `${httpUrl('solana')}/api/v1/jsonrpc`,
  THORCHAIN_NODE_URL: `${httpUrl('thorchain')}/lcd`,
  MAYACHAIN_NODE_URL: `${httpUrl('mayachain')}/lcd`,
  THORCHAIN_MIDGARD_URL: `${httpUrl('thorchain')}/midgard/v2`,
  MAYACHAIN_MIDGARD_URL: `${httpUrl('mayachain')}/midgard/v2`,
  VITE_BOB_NODE_URL: 'https://rpc.gobob.xyz',
  VITE_ELYSIUM_NODE_URL: 'https://rpc.elysium.kinetiq.xyz',
  VITE_HYPEREVM_NODE_URL: 'https://rpc.hyperliquid.xyz/evm',
  VITE_KATANA_NODE_URL: 'https://rpc.katana.network',
  VITE_MEGAETH_NODE_URL: 'https://mainnet.megaeth.com/rpc',
  VITE_MONAD_NODE_URL: 'https://rpc.monad.xyz',
  VITE_PLASMA_NODE_URL: 'https://rpc.plasma.to',
  VITE_ROBINHOOD_NODE_URL: 'https://rpc.mainnet.chain.robinhood.com',
  VITE_ARC_NODE_URL: 'https://rpc.mainnet.arc.io',
  TRON_NODE_URL: 'https://api.trongrid.io',
  SUI_NODE_URL: 'https://fullnode.mainnet.sui.io',
  TON_NODE_URL: 'https://toncenter.com/api/v2/jsonRPC',
  STARKNET_NODE_URL: 'https://starknet-rpc.publicnode.com',
  NEAR_NODE_URL: 'https://rpc.fastnear.com',
  NEAR_NODE_URL_FALLBACK_1: 'https://near.drpc.org',
  NEAR_NODE_URL_FALLBACK_2: 'https://rpc.mainnet.near.org',
  FASTNEAR_API_URL: 'https://api.fastnear.com',
  APTOS_NODE_URL: 'https://fullnode.mainnet.aptoslabs.com',
  APTOS_INDEXER_URL: 'https://api.mainnet.aptoslabs.com',
  ACROSS_API_URL: proxyUrl('across'),
  FYND_BASE_URL: proxyUrl('fynd'),
  KYBER_BASE_URL: proxyUrl('kyber'),
  PORTALS_BASE_URL: proxyUrl('portals'),
  SYMBIOSIS_API_URL: proxyUrl('symbiosis'),
  ZRX_BASE_URL: proxyUrl('zrx'),
  CHAINFLIP_API_URL: 'https://chainflip-broker.io',
  COWSWAP_BASE_URL: 'https://api.cow.fi',
  DEBRIDGE_API_URL: 'https://dln.debridge.finance/v1.0',
  RELAY_API_URL: 'https://api.relay.link',
})
