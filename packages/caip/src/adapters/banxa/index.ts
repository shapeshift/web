import entries from 'lodash/entries'

import type { AssetId } from '../../assetId/assetId'
import type { ChainId } from '../../chainId/chainId'
import {
  aptosAssetId,
  aptosChainId,
  arbitrumAssetId,
  arbitrumChainId,
  avalancheAssetId,
  avalancheChainId,
  baseAssetId,
  baseChainId,
  bchAssetId,
  bchChainId,
  bobAssetId,
  bobChainId,
  bscAssetId,
  bscChainId,
  btcAssetId,
  btcChainId,
  celoAssetId,
  celoChainId,
  cosmosAssetId,
  cosmosChainId,
  cronosAssetId,
  cronosChainId,
  dogeAssetId,
  dogeChainId,
  ethAssetId,
  ethChainId,
  ltcAssetId,
  ltcChainId,
  nearAssetId,
  nearChainId,
  optimismAssetId,
  optimismChainId,
  polygonAssetId,
  polygonChainId,
  solanaChainId,
  solAssetId,
  sonicAssetId,
  sonicChainId,
  suiAssetId,
  suiChainId,
  tonChainId,
  tronAssetId,
  tronChainId,
  unichainAssetId,
  unichainChainId,
  usdcAssetId,
  usdcOnAptosAssetId,
  usdcOnArbitrumOneAssetId,
  usdcOnSolanaAssetId,
  usdtAssetId,
  usdtOnArbitrumOneAssetId,
  usdtOnBscAssetId,
  usdtOnSolanaAssetId,
  usdtOnTonAssetId,
  usdtOnTronAssetId,
  wbtcAssetId,
} from '../../constants'

