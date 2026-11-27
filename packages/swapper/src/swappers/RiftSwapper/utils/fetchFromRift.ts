import type { Result } from '@sniptt/monads'

import type { SwapErrorRight } from '../../../types'
import type {
  RiftCreateOrderRequest,
  RiftOrderResponse,
  RiftQuoteRequest,
  RiftQuoteResponse,
} from '../types'
import { getRiftRequestError } from './helpers'
import { riftService } from './riftService'

export const fetchRiftQuote = async (
  baseUrl: string,
  request: RiftQuoteRequest,
): Promise<Result<RiftQuoteResponse, SwapErrorRight>> =>
  (await riftService.post<RiftQuoteResponse>(`${baseUrl}/quote`, request))
    .map(({ data }) => data)
    .mapErr(getRiftRequestError)

export const createRiftOrder = async (
  baseUrl: string,
  request: RiftCreateOrderRequest,
): Promise<Result<RiftOrderResponse, SwapErrorRight>> =>
  (await riftService.post<RiftOrderResponse>(`${baseUrl}/order`, request))
    .map(({ data }) => data)
    .mapErr(getRiftRequestError)

export const fetchRiftOrder = async (
  baseUrl: string,
  orderId: string,
): Promise<Result<RiftOrderResponse, SwapErrorRight>> =>
  (await riftService.get<RiftOrderResponse>(`${baseUrl}/order/${orderId}`))
    .map(({ data }) => data)
    .mapErr(getRiftRequestError)
