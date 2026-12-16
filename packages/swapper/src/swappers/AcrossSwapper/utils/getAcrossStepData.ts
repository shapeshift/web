import { fromChainId } from '@shapeshiftoss/caip'
import { contractAddressOrUndefined } from '@shapeshiftoss/utils'
import type { Result } from '@sniptt/monads'
import { Err, Ok } from '@sniptt/monads'

import type { StepDataArgs, SwapErrorRight, TxBuildData } from '../../../types'
import { makeNetworkFeeEstimationFailedErr } from '../../../utils'
import {
  getEvmNetworkFeeCryptoBaseUnit,
  getEvmRateNetworkFeeCryptoBaseUnit,
} from '../../../utils/evm'
import type { SolanaComputeBudgetOptions } from '../../../utils/solana'
import {
  getSolanaNetworkFeeCryptoBaseUnit,
  omitComputeBudgetInstructions,
  withComputeUnitLimit,
} from '../../../utils/solana'
import { convertAcrossSolanaInstruction } from './helpers'
import type {
  AcrossEvmTransactionAction,
  AcrossSolanaTransactionAction,
  AcrossTransactionAction,
} from './types'

export const ACROSS_SOLANA_COMPUTE_BUDGET: SolanaComputeBudgetOptions = { marginMultiplier: 1.2 }

type BaseArgs = {
  transactionAction: AcrossTransactionAction
  sellAmountCryptoBaseUnit: string
  spenderAddress: string
  providerGasLimit: string | undefined
  fallbackNetworkFeeCryptoBaseUnit: string
}

export type GetAcrossStepDataArgs = StepDataArgs<BaseArgs, { from: string }>

type AcrossRateStepData = { networkFeeCryptoBaseUnit: string }
type AcrossQuoteStepData = { transactionData: TxBuildData; networkFeeCryptoBaseUnit: string }

type AcrossStepDataResult = Result<AcrossRateStepData | AcrossQuoteStepData, SwapErrorRight>

const getAcrossSolanaStepData = async (
  args: GetAcrossStepDataArgs & { transactionAction: AcrossSolanaTransactionAction },
): Promise<AcrossStepDataResult> => {
  const { transactionAction, sellAsset, from, type, fallbackNetworkFeeCryptoBaseUnit, deps } = args

  const adapter = deps.assertGetSolanaChainAdapter(sellAsset.chainId)

  const instructions = omitComputeBudgetInstructions(
    transactionAction.instructions.map(convertAcrossSolanaInstruction),
  )

  const tokenId = contractAddressOrUndefined(sellAsset.assetId)

  if (type === 'rate') {
    const networkFeeCryptoBaseUnit = await getSolanaNetworkFeeCryptoBaseUnit({
      adapter,
      from,
      instructions,
      tokenId,
    })
      .then(({ networkFeeCryptoBaseUnit }) => networkFeeCryptoBaseUnit)
      .catch(() => fallbackNetworkFeeCryptoBaseUnit)

    return Ok({ networkFeeCryptoBaseUnit })
  }

  try {
    const { networkFeeCryptoBaseUnit, feeData, includeComputeBudget } =
      await getSolanaNetworkFeeCryptoBaseUnit({ adapter, from, instructions, tokenId })

    const transactionData: TxBuildData = {
      type: 'solana_instructions',
      instructions: withComputeUnitLimit({
        instructions,
        computeUnits: feeData.chainSpecific.computeUnits,
        includeComputeBudget,
        computeBudget: ACROSS_SOLANA_COMPUTE_BUDGET,
      }),
      addressLookupTableAddresses: [],
    }

    return Ok({ transactionData, networkFeeCryptoBaseUnit })
  } catch (error) {
    return Err(makeNetworkFeeEstimationFailedErr('getAcrossStepData', error))
  }
}

const getAcrossEvmStepData = async (
  args: GetAcrossStepDataArgs & { transactionAction: AcrossEvmTransactionAction },
): Promise<AcrossStepDataResult> => {
  const {
    transactionAction,
    sellAsset,
    sellAmountCryptoBaseUnit,
    spenderAddress,
    providerGasLimit,
    from,
    type,
    input,
    fallbackNetworkFeeCryptoBaseUnit,
    deps,
  } = args

  const supportsEIP1559 = 'supportsEIP1559' in input ? input.supportsEIP1559 : false

  const adapter = deps.assertGetEvmChainAdapter(sellAsset.chainId)

  const transactionData = {
    type: 'evm' as const,
    chainId: Number(fromChainId(sellAsset.chainId).chainReference),
    to: transactionAction.to,
    data: transactionAction.data,
    value: transactionAction.value,
  }

  const stateOverride = { sellAsset, sellAmountCryptoBaseUnit, spenderAddress }

  if (type === 'rate') {
    const networkFeeCryptoBaseUnit = await getEvmRateNetworkFeeCryptoBaseUnit({
      adapter,
      supportsEIP1559,
      providerGasLimit,
      simulation: { transactionData, from, stateOverride },
    }).catch(() => fallbackNetworkFeeCryptoBaseUnit)

    return Ok({ networkFeeCryptoBaseUnit })
  }

  try {
    const networkFeeCryptoBaseUnit = await getEvmNetworkFeeCryptoBaseUnit({
      adapter,
      transactionData,
      from,
      supportsEIP1559,
      stateOverride,
      providerGasLimit,
    })

    return Ok({ transactionData, networkFeeCryptoBaseUnit })
  } catch (error) {
    return Err(makeNetworkFeeEstimationFailedErr('getAcrossStepData', error))
  }
}

export function getAcrossStepData(
  args: Extract<GetAcrossStepDataArgs, { type: 'rate' }>,
): Promise<Result<AcrossRateStepData, SwapErrorRight>>
export function getAcrossStepData(
  args: Extract<GetAcrossStepDataArgs, { type: 'quote' }>,
): Promise<Result<AcrossQuoteStepData, SwapErrorRight>>
export function getAcrossStepData(args: GetAcrossStepDataArgs): Promise<AcrossStepDataResult> {
  const { transactionAction } = args

  if (transactionAction.ecosystem === 'solana') {
    return getAcrossSolanaStepData({ ...args, transactionAction })
  }

  return getAcrossEvmStepData({ ...args, transactionAction })
}
