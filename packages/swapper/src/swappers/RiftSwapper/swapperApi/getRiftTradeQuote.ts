import type { Result } from '@sniptt/monads'
import { Err, Ok } from '@sniptt/monads'

import type { SwapErrorRight, SwapperDeps, TradeQuote } from '../../../types'
import { assertQuoteAddresses } from '../../../utils'
import type { RiftTradeQuoteInput } from '../types'
import { createRiftOrder } from '../utils/fetchFromRift'
import { getRiftStepData } from '../utils/getRiftStepData'
import { getRiftTradeContext } from '../utils/getRiftTradeContext'

export const getRiftTradeQuote = async (
  input: RiftTradeQuoteInput,
  deps: SwapperDeps,
): Promise<Result<TradeQuote[], SwapErrorRight>> => {
  const { accountNumber } = input

  const maybeAddresses = assertQuoteAddresses(input)
  if (maybeAddresses.isErr()) return Err(maybeAddresses.unwrapErr())
  const { sendAddress, receiveAddress } = maybeAddresses.unwrap()

  const maybeContext = await getRiftTradeContext({ input, deps, quoteMode: 'optimal' })
  if (maybeContext.isErr()) return Err(maybeContext.unwrapErr())
  const { tradeCommon, stepCommon, protocolFees, stepDataArgs, quoteId, expiresAt } =
    maybeContext.unwrap()

  const maybeOrder = await createRiftOrder(deps.config.VITE_RIFT_BASE_URL, {
    quote_id: quoteId,
    to_address: receiveAddress,
    refund_address: sendAddress,
  })

  if (maybeOrder.isErr()) return Err(maybeOrder.unwrapErr())
  const { id: orderId, deposit_address: depositAddress } = maybeOrder.unwrap()

  const maybeStepData = await getRiftStepData({
    ...stepDataArgs,
    type: 'quote',
    input,
    depositAddress,
    from: sendAddress,
  })

  if (maybeStepData.isErr()) return Err(maybeStepData.unwrapErr())
  const { transactionData, networkFeeCryptoBaseUnit } = maybeStepData.unwrap()

  const tradeQuote: TradeQuote = {
    ...tradeCommon,
    quoteOrRate: 'quote' as const,
    receiveAddress,
    // Rift fills late deposits at market with no min-out, so stop signing once the quoted price expires
    deadline: Date.parse(expiresAt),
    steps: [
      {
        ...stepCommon,
        accountNumber,
        swapperMetadata: { name: 'rift', orderId, depositAddress },
        transactionData,
        feeData: { networkFeeCryptoBaseUnit, protocolFees },
      },
    ],
  }

  return Ok([tradeQuote])
}