// From Banxa's GET /v2/crypto/buy and /v2/crypto/sell, limited to assets in our asset data
const AssetIdToBanxaTickerMap: Record<AssetId, string> = {
  [usdcOnAptosAssetId]: 'USDC',
  [aptosAssetId]: 'APT',
  [bchAssetId]: 'BCH',
  [btcAssetId]: 'BTC',
  [dogeAssetId]: 'DOGE',
  [ltcAssetId]: 'LTC',
  [cosmosAssetId]: 'ATOM',
  [wbtcAssetId]: 'WBTC',
  [usdcAssetId]: 'USDC',
  [usdtAssetId]: 'USDT',
  [ethAssetId]: 'ETH',
  [optimismAssetId]: 'ETH',
  [unichainAssetId]: 'ETH',
  [polygonAssetId]: 'POL',
  [sonicAssetId]: 'S',
  [cronosAssetId]: 'CRO',
  [usdcOnArbitrumOneAssetId]: 'USDC',
  [usdtOnArbitrumOneAssetId]: 'USDT',
  [arbitrumAssetId]: 'ETH',
  [celoAssetId]: 'CELO',
  [avalancheAssetId]: 'AVAX',
  [usdtOnBscAssetId]: 'USDT',
  [bscAssetId]: 'BNB',
  [bobAssetId]: 'ETH',
  [baseAssetId]: 'ETH',
  [nearAssetId]: 'NEAR',
  [solAssetId]: 'SOL',
  [usdcOnSolanaAssetId]: 'USDC',
  [usdtOnSolanaAssetId]: 'USDT',
  [suiAssetId]: 'SUI',
  [usdtOnTonAssetId]: 'USDT',
  [tronAssetId]: 'TRX',
  [usdtOnTronAssetId]: 'USDT',
  'eip155:1/erc20:0x0bc529c00c6401aef6d220be8c6ea1667f6ad93e': 'YFI',
  'eip155:1/erc20:0x0d8775f648430679a709e98d2b0cb6250d2887ef': 'BAT',
  'eip155:1/erc20:0x0d88ed6e74bbfd96b831231638b66c05571e824f': 'AVT',
  'eip155:1/erc20:0x0f5d2fb29fb7d3cfee444a200298f468908cc942': 'MANA',
  'eip155:1/erc20:0x1abaea1f7c830bd89acc67ec4af516284b1bc33c': 'EURC',
  'eip155:1/erc20:0x1f9840a85d5af5bf1d1762f925bdaddc4201f984': 'UNI',
  'eip155:1/erc20:0x3506424f91fd33084466f402d5d97f05f8e3b4af': 'CHZ',
  'eip155:1/erc20:0x3845badade8e6dff049820680d1f14bd3903a5d0': 'SAND',
  'eip155:1/erc20:0x41e5560054824ea6b0732e656e3ad64e20e94e45': 'CVC',
  'eip155:1/erc20:0x42bbfa2e77757c645eeaad1655e0911a7553efbc': 'BOBA',
  'eip155:1/erc20:0x455e53cbb86018ac2b8092fdcd39d8444affc3f6': 'POL',
  'eip155:1/erc20:0x4cce605ed955295432958d8951d0b176c10720d5': 'AUDD',
  'eip155:1/erc20:0x4d224452801aced8b2f0aebe155379bb5d594381': 'APE',
  'eip155:1/erc20:0x509a38b7a1cc0dcd83aa9d06214663d9ec7c7f4a': 'BST',
  'eip155:1/erc20:0x514910771af9ca656af840dff83e8264ecf986ca': 'LINK',
  'eip155:1/erc20:0x607f4c5bb672230e8672085532f7e901544a7375': 'RLC',
  'eip155:1/erc20:0x67466be17df832165f8c80a5a120ccc652bd7e69': 'WOLF',
  'eip155:1/erc20:0x6b3595068778dd592e39a122f4f5a5cf09c90fe2': 'SUSHI',
  'eip155:1/erc20:0x73a15fed60bf67631dc6cd7bc5b6e8da8190acf5': 'USD0',
  'eip155:1/erc20:0x7fc66500c84a76ad7e9c93437bfc5ac33e2ddae9': 'AAVE',
  'eip155:1/erc20:0x8292bb45bf1ee4d140127049757c2e0ff06317ed': 'RLUSD',
  'eip155:1/erc20:0x8df723295214ea6f21026eeeb4382d475f146f9f': 'EURQ',
  'eip155:1/erc20:0x8e870d67f660d95d5be530380d0ec0bd388289e1': 'USDP',
  'eip155:1/erc20:0x946551dd05c5abd7cc808927480225ce36d8c475': 'ONE',
  'eip155:1/erc20:0x9ff58067bd8d239000010c154c6983a325df138e': 'PROPC',
  'eip155:1/erc20:0xabd4c63d2616a5201454168269031355f4764337': 'ORDER',
  'eip155:1/erc20:0xbb0e17ef65f82ab018d8edd776e8dd940327b28b': 'AXS',
  'eip155:1/erc20:0xbbbbca6a901c926f240b89eacb641d8aec7aeafd': 'LRC',
  'eip155:1/erc20:0xc00e94cb662c3520282e6f5717214004a7f26888': 'COMP',
  'eip155:1/erc20:0xc011a73ee8576fb46f5e1c5751ca3b9fe0af2a6f': 'SNX',
  'eip155:1/erc20:0xc5f0f7b66764f6ec8c8dff7ba683102295e16409': 'FDUSD',
  'eip155:1/erc20:0xc83e27f270cce0a3a3a29521173a83f402c1768b': 'USDQ',
  'eip155:1/erc20:0xc944e90c64b2c07662a292be6244bdf05cda44a7': 'GRT',
  'eip155:1/erc20:0xf4d2888d29d722226fafa5d9b24f9164c092421e': 'LOOKS',
  'eip155:1/erc20:0xf57e7e7c23978c3caec3c3548e3d615c346e79ff': 'IMX',
  'eip155:10/erc20:0x0b2c639c533813f4aa9d7837caf62653d097ff85': 'USDC',
  'eip155:130/erc20:0x078d782b760474a361dda0af3839290b0ef57ad6': 'USDC',
  'eip155:137/erc20:0x3c499c542cef5e3811e1192ce70d8cc03d5c3359': 'USDC',
  'eip155:137/erc20:0xc2132d05d31c914a87c6611c10748aeb04b58e8f': 'USDT',
  'eip155:137/erc20:0xc708d6f2153933daa50b2d0758955be0a93a8fec': 'VERSE',
  'eip155:42161/erc20:0x9623063377ad1b27544c965ccd7342f7ea7e88c7': 'GRT',
  'eip155:42161/erc20:0xfc5a1a6eb076a2c7ad06ed22c90d7e710e35ad0a': 'GMX',
  'eip155:42220/erc20:0x48065fbbe25f71c9282ddf5e1cd6d6a887483d5e': 'USDT',
  'eip155:42220/erc20:0x765de816845861e75a25fca122bb6898b8b1282a': 'CUSD',
  'eip155:43114/erc20:0x9702230a8ea53601f5cd2dc00fdbc13d4df4a8c7': 'USDT',
  'eip155:43114/erc20:0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e': 'USDC',
  'eip155:56/erc20:0x0d8ce2a99bb6e3b7db580ed848240e4a0f9ae153': 'FIL',
  'eip155:56/erc20:0x0e09fabb73bd3ade0a17ecc321fd13a19e81ce82': 'CAKE',
  'eip155:56/erc20:0x1ce0c2827e2ef14d5c4f29a091d735a204794041': 'AVAX',
  'eip155:56/erc20:0x2170ed0880ac9a755fd29b2688956bd959f933f8': 'ETH',
  'eip155:56/erc20:0x2b72867c32cf673f7b02d208b26889fed353b1f8': 'SQR',
  'eip155:56/erc20:0x4b0f1812e5df2a09796481ff14017e6005508003': 'TWT',
  'eip155:56/erc20:0x4d3dc895a9edb234dfa3e303a196c009dc918f84': 'ZBU',
  'eip155:56/erc20:0x52ce071bd9b1c4b00a0b92d298c512478cad67e8': 'COMP',
  'eip155:56/erc20:0x7083609fce4d1d8dc0c979aab8c869ea2c873402': 'DOT',
  'eip155:56/erc20:0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d': 'USDC',
  'eip155:56/erc20:0x947950bcc74888a40ffa2593c5798f11fc9124c4': 'SUSHI',
  'eip155:56/erc20:0xb96d0f29a0ac9af4a32835e90ec6531389765089': 'VPR',
  'eip155:56/erc20:0xce7de646e7208a4ef112cb6ed5038fa6cc6b12e3': 'TRX',
  'eip155:56/erc20:0xf8a0bf9cf54bb92f17374d9e9a321e6a111a51bd': 'LINK',
  'eip155:56/erc20:0xfb6115445bff7b52feb98650c87f44907e58f802': 'AAVE',
  'eip155:60808/erc20:0xe75d0fb2c24a55ca1e3f96781a2bcc7bdba058f0': 'USDC',
  'eip155:8453/erc20:0x50c5725949a6f0c72e6c4a641f24049a917db0cb': 'DAI',
  'eip155:8453/erc20:0x532f27101965dd16442e59d40670faf5ebb142e4': 'BRETT',
  'eip155:8453/erc20:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913': 'USDC',
  'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp/token:6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN':
    'TRUMP',
  'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp/token:7ZqzGzTNg5tjK1CHTBdGFHyKjBtXdfvAobuGgdt4pump':
    'BARSIK',
  'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp/token:FUAfBo2jgks6gB4Z4LfZkqSZgzNucisEHqnNebaRxM1P':
    'MELANIA',
  'sui:35834a8a/coin:0xdba34672e30cb065b1f93e3ab55318768fd6fef66c15942c9f7cb846e2f900e7::usdc::USDC':
    'USDC',
}

