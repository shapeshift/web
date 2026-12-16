import { solanaChainId, tronChainId } from '@shapeshiftoss/caip'
import { TxStatus } from '@shapeshiftoss/unchained-client'
import axios from 'axios'

import type { SwapperApi } from '../../types'
import { checkEvmSwapStatus, checkSolanaSwapStatus, getSwapMetadata } from '../../utils'
import { getEvmTransactionFees, getUnsignedEvmTransaction } from '../../utils/evm'
import { getSolanaTransactionFees, getUnsignedSolanaTransaction } from '../../utils/solana'
import {
  checkTronSwapStatus,
  getTronTransactionFees,
  getUnsignedTronTransaction,
} from '../../utils/tron'
import { ACROSS_TRANSFER_BASE_URL } from './constant'
import { getAcrossTradeQuote } from './swapperApi/getTradeQuote'
import { getAcrossTradeRate } from './swapperApi/getTradeRate'
import { acrossService } from './utils/acrossService'
import { withDepositAccountRent } from './utils/helpers'
import type {
  AcrossApiError,
  AcrossTradeQuoteInput,
  AcrossTradeRateInput,
  AcrossTransfer,
  AcrossTransferState,
} from './utils/types'

// Solana deposits are reported once per order, Across picks up a missed report on chain anyway
const reportedSolanaDeposits = new Set<string>()

const acrossTransferStateToTxStatus: Record<AcrossTransferState, TxStatus> = {
  completed: TxStatus.Confirmed,
  pending: TxStatus.Pending,
  refunded: TxStatus.Failed,
  failed: TxStatus.Failed,
}

export const acrossApi: SwapperApi = {
  getTradeQuote: (input, deps) => getAcrossTradeQuote(input as AcrossTradeQuoteInput, deps),
  getTradeRate: (input, deps) => getAcrossTradeRate(input as AcrossTradeRateInput, deps),
  getEvmTransactionFees,
  getUnsignedEvmTransaction,
  getSolanaTransactionFees: async args =>
    withDepositAccountRent(
      args.assertGetSolanaChainAdapter(solanaChainId),
      await getSolanaTransactionFees(args),
    ),
  getUnsignedSolanaTransaction,
  getTronTransactionFees,
  getUnsignedTronTransaction,
  checkTradeStatus: async ({
    txHash,
    chainId,
    address,
    swap,
    config,
    fetchIsSmartContractAddressQuery,
    assertGetEvmChainAdapter,
    assertGetSolanaChainAdapter,
    assertGetTronChainAdapter,
  }) => {
    if (!swap) throw new Error('[Across] swap is required for status check')

    const { orderId } = getSwapMetadata(swap.metadata.swapperMetadata, 'across')
    const swapperTx = {
      swapperTxId: orderId,
      swapperTxLink: `${ACROSS_TRANSFER_BASE_URL}/${orderId}`,
    }

    const isSolanaSell = chainId === solanaChainId

    const sourceTxStatus = await (() => {
      if (isSolanaSell) {
        return checkSolanaSwapStatus({ txHash, address, assertGetSolanaChainAdapter })
      }

      if (chainId === tronChainId) {
        return checkTronSwapStatus({ txHash, chainId, assertGetTronChainAdapter })
      }

      return checkEvmSwapStatus({
        txHash,
        chainId,
        address,
        assertGetEvmChainAdapter,
        fetchIsSmartContractAddressQuery,
      })
    })()

    if (sourceTxStatus.status !== TxStatus.Confirmed) {
      return { ...sourceTxStatus, ...swapperTx }
    }

    if (isSolanaSell && !reportedSolanaDeposits.has(orderId)) {
      reportedSolanaDeposits.add(orderId)

      void acrossService
        .post(`${config.VITE_ACROSS_API_URL}/v1/quotes/${orderId}/executions`, {
          authorization: { txnRef: txHash },
        })
        .then(result => result.isErr() && reportedSolanaDeposits.delete(orderId))
    }

    const maybeTransferResponse = await acrossService.get<AcrossTransfer>(
      `${config.VITE_ACROSS_API_URL}/v1/transfers/${orderId}`,
    )

    if (maybeTransferResponse.isErr()) {
      const error = maybeTransferResponse.unwrapErr()

      // Across returns not_found.transfer until it indexes the deposit, usually seconds
      const isNotIndexed =
        axios.isAxiosError<AcrossApiError>(error.cause) &&
        error.cause.response?.data?.code === 'not_found.transfer'

      return {
        buyTxHash: undefined,
        status: isNotIndexed ? TxStatus.Pending : TxStatus.Unknown,
        message: undefined,
        ...swapperTx,
      }
    }

    const { data: transfer } = maybeTransferResponse.unwrap()

    const status = acrossTransferStateToTxStatus[transfer.status.state] ?? TxStatus.Unknown

    const buyTxHash =
      transfer.transactions.find(({ type }) => type === 'fill')?.transaction.txnRef ?? undefined

    return {
      status,
      buyTxHash,
      message: status === TxStatus.Confirmed ? undefined : transfer.status.description,
      ...swapperTx,
    }
  },
}
