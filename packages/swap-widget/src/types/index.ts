import type { AssetId, ChainId } from '@shapeshiftoss/caip'
import {
  arbitrumChainId,
  arcChainId,
  avalancheChainId,
  baseChainId,
  bchChainId,
  bscChainId,
  btcChainId,
  CHAIN_NAMESPACE,
  cosmosChainId,
  dogeChainId,
  elysiumChainId,
  ethChainId,
  fromChainId,
  gnosisChainId,
  hyperEvmChainId,
  katanaChainId,
  ltcChainId,
  mantleChainId,
  mayachainChainId,
  megaethChainId,
  monadChainId,
  nearChainId,
  optimismChainId,
  plasmaChainId,
  polygonChainId,
  robinhoodChainId,
  solanaChainId,
  starknetChainId,
  suiChainId,
  thorchainChainId,
  tonChainId,
  tronChainId,
  zecChainId,
} from '@shapeshiftoss/caip'
import type { TransactionData } from '@shapeshiftoss/types'
import { BigAmount } from '@shapeshiftoss/utils'

import type { SwapWidgetChainType } from '../chainTypes/types'

export type { AssetId, ChainId }

export { erc20Abi as ERC20_ABI } from 'viem'

export enum SwapperName {
  NearIntents = 'NEAR Intents',
  Relay = 'Relay',
  Thorchain = 'THORChain',
  Mayachain = 'MAYAChain',
  Chainflip = 'Chainflip',
  KyberSwap = 'KyberSwap',
  //ArbitrumBridge = 'Arbitrum Bridge',
  //Avnu = 'AVNU',
  //Bebop = 'Bebop',
  //ButterSwap = 'ButterSwap',
  //Cetus = 'Cetus',
  //CowSwap = 'CoW Swap',
  //Portals = 'Portals',
  //Sunio = 'Sun.io',
  //Zrx = '0x',
}

export type Chain = {
  chainId: ChainId
  name: string
  icon: string
  color: string
  nativeAssetId: AssetId
}

export type Asset = {
  assetId: AssetId
  chainId: ChainId
  symbol: string
  name: string
  precision: number
  icon?: string
  icons?: string[]
  color?: string
  networkName?: string
  networkIcon?: string
  explorer?: string
  explorerTxLink?: string
  explorerAddressLink?: string
  relatedAssetKey?: AssetId | null
}

export type TradeQuoteStep = {
  sellAsset: Asset
  buyAsset: Asset
  sellAmountCryptoBaseUnit: string
  buyAmountCryptoBaseUnit: string
  rate: string
  source: SwapperName
  feeData: {
    networkFeeCryptoBaseUnit: string
    protocolFees?: Record<AssetId, { amountCryptoBaseUnit: string }>
  }
  allowanceContract?: string
  estimatedExecutionTimeMs?: number
}

export type TradeQuote = {
  id: string
  rate: string
  swapperName: SwapperName
  steps: TradeQuoteStep[]
  receiveAddress: string
  partnerBps?: string
  shapeshiftBps: string
  affiliateBps: string
  slippageTolerancePercentageDecimal?: string
  isStreaming?: boolean
}

export type TradeRate = {
  swapperName: SwapperName
  rate: string
  buyAmountCryptoBaseUnit: string
  sellAmountCryptoBaseUnit: string
  steps: number
  estimatedExecutionTimeMs?: number
  partnerBps?: string
  shapeshiftBps: string
  affiliateBps: string
  networkFeeCryptoBaseUnit?: string
  supportsExternalPayment?: boolean
  error?: {
    code: string
    message: string
  }
}

export type ThemeMode = 'light' | 'dark'

export type ThemeConfig = {
  mode: ThemeMode
  accentColor?: string
  backgroundColor?: string
  cardColor?: string
  textColor?: string
  borderRadius?: string
  fontFamily?: string
  borderColor?: string
  secondaryTextColor?: string
  mutedTextColor?: string
  inputColor?: string
  hoverColor?: string
  buttonVariant?: 'filled' | 'outline'
}

export type SwapWidgetFilters = {
  allowedChainIds?: ChainId[]
  disabledChainIds?: ChainId[]
  allowedAssetIds?: AssetId[]
  disabledAssetIds?: AssetId[]
}

export type ReceiveAddressProps =
  | { defaultReceiveAddress: string; isReceiveAddressLocked?: boolean }
  | { defaultReceiveAddress?: never; isReceiveAddressLocked?: false }

