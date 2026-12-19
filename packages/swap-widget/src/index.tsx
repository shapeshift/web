import { solana } from './chainTypes/solana'
import type { SwapWidgetChainType } from './chainTypes/types'
import { utxo } from './chainTypes/utxo'
import { SwapWidget as CoreSwapWidget } from './components/SwapWidget'
import type { SwapWidgetProps } from './types'

export * from './core'
export { solana, utxo }

const ALL_CHAIN_TYPES: readonly SwapWidgetChainType[] = [utxo, solana]

export const SwapWidget = (props: SwapWidgetProps) => (
  <CoreSwapWidget {...props} chainTypes={props.chainTypes ?? ALL_CHAIN_TYPES} />
)
