import { CHAIN_NAMESPACE, fromChainId } from '@shapeshiftoss/caip'
import { SwapperName } from '@shapeshiftoss/swapper'
import { KnownChainIds } from '@shapeshiftoss/types'

export const SUPPORTED_CHAIN_IDS: readonly KnownChainIds[] = [
  // EVM
  KnownChainIds.ArbitrumMainnet,
  KnownChainIds.ArcMainnet,
  KnownChainIds.AvalancheMainnet,
  KnownChainIds.BaseMainnet,
  KnownChainIds.BnbSmartChainMainnet,
  KnownChainIds.BobMainnet,
  KnownChainIds.ElysiumMainnet,
  KnownChainIds.EthereumMainnet,
  KnownChainIds.GnosisMainnet,
  KnownChainIds.HyperEvmMainnet,
  KnownChainIds.KatanaMainnet,
  KnownChainIds.MegaEthMainnet,
  KnownChainIds.MonadMainnet,
  KnownChainIds.OptimismMainnet,
  KnownChainIds.PlasmaMainnet,
  KnownChainIds.PolygonMainnet,
  KnownChainIds.RobinhoodMainnet,
  // UTXO
  KnownChainIds.BitcoinCashMainnet,
  KnownChainIds.BitcoinMainnet,
  KnownChainIds.DogecoinMainnet,
  KnownChainIds.LitecoinMainnet,
  KnownChainIds.ZcashMainnet,
  // Cosmos SDK
  KnownChainIds.CosmosMainnet,
  KnownChainIds.MayachainMainnet,
  KnownChainIds.ThorchainMainnet,
  // Solana
  KnownChainIds.SolanaMainnet,
  // Tron
  KnownChainIds.TronMainnet,
  // Sui
  KnownChainIds.SuiMainnet,
  // TON
  KnownChainIds.TonMainnet,
  // NEAR
  KnownChainIds.NearMainnet,
  // Starknet
  KnownChainIds.StarknetMainnet,
]

export const SUPPORTED_CHAIN_IDS_SET: ReadonlySet<string> = new Set(SUPPORTED_CHAIN_IDS)

// Namespaces extractTransactionData can serialize - a chain outside these is buy-side only
const EXECUTABLE_CHAIN_NAMESPACES: ReadonlySet<string> = new Set([
  CHAIN_NAMESPACE.Evm,
  CHAIN_NAMESPACE.Utxo,
  CHAIN_NAMESPACE.CosmosSdk,
  CHAIN_NAMESPACE.Solana,
  CHAIN_NAMESPACE.Tron,
])

const EXECUTABLE_SELL_CHAIN_IDS: readonly KnownChainIds[] = SUPPORTED_CHAIN_IDS.filter(chainId =>
  EXECUTABLE_CHAIN_NAMESPACES.has(fromChainId(chainId).chainNamespace),
)

const EXECUTABLE_SELL_CHAIN_IDS_SET: ReadonlySet<string> = new Set(EXECUTABLE_SELL_CHAIN_IDS)

export const isExecutableSellChainId = (chainId: string): boolean =>
  EXECUTABLE_SELL_CHAIN_IDS_SET.has(chainId)

export const ENABLED_SWAPPER_NAMES: readonly SwapperName[] = [
  SwapperName.Across,
  SwapperName.Bebop,
  SwapperName.BobGateway,
  SwapperName.ButterSwap,
  SwapperName.Chainflip,
  SwapperName.KyberSwap,
  SwapperName.Mayachain,
  SwapperName.NearIntents,
  SwapperName.Portals,
  SwapperName.Relay,
  SwapperName.Thorchain,
  SwapperName.Zrx,
]

// Bebop settles solana RFQ orders off-chain via its own api - broadcasting the tx never settles it
// Across solana sells wait on swap-service running a swapper that can track solana deposits
const EXCLUDED_SWAPPER_NAMESPACES: Partial<Record<SwapperName, ReadonlySet<string>>> = {
  [SwapperName.Across]: new Set([CHAIN_NAMESPACE.Solana]),
  [SwapperName.Bebop]: new Set([CHAIN_NAMESPACE.Solana]),
}

export const isSwapperExecutableOnSellChain = (
  swapperName: SwapperName,
  chainId: string,
): boolean => !EXCLUDED_SWAPPER_NAMESPACES[swapperName]?.has(fromChainId(chainId).chainNamespace)

// Sanity ceiling catching provider deadline bugs (unit inflation, sentinel far-future dates).
// Widest legitimate deadline today is chainflip's 6h - raise this if a swapper ever quotes longer.
export const MAX_QUOTE_DEADLINE_MS = 7 * 24 * 60 * 60 * 1000

// expiresAt for swappers without a deadline of their own - keeps priced amounts honest for clients
export const FALLBACK_QUOTE_EXPIRES_IN_MS = 60_000
