import type { ChainId } from '@shapeshiftoss/caip'
import {
  arbitrumChainId,
  avalancheChainId,
  baseChainId,
  bchChainId,
  bscChainId,
  btcChainId,
  cosmosChainId,
  dogeChainId,
  ethChainId,
  gnosisChainId,
  ltcChainId,
  optimismChainId,
  polygonChainId,
  solanaChainId,
  thorchainChainId,
} from '@shapeshiftoss/caip'

// Base mapping from ChainId to Onramper network names
export const CHAIN_ID_TO_ONRAMPER_NETWORK: Record<ChainId, string> = {
  [btcChainId]: 'bitcoin',
  [bchChainId]: 'bitcoincash',
  [dogeChainId]: 'dogecoin',
  [ltcChainId]: 'litecoin',
  [ethChainId]: 'ethereum',
  [avalancheChainId]: 'avaxc',
  [optimismChainId]: 'optimism',
  [bscChainId]: 'bsc',
  [polygonChainId]: 'polygon',
  [gnosisChainId]: 'gnosis',
  [arbitrumChainId]: 'arbitrum',
  [baseChainId]: 'base',
  [cosmosChainId]: 'cosmos',
  [thorchainChainId]: 'thorchain',
  [solanaChainId]: 'solana',
} as const

export const ONRAMPER_NETWORK_TO_CHAIN_ID: Record<string, ChainId> = Object.fromEntries(
  Object.entries(CHAIN_ID_TO_ONRAMPER_NETWORK).map(([chainId, network]) => [network, chainId]),
)

export const getChainIdFromOnramperNetwork = (network: string): ChainId | undefined => {
  return ONRAMPER_NETWORK_TO_CHAIN_ID[network]
}
