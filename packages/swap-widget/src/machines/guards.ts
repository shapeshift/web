import type { SwapMachineContext } from './types'

export const isExactOutput = (context: SwapMachineContext): boolean => !!context.buyAmountBaseUnit

const isPositiveBaseUnit = (value: string | undefined): boolean =>
  !!value && /^\d+$/.test(value) && BigInt(value) > 0n

export const hasValidInput = (context: SwapMachineContext): boolean => {
  if (!context.sellAsset?.assetId || !context.buyAsset?.assetId) return false
  if (context.sellAsset.assetId === context.buyAsset.assetId) return false

  const amountBaseUnit = isExactOutput(context)
    ? context.buyAmountBaseUnit
    : context.sellAmountBaseUnit

  return isPositiveBaseUnit(amountBaseUnit)
}

export const canRetry = (context: SwapMachineContext): boolean => context.retryCount < 3
