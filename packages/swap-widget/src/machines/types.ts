import type { MinimumAmountDetails } from '../hooks/useSwapRates'
import type { Asset, QuoteResponse, TradeRate } from '../types'

export type ErrorSource =
  | 'QUOTE_ERROR'
  | 'QUOTE_EXPIRED'
  | 'APPROVAL_ERROR'
  | 'EXECUTE_ERROR'
  | 'STATUS_FAILED'
  | 'TRACKING_TIMEOUT'

export type SwapMachineContext = {
  sellAsset: Asset
  buyAsset: Asset
  sellAmount: string
  sellAmountBaseUnit: string | undefined
  // Set only in exact-output mode, where it drives quoting and the sell amount comes back derived
  buyAmount: string
  buyAmountBaseUnit: string | undefined
  isSellAmountFiat: boolean
  sellAmountFiat: string
  selectedRate: TradeRate | null
  quote: QuoteResponse | null
  txHash: string | null
  // From the api status response - the widget can't derive the swapper's page itself
  txLink: string | null
  buyTxLink: string | null
  swapperTxLink: string | null
  // Start of the settlement tracking window
  depositObservedAt: number | null
  // Start of the latest resumed tracking window after a tracking timeout
  trackingResumedAt: number | null
  approvalTxHash: string | null
  // Which of the quote's approval txs is in flight - a reset and an approval look alike otherwise
  approvalTxIndex: number
  error: string | null
  errorSource: ErrorSource | null
  retryCount: number
  sessionId: number
  chainType: 'evm' | 'utxo' | 'solana' | 'cosmos' | 'other'
  isDepositFlow: boolean
  slippage: string
  // Named for the api field it fills - on a deposit swap it's the typed refund address
  sendAddress: string | undefined
  receiveAddress: string | undefined
  isSellAssetEvm: boolean
  isSellAssetUtxo: boolean
  isSellAssetSolana: boolean
  isBuyAssetEvm: boolean
  minimumAmountError: MinimumAmountDetails | null
}

export type SwapMachineEvent =
  | { type: 'SET_SELL_ASSET'; asset: Asset }
  | { type: 'SET_BUY_ASSET'; asset: Asset }
  | {
      type: 'SET_SELL_AMOUNT'
      amount: string
      amountBaseUnit: string | undefined
      fiatValue: string
    }
  | { type: 'SET_BUY_AMOUNT'; amount: string; amountBaseUnit: string | undefined }
  | { type: 'SET_SELL_FIAT_MODE'; isFiat: boolean }
  | { type: 'SET_SLIPPAGE'; slippage: string }
  | { type: 'SELECT_RATE'; rate: TradeRate }
  | { type: 'FETCH_QUOTE'; isDepositFlow?: boolean }
  | {
      type: 'DEPOSIT_DETECTED'
      txHash: string
      txLink?: string
      swapperTxLink?: string
      observedAt: number
      sessionId?: number
    }
  | { type: 'DEPOSIT_EXPIRED'; sessionId?: number }
  | { type: 'TRACKING_TIMEOUT'; sessionId?: number }
  | { type: 'TX_LINKS_UPDATED'; txLink?: string; swapperTxLink?: string; sessionId?: number }
  | {
      type: 'RESTORE_DEPOSIT'
      quote: QuoteResponse
      sendAddress: string
      receiveAddress: string
      sellAmountBaseUnit: string | undefined
      buyAmountBaseUnit: string | undefined
      txHash: string | undefined
      depositObservedAt: number | undefined
      trackingResumedAt?: number
      txLink?: string
      swapperTxLink?: string
    }
  | { type: 'QUOTE_SUCCESS'; quote: QuoteResponse; sessionId?: number }
  | {
      type: 'QUOTE_ERROR'
      error: string
      code?: string
      details?: unknown
      sessionId?: number
    }
  | { type: 'APPROVE' }
  | { type: 'APPROVAL_TX_STARTED'; index: number; sessionId?: number }
  | { type: 'APPROVAL_SUCCESS'; txHash: string; sessionId?: number }
  | { type: 'APPROVAL_ERROR'; error: string; sessionId?: number }
  | { type: 'EXECUTE_SUCCESS'; txHash: string; sessionId?: number }
  | { type: 'EXECUTE_ERROR'; error: string; sessionId?: number }
  | { type: 'QUOTE_EXPIRED'; sessionId?: number }
  | {
      type: 'STATUS_CONFIRMED'
      txLink?: string
      buyTxLink?: string
      swapperTxLink?: string
      sessionId?: number
    }
  | {
      type: 'STATUS_FAILED'
      error: string
      txLink?: string
      swapperTxLink?: string
      sessionId?: number
    }
  | { type: 'RETRY' }
  | { type: 'RESET' }
  | { type: 'SET_SEND_ADDRESS'; address: string | undefined }
  | { type: 'SET_RECEIVE_ADDRESS'; address: string | undefined }
  | {
      type: 'UPDATE_CHAIN_INFO'
      chainType: SwapMachineContext['chainType']
      isSellAssetEvm: boolean
      isSellAssetUtxo: boolean
      isSellAssetSolana: boolean
      isBuyAssetEvm: boolean
    }
