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
  status?: RelayStatus['status']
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
  includeProtocolData?: boolean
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
  amountUsd: string | null
  minimumAmount: string
}

export type RelayFeeComponent = {
  usd: string | null
  amount: string | null
  amountFormatted: string | null
}

export type RelayFees = {
  execution: RelayFeeComponent
  swap: RelayFeeComponent
  platform: RelayFeeComponent
  app: RelayFeeComponent
  sponsored: RelayFeeComponent
  currency: RelayToken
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

export type RelayEvmStepData = {
  to?: string
  data?: string
  value?: string
  gas?: string
}

export type RelayUtxoStepData = {
  psbt?: string
  to?: string
  opReturnData?: string
}

export type RelaySolanaStepData = {
  instructions: RelaySolanaInstruction[]
  addressLookupTableAddresses: string[]
}

export type RelayTronStepData = {
  type?: string
  parameter?: {
    owner_address?: string
    contract_address?: string
    data?: string
    call_value?: number
  }
}

export type RelayStepData =
  | RelayEvmStepData
  | RelayUtxoStepData
  | RelaySolanaStepData
  | RelayTronStepData

export type RelayQuoteStep = {
  id: string
  data?: RelayStepData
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
  requestId: string
  fees: RelayFees
  originGas?: RelayCurrencyData
  details: QuoteDetails
  steps: RelayQuoteStep[]
  protocol?: RelayProtocol
}

export const isRelayUtxoStepData = (data: RelayStepData): data is RelayUtxoStepData => {
  return 'psbt' in data
}

export const isRelayEvmStepData = (data: RelayStepData): data is RelayEvmStepData => {
  return 'to' in data && 'data' in data && 'value' in data
}

export const isRelaySolanaStepData = (data: RelayStepData): data is RelaySolanaStepData => {
  return 'instructions' in data
}

export const isRelayTronStepData = (data: RelayStepData): data is RelayTronStepData => {
  return 'type' in data && 'parameter' in data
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
