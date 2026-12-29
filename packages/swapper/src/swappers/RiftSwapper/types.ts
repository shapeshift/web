import type {
  GetEvmTradeQuoteInput,
  GetEvmTradeRateInput,
  GetUtxoTradeQuoteInput,
  GetUtxoTradeRateInput,
} from '../../types'

export type RiftTradeQuoteInput = GetEvmTradeQuoteInput | GetUtxoTradeQuoteInput
export type RiftTradeRateInput = GetEvmTradeRateInput | GetUtxoTradeRateInput

export type RiftMetadata = {
  name: 'rift'
  orderId: string
  depositAddress: string
}

export type RiftQuoteMode = 'fast' | 'optimal'

export type RiftFeeParams = {
  integrator_fee_bps: number
  integrator_fee_recipient: string
}

export type RiftQuoteRequest = {
  from: string
  to: string
  amount_in: string
  format: 'raw'
  quote_mode: RiftQuoteMode
  venue_blocklist: readonly string[]
} & Partial<RiftFeeParams>

export type RiftVenueStep = {
  type: 'venue'
  venue: string
  from: string
  to: string
  amount_in: string
  amount_out: string
}

export type RiftDeliveryStep = {
  type: 'delivery'
  amount_in: string
  execution_cost: string
  integrator_fee: string
  amount_out: string
}

export type RiftQuoteResponse = {
  id: string
  from: string
  to: string
  amount_in: string
  estimated_amount_out: string
  estimated_execution_cost: string
  route: (RiftVenueStep | RiftDeliveryStep)[]
  expires_at: string
  integrator_fee_bps: number | null
  integrator_fee_recipient: string | null
}

export type RiftCreateOrderRequest = {
  quote_id: string
  to_address: string
  refund_address: string
}

export type RiftOrderStatus =
  | 'awaiting_deposit'
  | 'funded'
  | 'underfunded'
  | 'expired'
  | 'executing'
  | 'delivered'
  | 'refunded'
  | 'frozen'

export type RiftOrderResponse = {
  id: string
  quote_id: string
  from: string
  to: string
  quoted_amount_in: string
  amount_out: string | null
  deposit_address: string
  deposit_tx: string | null
  payout_tx: string | null
  to_address: string
  refund_address: string | null
  integrator_fee_bps: number | null
  integrator_fee_recipient: string | null
  integrator_fee: string | null
  integrator_fee_tx: string | null
  status: RiftOrderStatus
  deposit_deadline: string
  created_at: string
}

export type RiftErrorResponse = {
  error: string
}
