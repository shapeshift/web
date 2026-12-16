import type {
  GetEvmTradeQuoteInput,
  GetEvmTradeRateInput,
  GetSolanaTradeQuoteInput,
  GetSolanaTradeRateInput,
  GetTronTradeQuoteInput,
  GetTronTradeRateInput,
} from '../../../types'

export type AcrossTradeQuoteInput =
  | GetEvmTradeQuoteInput
  | GetSolanaTradeQuoteInput
  | GetTronTradeQuoteInput
export type AcrossTradeRateInput =
  | GetEvmTradeRateInput
  | GetSolanaTradeRateInput
  | GetTronTradeRateInput

export type AcrossMetadata = {
  name: 'across'
  orderId: string
}

type AcrossTokenRef = {
  chainId: number
  address: string
}

export type AcrossQuoteRequest = {
  origin: { token: AcrossTokenRef; amount: string; depositor: string }
  destination: { token: AcrossTokenRef; recipient: string }
  amountType: 'exact_input'
  authorizationPolicy: { allowedTypes: ['approval'] }
  appFeeBps?: number
}

type AcrossToken = AcrossTokenRef & {
  kind: 'token' | 'native'
  symbol: string
  decimals: number
}

type AcrossFeeAmount = {
  amount?: string
  amountUsd?: string
  token: AcrossToken
}

export type AcrossApprovalAction = {
  kind: 'approve_token'
  id: 'approval' | 'approval-reset'
  chainId: number
  tokenAddress: string
  spender: string
  amount: string
}

export type AcrossEvmTransactionAction = {
  kind: 'send_transaction'
  id: 'prefunded-store' | 'swap-execute'
  ecosystem?: 'evm'
  chainId: number
  to: string
  data: string
  value: string
}

export type AcrossTronTransactionAction = Omit<AcrossEvmTransactionAction, 'ecosystem'> & {
  ecosystem: 'tron'
}

export type AcrossSolanaInstruction = {
  programId: string
  accounts: {
    address: string
    role: 'readonly' | 'writable' | 'readonly_signer' | 'writable_signer'
  }[]
  data: string
}

export type AcrossSolanaTransactionAction = {
  kind: 'send_transaction'
  id: 'svm-prefunded-store'
  ecosystem: 'solana'
  chainId: number
  feePayer: string
  instructions: AcrossSolanaInstruction[]
}

export type AcrossTransactionAction =
  | AcrossEvmTransactionAction
  | AcrossTronTransactionAction
  | AcrossSolanaTransactionAction

type AcrossOtherAction = {
  kind: 'sign_typed_data' | 'sign_transaction' | 'submit_execution'
  id: string
}

export type AcrossNextAction = AcrossApprovalAction | AcrossTransactionAction | AcrossOtherAction

export type AcrossGasEstimate = {
  leg: 'origin' | 'destination'
  effect: 'included_in_transfer_fee' | 'paid_by_wallet'
  actionId?: string
  amount: string
  gasUnits?: string
}

export type AcrossQuote = {
  orderId: string
  expiresAt: string
  originValidUntil: string
  expectedFillTimeMs: number
  origin: { token: AcrossToken; amount: string }
  destination: { token: AcrossToken; amount: string; minAmount: string; grossAmount?: string }
  fee: {
    totalFee: AcrossFeeAmount
    transferFee: AcrossFeeAmount
    appFee: AcrossFeeAmount
    maxTotalFee: AcrossFeeAmount
    maxTransferFee: AcrossFeeAmount
  }
  gasEstimates?: AcrossGasEstimate[]
  nextActions: AcrossNextAction[]
}

export type AcrossTransferState = 'pending' | 'completed' | 'refunded' | 'failed'

export type AcrossTransfer = {
  orderId: string
  status: {
    state: AcrossTransferState
    reason: string
    description: string
    isTerminal: boolean
  }
  transactions: {
    type: 'deposit' | 'fill' | 'refund' | 'intermediate'
    transaction: { txnRef?: string | null; explorerUrl?: string | null }
  }[]
}

export type AcrossApiError = {
  code: string
  message: string
  param?: string
  details?: { amountLimits?: { side: 'min' | 'max' } }
}