export type BuyAmountProps =
  | { defaultBuyAmountCryptoBaseUnit: string; isBuyAmountLocked?: boolean }
  | { defaultBuyAmountCryptoBaseUnit?: never; isBuyAmountLocked?: false }

export type SwapWidgetProps = ReceiveAddressProps &
  BuyAmountProps & {
    partnerCode?: string
    apiBaseUrl?: string
    allowShapeshiftRedirect?: boolean
    defaultSellAsset?: Asset | AssetId
    defaultBuyAsset?: Asset | AssetId
    sellFilters?: SwapWidgetFilters
    buyFilters?: SwapWidgetFilters
    allowedSwapperNames?: SwapperName[]
    onSwapSuccess?: (txHash: string) => void
    onSwapError?: (error: Error) => void
    theme?: ThemeMode | ThemeConfig
    defaultSlippage?: string
    showPoweredBy?: boolean
    showConnectButton?: boolean
    walletConnectProjectId?: string
    ratesRefetchInterval?: number
    isBuyAssetLocked?: boolean
    chainTypes?: readonly SwapWidgetChainType[]
  }

export type RatesResponse = {
  rates: TradeRate[]
}

export type {
  CosmosSdkMsgDepositTransactionData,
  CosmosSdkMsgSendTransactionData,
  EvmTransactionData,
  SolanaSerializedTxTransactionData,
  SolanaTransactionData,
  TransactionData,
  UtxoTransactionData,
} from '@shapeshiftoss/types'

export type ApiQuoteStep = {
  sellAsset: Asset
  buyAsset: Asset
  sellAmountCryptoBaseUnit: string
  buyAmountAfterFeesCryptoBaseUnit: string
  allowanceContract: string
  estimatedExecutionTimeMs: number | undefined
  source: string
  transactionData?: TransactionData
}

export type ApprovalInfo = {
  isRequired: boolean
  spender: string
  approvalTxs: {
    to: string
    data: string
    value: string
  }[]
}

export type QuoteResponse = {
  quoteId: string
  swapperName: SwapperName
  rate: string
  sellAsset: Asset
  buyAsset: Asset
  sellAmountCryptoBaseUnit: string
  buyAmountBeforeFeesCryptoBaseUnit: string
  buyAmountAfterFeesCryptoBaseUnit: string
  partnerBps?: string
  shapeshiftBps: string
  affiliateBps: string
  slippageTolerancePercentageDecimal: string | undefined
  networkFeeCryptoBaseUnit: string | undefined
  steps: ApiQuoteStep[]
  approval: ApprovalInfo
  expiresAt: number
  depositAddress?: string // Present only when the swap supports external payments
}

export type AssetsResponse = {
  byId: Record<AssetId, Asset>
  ids: AssetId[]
}

export const EVM_CHAIN_IDS = {
  ethereum: ethChainId,
  arbitrum: arbitrumChainId,
  optimism: optimismChainId,
  polygon: polygonChainId,
  base: baseChainId,
  avalanche: avalancheChainId,
  bsc: bscChainId,
  gnosis: gnosisChainId,
  monad: monadChainId,
  megaEth: megaethChainId,
  hyperEvm: hyperEvmChainId,
  plasma: plasmaChainId,
  katana: katanaChainId,
  elysium: elysiumChainId,
  robinhood: robinhoodChainId,
  arc: arcChainId,
  mantle: mantleChainId,
} as const

export const UTXO_CHAIN_IDS = {
  bitcoin: btcChainId,
  bitcoinCash: bchChainId,
  dogecoin: dogeChainId,
  litecoin: ltcChainId,
} as const

export const COSMOS_CHAIN_IDS = {
  cosmos: cosmosChainId,
  thorchain: thorchainChainId,
  mayachain: mayachainChainId,
} as const

export const OTHER_CHAIN_IDS = {
  solana: solanaChainId,
} as const

export const REDIRECT_ONLY_CHAIN_IDS = {
  zcash: zecChainId,
  tron: tronChainId,
  sui: suiChainId,
  ton: tonChainId,
  near: nearChainId,
  starknet: starknetChainId,
} as const

export const isEvmChainId = (chainId: string): boolean => {
  const { chainNamespace } = fromChainId(chainId as ChainId)
  return chainNamespace === CHAIN_NAMESPACE.Evm
}

export const getEvmNetworkId = (chainId: string): number => {
  const { chainReference } = fromChainId(chainId as ChainId)
  return parseInt(chainReference, 10)
}

