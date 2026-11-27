import { KnownChainIds } from '@shapeshiftoss/types'

export const RIFT_CHAINS = {
  [KnownChainIds.BitcoinMainnet]: 'bitcoin',
  [KnownChainIds.EthereumMainnet]: 'evm:1',
  [KnownChainIds.ArbitrumMainnet]: 'evm:42161',
  [KnownChainIds.BaseMainnet]: 'evm:8453',
} as const

export type RiftSupportedChainId = keyof typeof RIFT_CHAINS

export const RIFT_MAX_FEE_BPS = 1000

// Venues we already route to directly
export const RIFT_VENUE_BLOCKLIST = [
  'chainflip',
  'relay',
  'near_intents',
  'across',
  'cowswap',
] as const

export enum RiftStatusMessage {
  AwaitingDeposit = 'Waiting for deposit...',
  Funded = 'Deposit received, waiting to execute...',
  Executing = 'Executing swap...',
  Underfunded = 'Deposit is below the quoted amount, contact Rift support if it is not refunded',
  Refunded = 'Swap failed, funds refunded',
  Expired = 'Order expired before the deposit arrived',
  Frozen = 'Order frozen, contact Rift support',
}