const BanxaSellAssetIds: AssetId[] = [
  btcAssetId, // BTC
  usdcAssetId, // USDC
  usdtAssetId, // USDT
  ethAssetId, // ETH
  optimismAssetId, // ETH
  usdcOnArbitrumOneAssetId, // USDC
  usdtOnArbitrumOneAssetId, // USDT
  arbitrumAssetId, // ETH
  avalancheAssetId, // AVAX
  usdtOnBscAssetId, // USDT
  bscAssetId, // BNB
  baseAssetId, // ETH
  solAssetId, // SOL
  usdcOnSolanaAssetId, // USDC
  usdtOnSolanaAssetId, // USDT
  usdtOnTronAssetId, // USDT
  'eip155:10/erc20:0x0b2c639c533813f4aa9d7837caf62653d097ff85', // USDC
  'eip155:137/erc20:0x3c499c542cef5e3811e1192ce70d8cc03d5c3359', // USDC
  'eip155:137/erc20:0xc2132d05d31c914a87c6611c10748aeb04b58e8f', // USDT
  'eip155:42220/erc20:0x48065fbbe25f71c9282ddf5e1cd6d6a887483d5e', // USDT
  'eip155:43114/erc20:0x9702230a8ea53601f5cd2dc00fdbc13d4df4a8c7', // USDT
  'eip155:43114/erc20:0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e', // USDC
  'eip155:56/erc20:0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d', // USDC
  'eip155:8453/erc20:0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', // USDC
]

export const getSupportedBanxaAssets = () =>
  entries(AssetIdToBanxaTickerMap).map(([assetId, ticker]) => ({
    assetId,
    ticker,
  }))

export const getSupportedBanxaSellAssets = (): AssetId[] => BanxaSellAssetIds

export const assetIdToBanxaTicker = (assetId: AssetId): string | undefined =>
  AssetIdToBanxaTickerMap[assetId]

const chainIdToBanxaBlockchainCodeMap: Record<ChainId, string> = {
  [aptosChainId]: 'APT',
  [arbitrumChainId]: 'ARB',
  [avalancheChainId]: 'AVAX-C',
  [baseChainId]: 'BASE',
  [bchChainId]: 'BCH',
  [bobChainId]: 'BOB',
  [bscChainId]: 'BSC',
  [btcChainId]: 'BTC',
  [celoChainId]: 'CELO',
  [cosmosChainId]: 'ATOM',
  [cronosChainId]: 'CRO',
  [dogeChainId]: 'DOGE',
  [ethChainId]: 'ETH',
  [ltcChainId]: 'LTC',
  [nearChainId]: 'NEAR',
  [optimismChainId]: 'OPTIMISM',
  [polygonChainId]: 'MATIC',
  [solanaChainId]: 'SOL',
  [sonicChainId]: 'S',
  [suiChainId]: 'SUI',
  [tonChainId]: 'TON',
  [tronChainId]: 'TRON',
  [unichainChainId]: 'UNICHAIN',
}

export const getBanxaBlockchainFromChainId = (chainId: ChainId): string => {
  const banxaChainId = chainIdToBanxaBlockchainCodeMap[chainId]

  if (!banxaChainId)
    throw new Error(`getBanxaBlockchainFromChainId: ${chainId} is not supported on Banxa`)

  return banxaChainId
}
