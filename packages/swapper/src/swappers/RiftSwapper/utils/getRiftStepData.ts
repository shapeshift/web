import { CHAIN_NAMESPACE, fromAssetId, fromChainId } from '@shapeshiftoss/caip'
import { evm } from '@shapeshiftoss/chain-adapters'
import { contractAddressOrUndefined } from '@shapeshiftoss/utils'
import type { Result } from '@sniptt/monads'
import { Err, Ok } from '@sniptt/monads'

import type { StepDataArgs, SwapErrorRight, TxBuildData } from '../../../types'
import { TradeQuoteError } from '../../../types'
import {
  makeNetworkFeeEstimationFailedErr,
  makeSwapErrorRight,
  makeTradeStepBuildFailedErr,
} from '../../../utils'
import { getEvmNetworkFeeCryptoBaseUnit } from '../../../utils/evm'
import { isNativeEvmAsset } from '../../../utils/helpers'
import { getUtxoNetworkFeeCryptoBaseUnit, UTXO_PLACEHOLDER_ADDRESS } from '../../../utils/utxo'

// Deposits are plain transfers to a fresh deposit address
const SAFE_NATIVE_TRANSFER_GAS_LIMIT = '21000'
const SAFE_TOKEN_TRANSFER_GAS_LIMIT = '65000'

type BaseArgs = {
  sellAmountCryptoBaseUnit: string
}

export type GetRiftStepDataArgs = StepDataArgs<
  BaseArgs,
  { depositAddress?: undefined },
  { depositAddress: string }
>

type RiftRateStepData = {
  networkFeeCryptoBaseUnit: string | undefined
}

type RiftQuoteStepData = {
  transactionData: TxBuildData
  networkFeeCryptoBaseUnit: string | undefined
}

export function getRiftStepData(
  args: Extract<GetRiftStepDataArgs, { type: 'rate' }>,
): Promise<Result<RiftRateStepData, SwapErrorRight>>
export function getRiftStepData(
  args: Extract<GetRiftStepDataArgs, { type: 'quote' }>,
): Promise<Result<RiftQuoteStepData, SwapErrorRight>>
export async function getRiftStepData(
  args: GetRiftStepDataArgs,
): Promise<Result<RiftRateStepData | RiftQuoteStepData, SwapErrorRight>> {
  const { deps, type, input, sellAsset, sellAmountCryptoBaseUnit, depositAddress, from } = args

  const { chainNamespace } = fromAssetId(sellAsset.assetId)

  switch (chainNamespace) {
    case CHAIN_NAMESPACE.Evm: {
      const adapter = deps.assertGetEvmChainAdapter(sellAsset.chainId)
      const supportsEIP1559 = 'supportsEIP1559' in input ? input.supportsEIP1559 : false

      if (type === 'rate') {
        try {
          const networkFeeCryptoBaseUnit = await getEvmNetworkFeeCryptoBaseUnit({
            adapter,
            supportsEIP1559,
            gasLimit: isNativeEvmAsset(sellAsset.assetId)
              ? SAFE_NATIVE_TRANSFER_GAS_LIMIT
              : SAFE_TOKEN_TRANSFER_GAS_LIMIT,
          })

          const stepData: RiftRateStepData = { networkFeeCryptoBaseUnit }

          return Ok(stepData)
        } catch (error) {
          return Err(makeNetworkFeeEstimationFailedErr('getRiftStepData', error))
        }
      }

      const contractAddress = contractAddressOrUndefined(sellAsset.assetId)

      let data: string
      try {
        data = evm.getErc20Data(depositAddress, sellAmountCryptoBaseUnit, contractAddress)
      } catch (error) {
        return Err(makeTradeStepBuildFailedErr('getRiftStepData', error))
      }

      const transactionData: TxBuildData = {
        type: 'evm',
        chainId: Number(fromChainId(sellAsset.chainId).chainReference),
        to: contractAddress ?? depositAddress,
        data: data || '0x',
        value: isNativeEvmAsset(sellAsset.assetId) ? sellAmountCryptoBaseUnit : '0',
      }

      try {
        const networkFeeCryptoBaseUnit = await getEvmNetworkFeeCryptoBaseUnit({
          adapter,
          transactionData,
          from,
          supportsEIP1559,
          stateOverride: { sellAsset, sellAmountCryptoBaseUnit },
        })

        const stepData: RiftQuoteStepData = { transactionData, networkFeeCryptoBaseUnit }

        return Ok(stepData)
      } catch (error) {
        return Err(makeNetworkFeeEstimationFailedErr('getRiftStepData', error))
      }
    }
    case CHAIN_NAMESPACE.Utxo: {
      const adapter = deps.assertGetUtxoChainAdapter(sellAsset.chainId)

      try {
        const { networkFeeCryptoBaseUnit } = await getUtxoNetworkFeeCryptoBaseUnit({
          adapter,
          pubkey: 'xpub' in input ? input.xpub : undefined,
          to: depositAddress ?? UTXO_PLACEHOLDER_ADDRESS,
          value: sellAmountCryptoBaseUnit,
        })

        if (type === 'rate') {
          const stepData: RiftRateStepData = { networkFeeCryptoBaseUnit }

          return Ok(stepData)
        }

        const transactionData: TxBuildData = {
          type: 'utxo',
          to: depositAddress,
          value: sellAmountCryptoBaseUnit,
        }

        const stepData: RiftQuoteStepData = { transactionData, networkFeeCryptoBaseUnit }

        return Ok(stepData)
      } catch (error) {
        return Err(makeNetworkFeeEstimationFailedErr('getRiftStepData', error))
      }
    }
    default:
      return Err(
        makeSwapErrorRight({
          message: `[getRiftStepData] unsupported chainNamespace: ${chainNamespace}`,
          code: TradeQuoteError.UnsupportedChain,
        }),
      )
  }
}
