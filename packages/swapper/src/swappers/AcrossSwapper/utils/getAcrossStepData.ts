import { fromChainId } from '@shapeshiftoss/caip'
import { solana, tron } from '@shapeshiftoss/chain-adapters'
import { bn, contractAddressOrUndefined } from '@shapeshiftoss/utils'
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
import type { TronContractCall } from '../../../utils/tron'
import {
  getTronContractCallFallbackFeeCryptoBaseUnit,
  getTronContractCallNetworkFeeCryptoBaseUnit,
} from '../../../utils/tron'
import {
  ACROSS_SOLANA_DEPOSIT_COMPUTE_UNITS,
  ACROSS_TRON_FALLBACK_DEPOSIT_ENERGY,
  DEFAULT_ACROSS_SOLANA_USER_ADDRESS,
} from '../constant'
import { convertAcrossSolanaInstruction, withDepositAccountRent } from './helpers'
import type {
  AcrossEvmTransactionAction,
  AcrossSolanaTransactionAction,
  AcrossTransactionAction,
  AcrossTronTransactionAction,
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

const getStaticTransactionFee = async (adapter: solana.ChainAdapter): Promise<string> => {
  const { baseFee, fast } = await adapter.getPriorityFees()

  return bn(solana.microLamportsToLamports(fast))
    .times(ACROSS_SOLANA_DEPOSIT_COMPUTE_UNITS)
    .plus(baseFee)
    .toFixed(0)
}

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
    // The walletless placeholder depositor holds no SOL, so it can't be simulated
    const isWalletless = from === DEFAULT_ACROSS_SOLANA_USER_ADDRESS

    try {
      const transactionFeeCryptoBaseUnit = isWalletless
        ? await getStaticTransactionFee(adapter)
        : await getSolanaNetworkFeeCryptoBaseUnit({ adapter, from, instructions, tokenId })
            .then(({ networkFeeCryptoBaseUnit }) => networkFeeCryptoBaseUnit)
            .catch(() => getStaticTransactionFee(adapter))

      const networkFeeCryptoBaseUnit = await withDepositAccountRent(
        adapter,
        transactionFeeCryptoBaseUnit,
      )

      return Ok({ networkFeeCryptoBaseUnit })
    } catch {
      return Ok({ networkFeeCryptoBaseUnit: fallbackNetworkFeeCryptoBaseUnit })
    }
  }

  try {
    const {
      networkFeeCryptoBaseUnit: transactionFeeCryptoBaseUnit,
      feeData,
      includeComputeBudget,
    } = await getSolanaNetworkFeeCryptoBaseUnit({ adapter, from, instructions, tokenId })

    const networkFeeCryptoBaseUnit = await withDepositAccountRent(
      adapter,
      transactionFeeCryptoBaseUnit,
    )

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

const getAcrossTronStepData = async (
  args: GetAcrossStepDataArgs & { transactionAction: AcrossTronTransactionAction },
): Promise<AcrossStepDataResult> => {
  const {
    transactionAction,
    sellAsset,
    sellAmountCryptoBaseUnit,
    spenderAddress,
    from,
    type,
    fallbackNetworkFeeCryptoBaseUnit,
    deps,
  } = args

  const adapter = deps.assertGetTronChainAdapter(sellAsset.chainId)
  const { to, data, value } = transactionAction
  const call: TronContractCall = { to, data, value }

  if (type === 'rate') {
    const networkFeeCryptoBaseUnit = await getTronContractCallFallbackFeeCryptoBaseUnit({
      adapter,
      energy: ACROSS_TRON_FALLBACK_DEPOSIT_ENERGY,
      bandwidthBytes: tron.getTronContractCallBandwidthBytes(data),
      contractAddress: to,
    }).catch(() => fallbackNetworkFeeCryptoBaseUnit)

    return Ok({ networkFeeCryptoBaseUnit })
  }

  try {
    const networkFeeCryptoBaseUnit = await getTronContractCallNetworkFeeCryptoBaseUnit({
      adapter,
      transactionData: call,
      from,
      sellAsset,
      sellAmountCryptoBaseUnit,
      spenderAddress,
      fallbackEnergy: ACROSS_TRON_FALLBACK_DEPOSIT_ENERGY,
    })

    return Ok({ transactionData: { type: 'tron', ...call }, networkFeeCryptoBaseUnit })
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

  if (transactionAction.ecosystem === 'tron') {
    return getAcrossTronStepData({ ...args, transactionAction })
  }

  return getAcrossEvmStepData({ ...args, transactionAction })
}
