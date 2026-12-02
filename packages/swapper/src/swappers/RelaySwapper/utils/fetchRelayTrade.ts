import type { Result } from '@sniptt/monads'
import { Err } from '@sniptt/monads'
import type { AxiosResponse } from 'axios'
import axios from 'axios'

import type { SwapErrorRight, SwapperConfig } from '../../../types'
import { TradeQuoteError } from '../../../types'
import { makeSwapErrorRight } from '../../../utils'
import { RELAY_BTC_USER_ADDRESSES } from '../constant'
import { getRelayRequestConfig, relayService } from './relayService'
import type { RelayFetchQuoteParams, RelayQuote } from './types'
import { RelayErrorCode } from './types'

type RelayQuoteResult = Result<AxiosResponse<RelayQuote, any>, SwapErrorRight>

const isInsufficientFunds = (maybeQuote: RelayQuoteResult): boolean => {
  if (maybeQuote.isOk()) return false
  const { cause } = maybeQuote.unwrapErr()
  return (
    axios.isAxiosError(cause) &&
    cause.response?.data?.errorCode === RelayErrorCode.InsufficientFunds
  )
}

export const fetchRelayTrade = async <T extends 'quote' | 'rate'>(
  params: RelayFetchQuoteParams<T>,
  config: SwapperConfig,
): Promise<RelayQuoteResult> => {
  return await relayService.post<RelayQuote>(
    `${config.VITE_RELAY_API_URL}/quote/v2`,
    params,
    getRelayRequestConfig(config),
  )
}

export const fetchRelayBtcTrade = async <T extends 'quote' | 'rate'>(
  params: RelayFetchQuoteParams<T>,
  config: SwapperConfig,
): Promise<RelayQuoteResult> => {
  const [user, ...fallbackUsers] = RELAY_BTC_USER_ADDRESSES
  let maybeQuote = await fetchRelayTrade({ ...params, user }, config)

  for (const fallbackUser of fallbackUsers) {
    if (!isInsufficientFunds(maybeQuote)) break
    maybeQuote = await fetchRelayTrade({ ...params, user: fallbackUser }, config)
  }

  if (isInsufficientFunds(maybeQuote)) {
    return Err(
      makeSwapErrorRight({
        message: 'No Relay btc placeholder covers this amount',
        code: TradeQuoteError.NoRouteFound,
      }),
    )
  }

  return maybeQuote
}
