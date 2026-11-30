import type {
  GetEvmTradeQuoteInput,
  GetEvmTradeRateInput,
  GetSolanaTradeQuoteInput,
  GetSolanaTradeRateInput,
  GetTronTradeQuoteInput,
  GetTronTradeRateInput,
  GetUtxoTradeQuoteInput,
  GetUtxoTradeRateInput,
  WithExactBuyAmount,
} from '../../../types'

export type RelayTradeQuoteInput =
  | GetEvmTradeQuoteInput
  | GetUtxoTradeQuoteInput
  | GetSolanaTradeQuoteInput
  | GetTronTradeQuoteInput

export type RelayTradeRateInput =
  | GetEvmTradeRateInput
  | GetUtxoTradeRateInput
  | GetSolanaTradeRateInput
  | GetTronTradeRateInput

export type RelayExactOutputTradeQuoteInput = WithExactBuyAmount<RelayTradeQuoteInput>
export type RelayExactOutputTradeRateInput = WithExactBuyAmount<RelayTradeRateInput>

export type RelayMetadata = {
  name: 'relay'
  relayId: string
  // btc deposit address, the stable id of the order when relay moves the fill to a new request
  depositAddress?: string
  // EVM calldata, preserved solely for relay's /transactions/single indexer `tx` param.
  data?: string
}

export type RelayRequestTransaction = {
  txHash?: string
  chainId?: number
}

export type RelayRequestData = {
  failReason?: string | null
  refundFailReason?: string | null
  inTxs?: RelayRequestTransaction[]
  outTxs?: RelayRequestTransaction[]
}

// A single entry of the /requests/v3 listing, keyed by origin tx hash
export type RelayRequest = {
  id?: string
  status?: RelayStatus['status']
  supersededByRequestId?: string | null
  depositAddress?: { depositTxHash?: string | null } | null
  data?: RelayRequestData
}

export type RelayStatus = {
  status:
    | 'success'
    | 'failure'
    | 'pending'
    | 'submitted'
    | 'depositing'
    | 'refund'
    | 'delayed'
    | 'waiting'
  details?: string
  inTxHashes: string[]
  txHashes: string[]
  updatedAt: number
  originChainId: number
  destinationChainId: number
}

export type AppFee = {
  recipient: string
  fee: string
}

export type Transaction = {
  from: string
  to: string
  value: string
  data: string
}

export type RelayFetchQuoteParams<T extends 'quote' | 'rate'> = {
  user: T extends 'quote' ? string : undefined
  originChainId: number
  destinationChainId: number
  originCurrency: string
  destinationCurrency: string
  tradeType: 'EXACT_INPUT' | 'EXACT_OUTPUT' | 'EXPECTED_OUTPUT'
  recipient?: string
  amount?: string
  referrer?: string
  refundOnOrigin?: boolean
  // Not mandatory on relay side but we keep it mandatory here to avoid
  // losing user funds for UTXOs as we rely on their address to get the quote
  // it would mean there would be a risk of refunding to their own address
  // instead of our user address
  refundTo: string
  slippageTolerance?: string
  appFees?: AppFee[]
  useDepositAddress?: boolean
}

export type RelayToken = {
  chainId: number
  address: string
  symbol: string
  name: string
  decimals: number
}

export type RelayCurrencyData = {
  currency: RelayToken
  amount: string
  amountFormatted: string
  amountUsd: string
  minimumAmount: string
}

export type RelayFees = {
  gas: RelayCurrencyData
  relayer: RelayCurrencyData
  app: RelayCurrencyData
}

export type QuoteDetails = {
  currencyIn: RelayCurrencyData
  currencyOut: RelayCurrencyData
  rate: string
  slippageTolerance: {
    origin: {
      percent: string
    }
    destination: {
      percent: string
    }
  }
  timeEstimate: number
}

export type RelayQuoteEvmItemData = {
  to?: string
  data?: string
  value?: string
  gas?: string
}

export type RelayQuoteUtxoItemData = {
  psbt?: string
  depositAddress?: string
  to?: string
  opReturnData?: string
}

export type RelayQuoteSolanaItemData = {
  instructions: RelaySolanaInstruction[]
  addressLookupTableAddresses: string[]
}

