import type { SupportedTradeQuoteStepIndex } from '@shapeshiftoss/swapper'
import type { Asset, KnownChainIds } from '@shapeshiftoss/types'
import { getChainShortName } from '@shapeshiftoss/utils'

import type { ErrorWithMeta, TradeQuoteError } from '../types'
import { TradeQuoteValidationError } from '../types'

export const getInsufficientFeeAssetBalanceError = ({
  hopIndex,
  feeAsset,
  isSellingFeeAsset = false,
}: {
  hopIndex: SupportedTradeQuoteStepIndex
  feeAsset: Asset
  isSellingFeeAsset?: boolean
}): ErrorWithMeta<TradeQuoteError> => {
  const meta = {
    assetSymbol: feeAsset.symbol,
    chainSymbol: getChainShortName(feeAsset.chainId as KnownChainIds),
  }

  if (hopIndex === 1) {
    return { error: TradeQuoteValidationError.InsufficientSecondHopFeeAssetBalance, meta }
  }

  return {
    error: isSellingFeeAsset
      ? TradeQuoteValidationError.InsufficientFirstHopAssetBalance
      : TradeQuoteValidationError.InsufficientFirstHopFeeAssetBalance,
    meta,
  }
}
