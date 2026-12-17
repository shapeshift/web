import type { ChainId } from '@shapeshiftoss/caip'
import type { tron } from '@shapeshiftoss/chain-adapters'
import { TxStatus } from '@shapeshiftoss/unchained-client'

import type { TradeStatus } from '../../types'
import { isTronSourceTxFailed } from './isTronSourceTxFailed'

export const checkTronSwapStatus = async ({
  txHash,
  chainId,
  assertGetTronChainAdapter,
}: {
  txHash: string
  chainId: ChainId
  assertGetTronChainAdapter: (chainId: ChainId) => tron.ChainAdapter
}): Promise<TradeStatus> => {
  const tx = await assertGetTronChainAdapter(chainId)
    .httpProvider.getTransaction({ txid: txHash })
    .catch(() => null)

  const status = (() => {
    if (!tx?.confirmations) return TxStatus.Pending
    if (isTronSourceTxFailed(tx)) return TxStatus.Failed
    return TxStatus.Confirmed
  })()

  return { status, buyTxHash: undefined, message: undefined }
}
