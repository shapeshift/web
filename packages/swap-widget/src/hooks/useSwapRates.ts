import type { UseQueryResult } from '@tanstack/react-query'
import { useQuery } from '@tanstack/react-query'

import type { ApiClient } from '../api/client'
import type { AssetId, TradeRate } from '../types'
import { SwapperName } from '../types'
import { isPermanentApiError } from '../utils/apiError'
import { isSwappableRate } from '../utils/depositFlow'
import { sortRatesByValue } from '../utils/rateDisplay'

const ENABLED_SWAPPER_NAMES = new Set<string>(Object.values(SwapperName))

export type MinimumAmountDetails = {
  minAmountCryptoBaseUnit: string
  assetId: AssetId
}

export type SwapRatesResult = {
  rates: TradeRate[]
  minimumAmountError?: MinimumAmountDetails
}

export type UseSwapRatesParams = {
  sellAssetId: AssetId | undefined
  canSignSellChain: boolean
  buyAssetId: AssetId | undefined
  allowShapeshiftRedirect: boolean
  sellAmountCryptoBaseUnit: string | undefined
  buyAmountCryptoBaseUnit?: string | undefined
  slippageTolerancePercentageDecimal?: string
  enabled?: boolean
  allowedSwapperNames?: SwapperName[]
  refetchInterval?: number
}

const isMinimumAmountDetails = (
  details: unknown,
  sellAssetId: AssetId,
): details is MinimumAmountDetails =>
  !!details &&
  typeof details === 'object' &&
  'minAmountCryptoBaseUnit' in details &&
  typeof details.minAmountCryptoBaseUnit === 'string' &&
  /^\d+$/.test(details.minAmountCryptoBaseUnit) &&
  BigInt(details.minAmountCryptoBaseUnit) > BigInt(0) &&
  'assetId' in details &&
  details.assetId === sellAssetId

export const useSwapRates = (
  apiClient: ApiClient,
  params: UseSwapRatesParams,
): UseQueryResult<SwapRatesResult> => {
  const {
    sellAssetId,
    canSignSellChain,
    buyAssetId,
    allowShapeshiftRedirect,
    sellAmountCryptoBaseUnit,
    buyAmountCryptoBaseUnit,
    slippageTolerancePercentageDecimal,
    enabled = true,
    allowedSwapperNames,
    refetchInterval = 15_000,
  } = params

  const isExactOutput = buyAmountCryptoBaseUnit !== undefined
  const amountCryptoBaseUnit = isExactOutput ? buyAmountCryptoBaseUnit : sellAmountCryptoBaseUnit

  return useQuery({
    queryKey: [
      'swapRates',
      sellAssetId,
      buyAssetId,
      amountCryptoBaseUnit,
      isExactOutput,
      slippageTolerancePercentageDecimal,
      allowedSwapperNames,
      allowShapeshiftRedirect,
      canSignSellChain,
    ],
    queryFn: async (): Promise<SwapRatesResult> => {
      if (!sellAssetId || !buyAssetId || !amountCryptoBaseUnit) {
        return { rates: [] }
      }
      const response = await apiClient.getRates({
        sellAssetId,
        buyAssetId,
        ...(isExactOutput
          ? { buyAmountCryptoBaseUnit: amountCryptoBaseUnit }
          : { sellAmountCryptoBaseUnit: amountCryptoBaseUnit }),
        slippageTolerancePercentageDecimal,
      })

      const eligibleRates = response.rates.filter(
        rate =>
          ENABLED_SWAPPER_NAMES.has(rate.swapperName) &&
          (allowShapeshiftRedirect || isSwappableRate(canSignSellChain, rate)) &&
          (!allowedSwapperNames?.length || allowedSwapperNames.includes(rate.swapperName)),
      )

      const validRates = eligibleRates.filter(
        rate => !rate.error && rate.buyAmountCryptoBaseUnit !== '0',
      )

      const minimumAmountErrors = eligibleRates
        .filter(rate => rate.error?.code === 'SellAmountBelowMinimum')
        .map(rate => rate.error?.details)
        .filter((details): details is MinimumAmountDetails =>
          isMinimumAmountDetails(details, sellAssetId),
        )

      const minimumAmountError =
        validRates.length === 0
          ? minimumAmountErrors.reduce<MinimumAmountDetails | undefined>(
              (best, current) =>
                !best ||
                BigInt(current.minAmountCryptoBaseUnit) < BigInt(best.minAmountCryptoBaseUnit)
                  ? current
                  : best,
              undefined,
            )
          : undefined

      return {
        rates: sortRatesByValue(validRates, isExactOutput),
        minimumAmountError,
      }
    },
    enabled: enabled && !!sellAssetId && !!buyAssetId && !!amountCryptoBaseUnit,
    staleTime: 10_000,
    gcTime: 0,
    retry: (failureCount, error) => !isPermanentApiError(error) && failureCount < 3,
    refetchInterval: query => (isPermanentApiError(query.state.error) ? false : refetchInterval),
  })
}
