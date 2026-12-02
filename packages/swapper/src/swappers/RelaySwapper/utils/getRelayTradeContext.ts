import { baseChainId, btcChainId, solanaChainId, tronChainId } from '@shapeshiftoss/caip'
import { isEvmChainId } from '@shapeshiftoss/chain-adapters'
import {
  BigNumber,
  bnOrZero,
  chainIdToFeeAssetId,
  convertBasisPointsToPercentage,
  convertDecimalPercentageToBasisPoints,
  convertPrecision,
  DAO_TREASURY_BASE,
} from '@shapeshiftoss/utils'
import type { Result } from '@sniptt/monads'
import { Err, Ok } from '@sniptt/monads'
import axios from 'axios'

import type {
  QuoteFeeData,
  SwapErrorRight,
  SwapperDeps,
  TradeCommon,
  TradeStepCommon,
} from '../../../types'
import { MixPanelEvent, SwapperName, TradeQuoteError } from '../../../types'
import { getInputOutputRate, makeSwapErrorRight } from '../../../utils'
import { buildAffiliateFee } from '../../../utils/affiliateFee'
import { getTradeAmount, isNativeEvmAsset, normalizeEpochToMs } from '../../../utils/helpers'
import type { chainIdToRelayChainId as relayChainMapImplementation } from '../constant'
import { MAXIMUM_SUPPORTED_RELAY_STEPS, relayErrorCodeToTradeQuoteError } from '../constant'
import { getRelayAssetAddress } from '../utils/getRelayAssetAddress'
import { relayTokenToAsset } from '../utils/relayTokenToAsset'
import { fetchRelayBtcTrade, fetchRelayTrade } from './fetchRelayTrade'
import type { GetRelayStepDataArgs } from './getRelayStepData'
import { assertValidTrade, getRelayAllowanceContract, resolveRelayAddresses } from './helpers'
import type {
  RelayExactOutputTradeQuoteInput,
  RelayExactOutputTradeRateInput,
  RelayFeeComponent,
  RelayStepData,
  RelayTradeQuoteInput,
  RelayTradeRateInput,
} from './types'
import { isRelayError } from './types'

type RelayTradeContext = {
  tradeCommon: TradeCommon
  stepCommon: Omit<TradeStepCommon, 'feeData' | 'allowanceContract'>
  protocolFees: QuoteFeeData['protocolFees']
  relayStepInputs: { data: RelayStepData; allowanceContract: string }[]
  // data/spenderAddress are per-step - the callers pair them from relayStepInputs
  stepDataArgs: Omit<GetRelayStepDataArgs, 'type' | 'input' | 'data' | 'spenderAddress'>
  relayId: string
  deadline: number | undefined
}

