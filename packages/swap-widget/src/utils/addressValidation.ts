import { isValidAddress } from '@shapeshiftoss/address-validation'
import { CHAIN_NAMESPACE, CHAIN_REFERENCE, fromChainId } from '@shapeshiftoss/caip'

import type { ChainId } from '../types'

type AddressFormat = { label: string; hint: string }

const UTXO_FORMATS: Record<string, AddressFormat> = {
  [CHAIN_REFERENCE.BitcoinMainnet]: { label: 'Bitcoin', hint: 'bc1... or 1... or 3...' },
  [CHAIN_REFERENCE.BitcoinCashMainnet]: { label: 'Bitcoin Cash', hint: 'bitcoincash:q... or 1...' },
  [CHAIN_REFERENCE.LitecoinMainnet]: { label: 'Litecoin', hint: 'ltc1... or L... or M...' },
  [CHAIN_REFERENCE.DogecoinMainnet]: { label: 'Dogecoin', hint: 'D...' },
  [CHAIN_REFERENCE.ZcashMainnet]: { label: 'Zcash', hint: 't1... or t3... or tex1...' },
}

const COSMOS_SDK_FORMATS: Record<string, AddressFormat> = {
  [CHAIN_REFERENCE.CosmosHubMainnet]: { label: 'Cosmos', hint: 'cosmos1...' },
  [CHAIN_REFERENCE.ThorchainMainnet]: { label: 'THORChain', hint: 'thor1...' },
  [CHAIN_REFERENCE.MayachainMainnet]: { label: 'MAYAChain', hint: 'maya1...' },
}

const NAMESPACE_FORMATS: Record<string, AddressFormat> = {
  [CHAIN_NAMESPACE.Evm]: { label: 'EVM', hint: '0x...' },
  [CHAIN_NAMESPACE.Solana]: { label: 'Solana', hint: 'Enter Solana address' },
  [CHAIN_NAMESPACE.Tron]: { label: 'Tron', hint: 'T...' },
  [CHAIN_NAMESPACE.Sui]: { label: 'Sui', hint: '0x...' },
  [CHAIN_NAMESPACE.Ton]: { label: 'TON', hint: 'UQ... or EQ...' },
  [CHAIN_NAMESPACE.Near]: { label: 'NEAR', hint: 'name.near or 64 hex chars' },
  [CHAIN_NAMESPACE.Starknet]: { label: 'Starknet', hint: '0x...' },
  [CHAIN_NAMESPACE.Aptos]: { label: 'Aptos', hint: '0x...' },
}

const getAddressFormat = (chainId: ChainId): AddressFormat | undefined => {
  const { chainNamespace, chainReference } = fromChainId(chainId)
  if (chainNamespace === CHAIN_NAMESPACE.Utxo) return UTXO_FORMATS[chainReference]
  if (chainNamespace === CHAIN_NAMESPACE.CosmosSdk) return COSMOS_SDK_FORMATS[chainReference]
  return NAMESPACE_FORMATS[chainNamespace]
}

const getUnsupportedChainError = (chainNamespace: string): string => {
  if (chainNamespace === CHAIN_NAMESPACE.Utxo) return 'Unsupported UTXO chain'
  if (chainNamespace === CHAIN_NAMESPACE.CosmosSdk) return 'Unsupported CosmosSdk chain'
  return 'Unsupported chain type'
}

export const validateAddress = (
  address: string,
  chainId: ChainId,
): { valid: boolean; error?: string } => {
  if (!address) return { valid: false, error: 'Address is required' }

  const { chainNamespace } = fromChainId(chainId)

  const format = getAddressFormat(chainId)
  if (!format) return { valid: false, error: getUnsupportedChainError(chainNamespace) }

  if (isValidAddress(chainId, address)) return { valid: true }

  // A checksummed evm address pasted as an implicit account is the common near-miss
  if (chainNamespace === CHAIN_NAMESPACE.Near && isValidAddress(chainId, address.toLowerCase())) {
    return { valid: false, error: 'Invalid NEAR address — must be lowercase' }
  }

  return { valid: false, error: `Invalid ${format.label} address` }
}

export const getAddressFormatHint = (chainId: ChainId): string =>
  getAddressFormat(chainId)?.hint ?? 'Enter address'