export const getChainType = (chainId: string): 'evm' | 'utxo' | 'cosmos' | 'solana' | 'other' => {
  const { chainNamespace } = fromChainId(chainId as ChainId)
  switch (chainNamespace) {
    case CHAIN_NAMESPACE.Evm:
      return 'evm'
    case CHAIN_NAMESPACE.Utxo:
      return 'utxo'
    case CHAIN_NAMESPACE.CosmosSdk:
      return 'cosmos'
    case CHAIN_NAMESPACE.Solana:
      return 'solana'
    default:
      return 'other'
  }
}

const EXECUTABLE_EVM_CHAIN_ID_SET: ReadonlySet<string> = new Set(Object.values(EVM_CHAIN_IDS))

export const isWidgetExecutableEvmChainId = (chainId: string): boolean =>
  EXECUTABLE_EVM_CHAIN_ID_SET.has(chainId)

// AppKit's bip122 adapter only serves bitcoin, so the other utxo chains pay through a deposit address
export const isWidgetExecutableUtxoChainId = (chainId: string): boolean => chainId === btcChainId

export const isWidgetExecutableSolanaChainId = (chainId: string): boolean =>
  chainId === OTHER_CHAIN_IDS.solana

export const isWidgetExecutableChainId = (chainId: string): boolean =>
  isWidgetExecutableEvmChainId(chainId) ||
  isWidgetExecutableUtxoChainId(chainId) ||
  isWidgetExecutableSolanaChainId(chainId)

// Sell chains a deposit address can pay for when the widget can't sign on them
const EXTERNAL_PAYMENT_SELL_CHAIN_ID_SET: ReadonlySet<string> = new Set([
  btcChainId,
  OTHER_CHAIN_IDS.solana,
  bchChainId,
  dogeChainId,
  ltcChainId,
  zecChainId,
])

export const isExternalPaymentSellChainId = (chainId: string): boolean =>
  EXTERNAL_PAYMENT_SELL_CHAIN_ID_SET.has(chainId)

export const isWidgetSwappableChainId = (chainId: string): boolean =>
  isWidgetExecutableChainId(chainId) || isExternalPaymentSellChainId(chainId)

const SUPPORTED_CHAIN_ID_SET: ReadonlySet<string> = new Set([
  ...Object.values(EVM_CHAIN_IDS),
  ...Object.values(UTXO_CHAIN_IDS),
  ...Object.values(COSMOS_CHAIN_IDS),
  ...Object.values(OTHER_CHAIN_IDS),
  ...Object.values(REDIRECT_ONLY_CHAIN_IDS),
])

export const isWidgetSupportedChainId = (chainId: string): boolean =>
  SUPPORTED_CHAIN_ID_SET.has(chainId)

export const formatAmount = (amount: string, decimals: number, maxDecimals?: number): string => {
  const effectiveMaxDecimals = maxDecimals ?? Math.min(decimals, 8)
  const result = BigAmount.fromBaseUnit({ value: amount, precision: decimals }).toFixed(
    effectiveMaxDecimals,
  )
  const num = Number(result)
  if (num === 0) return '0'

  const threshold = Math.pow(10, -effectiveMaxDecimals)
  if (num > 0 && num < threshold) {
    return `< ${threshold.toFixed(effectiveMaxDecimals)}`
  }

  return num.toLocaleString(undefined, {
    maximumFractionDigits: effectiveMaxDecimals,
    minimumFractionDigits: 0,
  })
}

// Ungrouped and unrounded, unlike formatAmount - an input's value is parsed back into base units
export const formatAmountForInput = (amount: string, decimals: number): string =>
  BigAmount.fromBaseUnit({ value: amount, precision: decimals }).toPrecision()

export const parseAmount = (amount: string, decimals: number): string => {
  return BigAmount.fromPrecision({ value: amount, precision: decimals }).toBaseUnit()
}

export const truncateAddress = (address: string, chars = 4): string => {
  if (address.length <= chars * 2 + 2) return address
  return `${address.slice(0, chars + 2)}...${address.slice(-chars)}`
}

export type WalletProviderNamespace = 'eip155' | 'bip122' | 'solana'

export type MultiChainAddress = {
  namespace: WalletProviderNamespace
  address: string
  chainId?: ChainId
}

export type MultiChainWalletState = {
  isConnected: boolean
  addresses: MultiChainAddress[]
  activeNamespace?: WalletProviderNamespace
}
