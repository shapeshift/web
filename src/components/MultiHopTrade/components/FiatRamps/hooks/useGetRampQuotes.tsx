import type { AssetId } from '@shapeshiftoss/caip'
import { useQueries, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'

import type { RampQuote } from '@/components/Modals/FiatRamps/config'
import { supportedFiatRamps } from '@/components/Modals/FiatRamps/config'
import {
  findOnramperTokenIdByAssetId,
  onramperCurrenciesQueryOptions,
} from '@/components/Modals/FiatRamps/fiatRampProviders/onramper/utils'
import type { FiatRampAction } from '@/components/Modals/FiatRamps/FiatRampsCommon'
import { FIAT_RAMP_QUOTE_REFRESH_INTERVAL_MS } from '@/components/MultiHopTrade/components/FiatRamps/hooks/useFiatRampQuotePolling'
import { useDebounce } from '@/hooks/useDebounce/useDebounce'
import { bnOrZero } from '@/lib/bignumber/bignumber'
import type { FiatCurrencyItem } from '@/lib/fiatCurrencies/fiatCurrencies'
import { useGetFiatRampsQuery } from '@/state/apis/fiatRamps/fiatRamps'

type UseGetRampQuotesProps = {
  fiatCurrency: FiatCurrencyItem
  assetId: AssetId
  amount: string
  direction: FiatRampAction
}

export const useGetRampQuotes = ({
  fiatCurrency,
  assetId,
  amount,
  direction,
}: UseGetRampQuotesProps) => {
  const { data: ramps } = useGetFiatRampsQuery()

  const { data: onramperCurrencies } = useQuery(onramperCurrenciesQueryOptions)

  const debouncedAmount = useDebounce(amount, 1000)

  const queryKey = useMemo(
    () => ['rampQuote', fiatCurrency, assetId, debouncedAmount, direction, onramperCurrencies],
    [fiatCurrency, assetId, debouncedAmount, direction, onramperCurrencies],
  )

  const supportedRamps = useMemo(() => {
    if (!ramps?.byAssetId[assetId]?.[direction]) return []

    return ramps?.byAssetId[assetId]?.[direction].map(fiatRampId => supportedFiatRamps[fiatRampId])
  }, [ramps, assetId, direction])

  const queries = useMemo(
    () =>
      supportedRamps?.map(fiatRamp => ({
        queryKey: [...queryKey, fiatRamp.id],
        queryFn: () => {
          switch (fiatRamp.id) {
            case 'OnRamper': {
              if (!onramperCurrencies) throw new Error('Onramper currencies not found')
              const crypto = findOnramperTokenIdByAssetId(assetId, onramperCurrencies)
              if (!crypto) throw new Error('Asset not found')

              return fiatRamp.getQuotes({
                fiatCurrency,
                crypto,
                amount: debouncedAmount,
                direction,
              })
            }
            default: {
              return fiatRamp.getQuotes({
                fiatCurrency,
                crypto: assetId,
                amount: debouncedAmount,
                direction,
              })
            }
          }
        },
        staleTime: FIAT_RAMP_QUOTE_REFRESH_INTERVAL_MS,
        enabled: bnOrZero(debouncedAmount).gt(0),
        retry: false,
        gcTime: FIAT_RAMP_QUOTE_REFRESH_INTERVAL_MS,
      })) ?? [],
    [
      supportedRamps,
      queryKey,
      onramperCurrencies,
      fiatCurrency,
      assetId,
      direction,
      debouncedAmount,
    ],
  )

  const rampQuoteQueries = useQueries({
    queries,
  })

  // Sort quotes by best rate (highest amount out)
  const sortedQuotes = useMemo(() => {
    const successfulQuotes = rampQuoteQueries
      .filter(query => query.isSuccess && query.data)
      .map(query => query.data as RampQuote)
      .sort((a, b) => {
        const amountA = bnOrZero(a.amount)
        const amountB = bnOrZero(b.amount)
        return amountB.comparedTo(amountA) ?? 0
      })

    return successfulQuotes.map((quote, index) => ({
      ...quote,
      isBestRate: index === 0 && quote.amount !== undefined,
    }))
  }, [rampQuoteQueries])

  return {
    queries: rampQuoteQueries,
    sortedQuotes,
  }
}
