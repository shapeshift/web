import type { AssetId, ChainId } from '@shapeshiftoss/caip'
import { fromAssetId } from '@shapeshiftoss/caip'
import type { Asset } from '@shapeshiftoss/types'
import { KnownChainIds } from '@shapeshiftoss/types'
import { TxStatus } from '@shapeshiftoss/unchained-client'
import { bn } from '@shapeshiftoss/utils'
import type { Result } from '@sniptt/monads'
import { Err, Ok } from '@sniptt/monads'
import axios from 'axios'

import type { SwapErrorRight, TradeStatus } from '../../../types'
import { TradeQuoteError } from '../../../types'
import {
  createDefaultStatusResponse,
  createTradeAmountTooSmallErr,
  makeSwapErrorRight,
} from '../../../utils'
import { getTreasuryAddressFromChainId, isNativeEvmAsset } from '../../../utils/helpers'
import type {
  RiftDeliveryStep,
  RiftErrorResponse,
  RiftFeeParams,
  RiftOrderResponse,
  RiftQuoteResponse,
} from '../types'
import type { RiftSupportedChainId } from './constants'
import { RIFT_CHAINS, RIFT_MAX_FEE_BPS, RiftStatusMessage } from './constants'

type RiftChainIds = { sellChainId: RiftSupportedChainId; buyChainId: RiftSupportedChainId }

const isRiftSupportedChainId = (chainId: ChainId): chainId is RiftSupportedChainId =>
  chainId in RIFT_CHAINS

export const assertValidTrade = ({
  sellAsset,
  buyAsset,
}: {
  sellAsset: Asset
  buyAsset: Asset
}): Result<RiftChainIds, SwapErrorRight> => {
  const { chainId: sellChainId } = sellAsset
  const { chainId: buyChainId } = buyAsset

  if (!isRiftSupportedChainId(sellChainId) || !isRiftSupportedChainId(buyChainId)) {
    return Err(
      makeSwapErrorRight({
        message: 'Rift does not support this chain',
        code: TradeQuoteError.UnsupportedChain,
      }),
    )
  }

  if (sellChainId === buyChainId) {
    return Err(
      makeSwapErrorRight({
        message: 'Rift does not support same-chain trades',
        code: TradeQuoteError.UnsupportedTradePair,
      }),
    )
  }

  // The fee is paid in the payout tx, and a Safe treasury rejecting a native transfer fails the user's delivery
  if (isNativeEvmAsset(buyAsset.assetId)) {
    return Err(
      makeSwapErrorRight({
        message: 'Rift does not support native EVM buy assets',
        code: TradeQuoteError.UnsupportedTradePair,
      }),
    )
  }

  return Ok<RiftChainIds, SwapErrorRight>({ sellChainId, buyChainId })
}

export const toRiftAsset = (chainId: RiftSupportedChainId, assetId: AssetId): string => {
  if (chainId === KnownChainIds.BitcoinMainnet) return `${RIFT_CHAINS[chainId]}.btc`
  if (isNativeEvmAsset(assetId)) return `${RIFT_CHAINS[chainId]}.eth`

  return `${RIFT_CHAINS[chainId]}.${fromAssetId(assetId).assetReference}`
}

// Rift takes 1 to 1000 bps and rejects 0, so a fee-free swap omits both fields
export const getRiftFeeParams = ({
  affiliateBps,
  buyChainId,
}: {
  affiliateBps: string
  buyChainId: RiftSupportedChainId
}): Result<RiftFeeParams | undefined, SwapErrorRight> => {
  const bps = parseInt(affiliateBps)

  if (bps <= 0) return Ok(undefined)

  if (bps > RIFT_MAX_FEE_BPS) {
    return Err(
      makeSwapErrorRight({
        message: `Rift supports at most a ${RIFT_MAX_FEE_BPS} bps affiliate fee, got ${affiliateBps}`,
        code: TradeQuoteError.UnsupportedTradePair,
      }),
    )
  }

  return Ok({
    integrator_fee_bps: bps,
    integrator_fee_recipient: getTreasuryAddressFromChainId(buyChainId),
  })
}

export const getRiftDelivery = ({
  quote,
  feeParams,
}: {
  quote: RiftQuoteResponse
  feeParams: RiftFeeParams | undefined
}): Result<RiftDeliveryStep, SwapErrorRight> => {
  const delivery = quote.route[quote.route.length - 1]

  if (delivery?.type !== 'delivery') {
    return Err(
      makeSwapErrorRight({
        message: 'Rift quote has no delivery step',
        code: TradeQuoteError.InvalidResponse,
      }),
    )
  }

  // Rift silently drops the fee when it is below the recipient's dust floor
  if (feeParams && bn(delivery.integrator_fee).isZero()) return Err(createTradeAmountTooSmallErr())

  return Ok(delivery)
}

export const getRiftRequestError = (error: SwapErrorRight): SwapErrorRight => {
  const { cause } = error

  if (!axios.isAxiosError<RiftErrorResponse>(cause)) return error

  const status = cause.response?.status

  const code = (() => {
    switch (status) {
      case 429:
        return TradeQuoteError.RateLimitExceeded
      case 422:
        return TradeQuoteError.NoRouteFound
      default:
        return TradeQuoteError.QueryFailed
    }
  })()

  return makeSwapErrorRight({
    message: `Rift request failed: ${cause.response?.data?.error ?? status}`,
    code,
    cause,
  })
}

export const getRiftTradeStatus = (order: RiftOrderResponse): TradeStatus => {
  const sellTxHash = order.deposit_tx ?? undefined
  const swapperTxId = order.id

  const pending = (message: RiftStatusMessage): TradeStatus => ({
    status: TxStatus.Pending,
    buyTxHash: undefined,
    sellTxHash,
    swapperTxId,
    message,
  })

  const failed = (message: RiftStatusMessage): TradeStatus => ({
    status: TxStatus.Failed,
    buyTxHash: undefined,
    sellTxHash,
    swapperTxId,
    message,
  })

  switch (order.status) {
    case 'awaiting_deposit':
      return pending(RiftStatusMessage.AwaitingDeposit)
    case 'funded':
      return pending(RiftStatusMessage.Funded)
    case 'executing':
      return pending(RiftStatusMessage.Executing)
    case 'underfunded':
      return pending(RiftStatusMessage.Underfunded)
    case 'delivered':
      return {
        status: TxStatus.Confirmed,
        buyTxHash: order.payout_tx ?? undefined,
        sellTxHash,
        swapperTxId,
        message: undefined,
        actualBuyAmountCryptoBaseUnit: order.amount_out ?? undefined,
      }
    // payout_tx and amount_out describe the refund in the sell asset
    case 'refunded':
      return failed(RiftStatusMessage.Refunded)
    case 'expired':
      return failed(RiftStatusMessage.Expired)
    case 'frozen':
      return failed(RiftStatusMessage.Frozen)
    default:
      return createDefaultStatusResponse(undefined)
  }
}