export type RelayQuoteTronItemData = {
  type?: string
  parameter?: {
    owner_address?: string
    contract_address?: string
    data?: string
    call_value?: number
  }
}

export type RelayQuoteItem = {
  data?:
    | RelayQuoteEvmItemData
    | RelayQuoteUtxoItemData
    | RelayQuoteSolanaItemData
    | RelayQuoteTronItemData
}

export type RelayQuoteStep = {
  id: string
  requestId: string
  depositAddress?: string
  items?: RelayQuoteItem[]
}

export type RelayOrderData = {
  output?: {
    deadline?: number
  }
}

export type RelayProtocolV2 = {
  orderId: string | undefined
  orderData?: RelayOrderData
  paymentDetails?: {
    chainId: string
    depository: string
    currency: string
    amount: string
  }
}

export type RelayProtocol = {
  v2?: RelayProtocolV2
}

export type RelayQuote = {
  fees: RelayFees
  details: QuoteDetails
  steps: RelayQuoteStep[]
  protocol?: RelayProtocol
}

export const isRelayQuoteUtxoItemData = (
  item:
    | RelayQuoteUtxoItemData
    | RelayQuoteEvmItemData
    | RelayQuoteSolanaItemData
    | RelayQuoteTronItemData,
): item is RelayQuoteUtxoItemData => {
  return 'psbt' in item || 'depositAddress' in item
}

export const isRelayQuoteEvmItemData = (
  item:
    | RelayQuoteUtxoItemData
    | RelayQuoteEvmItemData
    | RelayQuoteSolanaItemData
    | RelayQuoteTronItemData,
): item is RelayQuoteEvmItemData => {
  return 'to' in item && 'data' in item && 'value' in item
}

export const isRelayQuoteSolanaItemData = (
  item:
    | RelayQuoteUtxoItemData
    | RelayQuoteEvmItemData
    | RelayQuoteSolanaItemData
    | RelayQuoteTronItemData,
): item is RelayQuoteSolanaItemData => {
  return 'instructions' in item
}

export const isRelayQuoteTronItemData = (
  item:
    | RelayQuoteUtxoItemData
    | RelayQuoteEvmItemData
    | RelayQuoteSolanaItemData
    | RelayQuoteTronItemData,
): item is RelayQuoteTronItemData => {
  return 'type' in item && 'parameter' in item
}

export type RelaySolanaInstruction = {
  keys: {
    pubkey: string
    isSigner: boolean
    isWritable: boolean
  }[]
  data: string
  programId: string
}

export enum RelayErrorCode {
  AmountTooLow = 'AMOUNT_TOO_LOW',
  ChainDisabled = 'CHAIN_DISABLED',
  Erc20RouterAddressNotFound = 'ERC20_ROUTER_ADDRESS_NOT_FOUND',
  ExtraTransactionsNotSupported = 'EXTRA_TXS_NOT_SUPPORTED',
  InsufficientFunds = 'INSUFFICIENT_FUNDS',
  InsufficientLiquidity = 'INSUFFICIENT_LIQUIDITY',
  InvalidAddress = 'INVALID_ADDRESS',
  InvalidExtraTransactions = 'INVALID_EXTRA_TXS',
  NoQuotes = 'NO_QUOTES',
  NoSwapRoutesFound = 'NO_SWAP_ROUTES_FOUND',
  PermitFailed = 'PERMIT_FAILED',
  SwapImpactTooHigh = 'SWAP_IMPACT_TOO_HIGH',
  SwapQuoteFailed = 'SWAP_QUOTE_FAILED',
  Unauthorized = 'UNAUTHORIZED',
  UnknownError = 'UNKNOWN_ERROR',
  UnsupportedChain = 'UNSUPPORTED_CHAIN',
  UnsupportedCurrency = 'UNSUPPORTED_CURRENCY',
  UnsupportedExecutionType = 'UNSUPPORTED_EXECUTION_TYPE',
  UnsupportedRoute = 'UNSUPPORTED_ROUTE',
  UserRecipientMismatch = 'USER_RECIPIENT_MISMATCH',
}

export type RelayError = {
  errorCode: RelayErrorCode
  message: string
}

export const isRelayError = (error: unknown): error is RelayError => {
  return typeof error === 'object' && error !== null && 'errorCode' in error && 'message' in error
}
