import { isValidAptosAddress } from './aptos'
import { isValidCosmosSdkAddress } from './cosmosSdk'
import { checksumEvmAddress, isValidEvmAddress } from './evm'
import { isValidNearAddress } from './near'
import { isValidSolanaAddress } from './solana'
import { isValidStarknetAddress, normalizeStarknetAddress } from './starknet'
import { isValidSuiAddress } from './sui'
import { isValidTonAddress } from './ton'
import { isValidTronAddress } from './tron'
import { isValidUtxoAddress, isValidUtxoXpub, normalizeUtxoAddress } from './utxo'

export { isValidEvmAddress }

// CAIP-2 namespaces, kept local so the package has no runtime dependency on @shapeshiftoss/caip
const CHAIN_NAMESPACE = {
  Evm: 'eip155',
  Utxo: 'bip122',
  CosmosSdk: 'cosmos',
  Solana: 'solana',
  Tron: 'tron',
  Ton: 'ton',
  Sui: 'sui',
  Near: 'near',
  Starknet: 'starknet',
  Aptos: 'aptos',
} as const

// CAIP-2 mainnet references of the namespaces with one network; every eip155 chain shares the evm rule
const MAINNET_REFERENCES = new Map<string, string>([
  [CHAIN_NAMESPACE.Solana, '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp'],
  [CHAIN_NAMESPACE.Tron, '0x2b6653dc'],
  [CHAIN_NAMESPACE.Ton, 'mainnet'],
  [CHAIN_NAMESPACE.Sui, '35834a8a'],
  [CHAIN_NAMESPACE.Near, 'mainnet'],
  [CHAIN_NAMESPACE.Starknet, 'SN_MAIN'],
  [CHAIN_NAMESPACE.Aptos, '1'],
])

const parseChainId = (chainId: string) => {
  const separator = chainId.indexOf(':')
  if (separator === -1) return { chainNamespace: '', chainReference: '' }
  return {
    chainNamespace: chainId.slice(0, separator),
    chainReference: chainId.slice(separator + 1),
  }
}

/** Whether `address` is a mainnet address that can receive funds on `chainId`, false for unsupported chains. */
export const isValidAddress = (chainId: string, address: string): boolean => {
  if (typeof chainId !== 'string' || typeof address !== 'string') return false

  const { chainNamespace, chainReference } = parseChainId(chainId)

  const mainnetReference = MAINNET_REFERENCES.get(chainNamespace)
  if (mainnetReference !== undefined && chainReference !== mainnetReference) return false

  switch (chainNamespace) {
    case CHAIN_NAMESPACE.Evm:
      return isValidEvmAddress(address)
    case CHAIN_NAMESPACE.Utxo:
      return isValidUtxoAddress(chainReference, address)
    case CHAIN_NAMESPACE.CosmosSdk:
      return isValidCosmosSdkAddress(chainReference, address)
    case CHAIN_NAMESPACE.Solana:
      return isValidSolanaAddress(address)
    case CHAIN_NAMESPACE.Tron:
      return isValidTronAddress(address)
    case CHAIN_NAMESPACE.Ton:
      return isValidTonAddress(address)
    case CHAIN_NAMESPACE.Sui:
      return isValidSuiAddress(address)
    case CHAIN_NAMESPACE.Near:
      return isValidNearAddress(address)
    case CHAIN_NAMESPACE.Starknet:
      return isValidStarknetAddress(address)
    case CHAIN_NAMESPACE.Aptos:
      return isValidAptosAddress(address)
    default:
      return false
  }
}

/** Whether `xpub` is a mainnet extended public key for a UTXO `chainId`, false for every other chain. */
export const isValidXpub = (chainId: string, xpub: string): boolean => {
  if (typeof chainId !== 'string' || typeof xpub !== 'string') return false

  const { chainNamespace, chainReference } = parseChainId(chainId)
  if (chainNamespace !== CHAIN_NAMESPACE.Utxo) return false

  return isValidUtxoXpub(chainReference, xpub)
}

/** The EIP-55 checksummed spelling of a valid EVM `address`, on any EVM chain. Throws if it is not valid. */
export const normalizeEvmAddress = (address: string): string => {
  if (!isValidEvmAddress(address)) throw new Error(`Invalid EVM address: ${address}`)
  return checksumEvmAddress(address)
}

/** The canonical spelling of a valid `address` in its own encoding. Throws if it is not valid. */
export const normalizeAddress = (chainId: string, address: string): string => {
  if (!isValidAddress(chainId, address)) throw new Error(`Invalid ${chainId} address: ${address}`)

  const { chainNamespace, chainReference } = parseChainId(chainId)

  switch (chainNamespace) {
    case CHAIN_NAMESPACE.Evm:
      return checksumEvmAddress(address)
    case CHAIN_NAMESPACE.Utxo:
      return normalizeUtxoAddress(chainReference, address)
    case CHAIN_NAMESPACE.CosmosSdk:
    case CHAIN_NAMESPACE.Sui:
    case CHAIN_NAMESPACE.Aptos:
      return address.toLowerCase()
    case CHAIN_NAMESPACE.Starknet:
      return normalizeStarknetAddress(address)
    default:
      return address
  }
}