export const getRelayTradeContext = async ({
  input,
  deps,
  relayChainMap,
}: {
  input:
    | RelayTradeQuoteInput
    | RelayTradeRateInput
    | RelayExactOutputTradeQuoteInput
    | RelayExactOutputTradeRateInput
  deps: SwapperDeps
  relayChainMap: typeof relayChainMapImplementation
}): Promise<Result<RelayTradeContext, SwapErrorRight>> => {
  const { sellAsset, buyAsset, affiliateBps } = input

  const amount = getTradeAmount(input)
  const isExactOutput = amount.direction === 'exactOut'

  const xpub = 'xpub' in input ? input.xpub : undefined

  const slippageToleranceBps = input.slippageTolerancePercentageDecimal
    ? convertDecimalPercentageToBasisPoints(input.slippageTolerancePercentageDecimal).toFixed()
    : undefined

  const assertion = assertValidTrade({ sellAsset, buyAsset, relayChainMap })
  if (assertion.isErr()) return Err(assertion.unwrapErr())
  const { sellRelayChainId, buyRelayChainId } = assertion.unwrap()

  const { sendAddress, recipient, refundTo } = resolveRelayAddresses({
    input,
    sellChainId: sellAsset.chainId,
    buyChainId: buyAsset.chainId,
  })

  const fetchQuote = sellAsset.chainId === btcChainId ? fetchRelayBtcTrade : fetchRelayTrade

  const maybeQuote = await fetchQuote(
    {
      originChainId: sellRelayChainId,
      originCurrency: getRelayAssetAddress(sellAsset),
      destinationChainId: buyRelayChainId,
      destinationCurrency: getRelayAssetAddress(buyAsset),
      tradeType: isExactOutput ? 'EXACT_OUTPUT' : 'EXACT_INPUT',
      amount: amount.cryptoBaseUnit,
      recipient,
      user: sendAddress,
      refundTo,
      slippageTolerance: slippageToleranceBps,
      refundOnOrigin: true,
      referrer: 'shapeshift',
      includeProtocolData: true,
      appFees: [
        {
          // Relay expects a BASE EVM address for affiliate fees
          recipient: DAO_TREASURY_BASE,
          fee: affiliateBps,
        },
      ],
    },
    deps.config,
  )

  if (maybeQuote.isErr()) {
    const error = maybeQuote.unwrapErr()

    if (error.code === TradeQuoteError.NoRouteFound) return Err(error)

    if (!axios.isAxiosError(error.cause)) {
      return Err(
        makeSwapErrorRight({ message: 'Unknown error', code: TradeQuoteError.UnknownError }),
      )
    }

    const relayError = error.cause?.response?.data

    if (!isRelayError(relayError)) {
      return Err(
        makeSwapErrorRight({ message: 'Unknown error', code: TradeQuoteError.UnknownError }),
      )
    }

    const tradeQuoteErrorCode = relayErrorCodeToTradeQuoteError[relayError.errorCode]

    if (tradeQuoteErrorCode) {
      return Err(makeSwapErrorRight({ message: relayError.message, code: tradeQuoteErrorCode }))
    }

    // Fallback for unmapped error codes (shouldn't happen, but prevents crashes)
    return Err(
      makeSwapErrorRight({
        message: relayError.message || 'Unknown Relay error',
        code: TradeQuoteError.UnknownError,
      }),
    )
  }

  const { data: quote } = maybeQuote.unwrap()

  const orderId = quote.protocol?.v2?.orderId
  if (!orderId && sellAsset.chainId === btcChainId) {
    return Err(
      makeSwapErrorRight({
        message: 'Relay quote missing protocol.v2.orderId',
        code: TradeQuoteError.UnknownError,
      }),
    )
  }

  const { slippageTolerance, currencyIn, currencyOut, timeEstimate } = quote.details

  const sellAmountCryptoBaseUnit = currencyIn.amount

  const buyAmountAfterFeesCryptoBaseUnit = isExactOutput
    ? currencyOut.minimumAmount
    : currencyOut.amount

  if (isExactOutput && !bnOrZero(buyAmountAfterFeesCryptoBaseUnit).eq(amount.cryptoBaseUnit)) {
    return Err(
      makeSwapErrorRight({
        message: `Relay guarantees ${buyAmountAfterFeesCryptoBaseUnit} against a requested exact output of ${amount.cryptoBaseUnit}`,
        code: TradeQuoteError.InvalidResponse,
      }),
    )
  }

  const rate = getInputOutputRate({
    sellAmountCryptoBaseUnit,
    buyAmountCryptoBaseUnit: buyAmountAfterFeesCryptoBaseUnit,
    sellAsset,
    buyAsset,
  })

  const swapSteps = quote.steps.filter(step => step.id !== 'approve')

  if (swapSteps.length >= MAXIMUM_SUPPORTED_RELAY_STEPS) {
    deps.mixPanel?.track(MixPanelEvent.RelayMultiHop)

    return Err(
      makeSwapErrorRight({
        message: `Relay quote with ${swapSteps.length} swap steps not supported (maximum ${MAXIMUM_SUPPORTED_RELAY_STEPS})`,
        code: TradeQuoteError.UnsupportedTradePair,
      }),
    )
  }

  const swapStepsData = swapSteps.flatMap(({ data }) => (data ? [data] : []))

  if (!swapSteps.length) {
    return Err(makeSwapErrorRight({ message: 'Relay quote contains no swap steps' }))
  }

  if (swapStepsData.length !== swapSteps.length) {
    return Err(makeSwapErrorRight({ message: 'Relay quote step contains no data' }))
  }

  const slippageTolerancePercentageDecimal = (() => {
    if (input.slippageTolerancePercentageDecimal) return input.slippageTolerancePercentageDecimal

    const destinationSlippageTolerancePercentageDecimal = bnOrZero(
      slippageTolerance.destination.percent,
    )

    if (destinationSlippageTolerancePercentageDecimal.gt(0)) {
      return convertBasisPointsToPercentage(destinationSlippageTolerancePercentageDecimal).toFixed()
    }

    const originSlippageTolerancePercentageDecimal = bnOrZero(slippageTolerance.origin.percent)

    return convertBasisPointsToPercentage(originSlippageTolerancePercentageDecimal).toFixed()
  })()

  const isCrossChain = sellAsset.chainId !== buyAsset.chainId

  const maybeFeeAsset = relayTokenToAsset(quote.fees.currency, deps.assetsById)
  if (maybeFeeAsset.isErr()) return Err(maybeFeeAsset.unwrapErr())
  const feeAsset = maybeFeeAsset.unwrap()

  const toBuyAssetCryptoBaseUnit = (fee: Pick<RelayFeeComponent, 'amount' | 'usd'>): string => {
    if (feeAsset.assetId === buyAsset.assetId) return bnOrZero(fee.amount).toFixed()

    if (feeAsset.assetId === sellAsset.assetId) {
      return convertPrecision({
        value: bnOrZero(fee.amount),
        inputExponent: feeAsset.precision,
        outputExponent: buyAsset.precision,
      })
        .times(rate)
        .toFixed(0)
    }

    if (bnOrZero(currencyOut.amountUsd).isZero()) return '0'

    const buyAssetCryptoBaseUnitPerUsd = bnOrZero(currencyOut.amount).div(
      bnOrZero(currencyOut.amountUsd),
    )
    // Relay reports fee costs as negative usd values
    return bnOrZero(fee.usd).abs().times(buyAssetCryptoBaseUnitPerUsd).toFixed(0)
  }

  const isNativeCurrencyInput = (() => {
    if (isEvmChainId(sellAsset.chainId)) {
      return isNativeEvmAsset(sellAsset.assetId) && sellAsset.chainId === feeAsset.chainId
    }

    if (sellAsset.chainId === btcChainId) return sellAsset.assetId === feeAsset.assetId
    if (sellAsset.chainId === solanaChainId) return sellAsset.assetId === feeAsset.assetId
    if (sellAsset.chainId === tronChainId) return sellAsset.assetId === feeAsset.assetId

    return false
  })()

  const shouldAddBackAppFees = isCrossChain || isNativeCurrencyInput

  const appFeesBaseUnit = shouldAddBackAppFees ? toBuyAssetCryptoBaseUnit(quote.fees.app) : '0'

  // Relay charges execution (gas), swap (dex fees, price impact and solver rebalancing) and platform fees, positive usd is a reward
  const relayerFees = [quote.fees.execution, quote.fees.swap, quote.fees.platform].filter(
    fee => !bnOrZero(fee.usd).gt(0),
  )

  const relayerFee = {
    amount: BigNumber.sum(...relayerFees.map(fee => bnOrZero(fee.amount))).toFixed(),
    usd: BigNumber.sum(...relayerFees.map(fee => bnOrZero(fee.usd))).toFixed(),
  }

  const relayerFeesBuyAssetCryptoBaseUnit = toBuyAssetCryptoBaseUnit(relayerFee)

  // Same-chain non-native input: the app fee isn't added back to the output, so surface it as a protocol fee
  const protocolFeeAmountCryptoBaseUnit = shouldAddBackAppFees
    ? relayerFee.amount
    : bnOrZero(relayerFee.amount).plus(bnOrZero(quote.fees.app.amount)).toFixed()

  // Add back relayer and app fees since they are deducted from the output - these are quote-level and identical across every step
  const buyAmountBeforeFeesCryptoBaseUnit = bnOrZero(buyAmountAfterFeesCryptoBaseUnit)
    .plus(relayerFeesBuyAssetCryptoBaseUnit)
    .plus(appFeesBaseUnit)
    .toFixed()

  const relayId = quote.requestId

  // Only cross-chain (protocol v2) orders carry an expiry; past it the solver submits a no-fill refund
  const orderDeadline = quote.protocol?.v2?.orderData?.output?.deadline
  const deadline = orderDeadline === undefined ? undefined : normalizeEpochToMs(orderDeadline)

  const relayStepInputs = swapStepsData.map(data => ({
    data,
    allowanceContract: getRelayAllowanceContract(data),
  }))

  return Ok({
    tradeCommon: {
      id: relayId,
      rate,
      swapperName: SwapperName.Relay,
      isExactOutput,
      affiliateBps,
      slippageTolerancePercentageDecimal,
    },
    stepCommon: {
      rate,
      buyAmountBeforeFeesCryptoBaseUnit,
      buyAmountAfterFeesCryptoBaseUnit,
      sellAmountIncludingProtocolFeesCryptoBaseUnit: sellAmountCryptoBaseUnit,
      buyAsset,
      sellAsset,
      source: SwapperName.Relay,
      estimatedExecutionTimeMs: timeEstimate * 1000,
      affiliateFee: buildAffiliateFee({
        strategy: 'fixed_asset',
        affiliateBps,
        sellAsset,
        buyAsset,
        sellAmountCryptoBaseUnit,
        buyAmountCryptoBaseUnit: buyAmountAfterFeesCryptoBaseUnit,
        fixedAssetId: chainIdToFeeAssetId(baseChainId),
        fixedAsset: deps.assetsById[chainIdToFeeAssetId(baseChainId)],
        isEstimate: true,
      }),
    },
    protocolFees: {
      [feeAsset.assetId]: {
        amountCryptoBaseUnit: protocolFeeAmountCryptoBaseUnit,
        asset: feeAsset,
        requiresBalance: false,
      },
    },
    relayStepInputs,
    deadline,
    stepDataArgs: {
      sellAsset,
      sellAmountCryptoBaseUnit,
      orderId,
      from: sendAddress,
      xpub,
      fallbackNetworkFeeCryptoBaseUnit: quote.originGas?.amount ?? '0',
      deps,
    },
    relayId,
  })
}
