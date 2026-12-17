import { bn } from '@shapeshiftoss/utils'

export const toSlippageDecimal = (slippagePercentage: string) => {
  const slippage = bn(slippagePercentage)
  if (slippage.isNaN() || slippage.lt(0)) return
  return slippage.shiftedBy(-2).toFixed()
}
