import type { Result } from '@sniptt/monads'
import { Err, Ok } from '@sniptt/monads'
import { v4 as uuid } from 'uuid'

import type {
  QuoteFeeData,
  SwapErrorRight,
  SwapperDeps,
  TradeCommon,
  TradeStepCommon,
} from '../../../types'
import { SwapperName } from '../../../types'
import { getInputOutputRate } from '../../../utils'
import type { RiftQuoteMode, RiftTradeQuoteInput, RiftTradeRateInput } from '../types'
import { RIFT_VENUE_BLOCKLIST } from './constants'
import { fetchRiftQuote } from './fetchFromRift'
import type { GetRiftStepDataArgs } from './getRiftStepData'
import { assertValidTrade, getRiftDelivery, getRiftFeeParams, toRiftAsset } from './helpers'

type RiftTradeContext = {
  tradeCommon: TradeCommon
  stepCommon: Omit<TradeStepCommon, 'feeData'>
  protocolFees: QuoteFeeData['protocolFees']
  stepDataArgs: Omit<GetRiftStepDataArgs, 'type' | 'input' | 'depositAddress' | 'from'>
  quoteId: string
  expiresAt: string
}

export const getRiftTradeContext = async ({
  input,
  deps,
  quoteMode,
}: {
  input: RiftTradeQuoteInput | RiftTradeRateInput
  deps: SwapperDeps
  quoteMode: RiftQuoteMode
}): Promise<Result<RiftTradeContext, SwapErrorRight>> => {
  const { sellAsset, buyAsset, sellAmountIncludingProtocolFeesCryptoBaseUnit, affiliateBps } = input

  const maybeChainIds = assertValidTrade({ sellAsset, buyAsset })
  if (maybeChainIds.isErr()) return Err(maybeChainIds.unwrapErr())
  const { sellChainId, buyChainId } = maybeChainIds.unwrap()

  const maybeFeeParams = getRiftFeeParams({ affiliateBps, buyChainId })
  if (maybeFeeParams.isErr()) return Err(maybeFeeParams.unwrapErr())
  const feeParams = maybeFeeParams.unwrap()

  const maybeQuote = await fetchRiftQuote(deps.config.VITE_RIFT_BASE_URL, {
    from: toRiftAsset(sellChainId, sellAsset.assetId),
    to: toRiftAsset(buyChainId, buyAsset.assetId),
    amount_in: sellAmountIncludingProtocolFeesCryptoBaseUnit,
    format: 'raw',
    quote_mode: quoteMode,
    venue_blocklist: RIFT_VENUE_BLOCKLIST,
    ...feeParams,
  })

  if (maybeQuote.isErr()) return Err(maybeQuote.unwrapErr())
  const quote = maybeQuote.unwrap()

  const maybeDelivery = getRiftDelivery({ quote, feeParams })
  if (maybeDelivery.isErr()) return Err(maybeDelivery.unwrapErr())
  const delivery = maybeDelivery.unwrap()

  const rate = getInputOutputRate({
    sellAmountCryptoBaseUnit: sellAmountIncludingProtocolFeesCryptoBaseUnit,
    buyAmountCryptoBaseUnit: delivery.amount_out,
    sellAsset,
    buyAsset,
  })

  return Ok({
    tradeCommon: {
      id: uuid(),
      rate,
      swapperName: SwapperName.Rift,
      affiliateBps,
      // Rift has no min-out, the deposit is filled at market when it lands
      slippageTolerancePercentageDecimal: undefined,
    },
    stepCommon: {
      estimatedExecutionTimeMs: undefined,
      allowanceContract: '',
      rate,
      sellAsset,
      buyAsset,
      sellAmountIncludingProtocolFeesCryptoBaseUnit,
      buyAmountBeforeFeesCryptoBaseUnit: delivery.amount_in,
      buyAmountAfterFeesCryptoBaseUnit: delivery.amount_out,
      source: SwapperName.Rift,
      affiliateFee: feeParams
        ? {
            assetId: buyAsset.assetId,
            amountCryptoBaseUnit: delivery.integrator_fee,
            asset: buyAsset,
          }
        : undefined,
    },
    protocolFees: {
      [buyAsset.assetId]: {
        amountCryptoBaseUnit: delivery.execution_cost,
        asset: buyAsset,
        requiresBalance: false,
      },
    },
    stepDataArgs: {
      deps,
      sellAsset,
      sellAmountCryptoBaseUnit: sellAmountIncludingProtocolFeesCryptoBaseUnit,
    },
    quoteId: quote.id,
    expiresAt: quote.expires_at,
  })
}
