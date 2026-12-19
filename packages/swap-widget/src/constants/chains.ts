import type { Asset } from '@shapeshiftoss/types'
import {
  arbitrum,
  arc,
  atom,
  avax,
  base,
  bitcoin,
  bitcoincash,
  bnbsmartchain,
  dogecoin,
  elysium,
  ethereum,
  gnosis,
  hyperevm,
  katana,
  litecoin,
  mantle,
  mayachain,
  megaeth,
  monad,
  near,
  optimism,
  plasma,
  polygon,
  robinhood,
  solana,
  starknet,
  sui,
  thorchain,
  ton,
  tron,
  zcash,
} from '@shapeshiftoss/utils'

import type { ChainId } from '../types'

const BASE_ASSETS_BY_CHAIN_ID: Record<ChainId, Asset> = {
  [ethereum.chainId]: ethereum,
  [arbitrum.chainId]: arbitrum,
  [optimism.chainId]: optimism,
  [polygon.chainId]: polygon,
  [base.chainId]: base,
  [avax.chainId]: avax,
  [bnbsmartchain.chainId]: bnbsmartchain,
  [gnosis.chainId]: gnosis,
  [monad.chainId]: monad,
  [megaeth.chainId]: megaeth,
  [hyperevm.chainId]: hyperevm,
  [plasma.chainId]: plasma,
  [katana.chainId]: katana,
  [elysium.chainId]: elysium,
  [robinhood.chainId]: robinhood,
  [arc.chainId]: arc,
  [mantle.chainId]: mantle,
  [bitcoin.chainId]: bitcoin,
  [bitcoincash.chainId]: bitcoincash,
  [dogecoin.chainId]: dogecoin,
  [litecoin.chainId]: litecoin,
  [zcash.chainId]: zcash,
  [atom.chainId]: atom,
  [thorchain.chainId]: thorchain,
  [mayachain.chainId]: mayachain,
  [solana.chainId]: solana,
  [tron.chainId]: tron,
  [sui.chainId]: sui,
  [ton.chainId]: ton,
  [near.chainId]: near,
  [starknet.chainId]: starknet,
}

export const SUPPORTED_CHAIN_IDS_SET: ReadonlySet<ChainId> = new Set(
  Object.keys(BASE_ASSETS_BY_CHAIN_ID),
)

export const isSupportedChainId = (chainId: ChainId): boolean => {
  return SUPPORTED_CHAIN_IDS_SET.has(chainId)
}

export const getBaseAsset = (chainId: ChainId): Asset | undefined => {
  return BASE_ASSETS_BY_CHAIN_ID[chainId]
}

export const getChainName = (chainId: ChainId): string => {
  return BASE_ASSETS_BY_CHAIN_ID[chainId]?.networkName ?? chainId
}

export const getChainIcon = (chainId: ChainId): string | undefined => {
  const asset = BASE_ASSETS_BY_CHAIN_ID[chainId]
  return asset?.networkIcon ?? asset?.icon
}

export const getChainColor = (chainId: ChainId): string => {
  const asset = BASE_ASSETS_BY_CHAIN_ID[chainId]
  return (asset as Asset & { networkColor?: string })?.networkColor ?? asset?.color ?? '#888888'
}

export const getExplorerTxLink = (chainId: ChainId): string => {
  return BASE_ASSETS_BY_CHAIN_ID[chainId]?.explorerTxLink ?? 'https://etherscan.io/tx/'
}
