import type { SwapperApi } from '../../types'
import { createDefaultStatusResponse, getSwapMetadata } from '../../utils'
import { getEvmTransactionFees, getUnsignedEvmTransaction } from '../../utils/evm'
import { getUnsignedUtxoTransaction, getUtxoTransactionFees } from '../../utils/utxo'
import { getRiftTradeQuote } from './swapperApi/getRiftTradeQuote'
import { getRiftTradeRate } from './swapperApi/getRiftTradeRate'
import type { RiftTradeQuoteInput, RiftTradeRateInput } from './types'
import { fetchRiftOrder } from './utils/fetchFromRift'
import { getRiftTradeStatus } from './utils/helpers'

export const riftApi: SwapperApi = {
  getTradeQuote: (input, deps) => getRiftTradeQuote(input as RiftTradeQuoteInput, deps),
  getTradeRate: (input, deps) => getRiftTradeRate(input as RiftTradeRateInput, deps),
  getUnsignedEvmTransaction,
  getEvmTransactionFees,
  getUnsignedUtxoTransaction,
  getUtxoTransactionFees,
  checkTradeStatus: async ({ config, swap }) => {
    if (!swap) throw new Error('Missing swap')

    const { orderId } = getSwapMetadata(swap.metadata.swapperMetadata, 'rift')

    const maybeOrder = await fetchRiftOrder(config.VITE_RIFT_BASE_URL, orderId)
    if (maybeOrder.isErr()) return createDefaultStatusResponse(undefined)

    return getRiftTradeStatus(maybeOrder.unwrap())
  },
}
