import { KnownChainIds } from '@shapeshiftoss/types'
import type { TreasuryChainId } from '@shapeshiftoss/utils'

export const RIFT_EXPLORER_URL = 'https://www.rift.trade/transactions'

export const RIFT_CHAINS = {
  [KnownChainIds.BitcoinMainnet]: 'bitcoin',
  [KnownChainIds.EthereumMainnet]: 'evm:1',
  [KnownChainIds.ArbitrumMainnet]: 'evm:42161',
  [KnownChainIds.BaseMainnet]: 'evm:8453',
  [KnownChainIds.OptimismMainnet]: 'evm:10',
  [KnownChainIds.BnbSmartChainMainnet]: 'evm:56',
  [KnownChainIds.PolygonMainnet]: 'evm:137',
  [KnownChainIds.GnosisMainnet]: 'evm:100',
  [KnownChainIds.InkMainnet]: 'evm:57073',
  [KnownChainIds.MantleMainnet]: 'evm:5000',
  [KnownChainIds.PlasmaMainnet]: 'evm:9745',
} as const satisfies Partial<Record<TreasuryChainId, string>>

export type RiftSupportedChainId = keyof typeof RIFT_CHAINS

// Rift's `.eth` is bridged WETH on chains whose gas coin is not ETH
export const RIFT_NATIVE_ASSETS: Record<RiftSupportedChainId, string> = {
  [KnownChainIds.BitcoinMainnet]: 'bitcoin.btc',
  [KnownChainIds.EthereumMainnet]: 'evm:1.eth',
  [KnownChainIds.ArbitrumMainnet]: 'evm:42161.eth',
  [KnownChainIds.BaseMainnet]: 'evm:8453.eth',
  [KnownChainIds.OptimismMainnet]: 'evm:10.eth',
  [KnownChainIds.BnbSmartChainMainnet]: 'evm:56.bnb',
  [KnownChainIds.PolygonMainnet]: 'evm:137.pol',
  [KnownChainIds.GnosisMainnet]: 'evm:100.xdai',
  [KnownChainIds.InkMainnet]: 'evm:57073.eth',
  [KnownChainIds.MantleMainnet]: 'evm:5000.mnt',
  [KnownChainIds.PlasmaMainnet]: 'evm:9745.xpl',
}

export const RIFT_MAX_FEE_BPS = 1000

// Venues we already route to directly
export const RIFT_VENUE_BLOCKLIST = [
  'chainflip',
  'relay',
  'near_intents',
  'across',
  'cowswap',
  'kyberswap',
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
