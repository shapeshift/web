import { decodeBech32, wordsToBytes } from './encoding'

const BECH32_PREFIXES = new Map([
  ['cosmoshub-4', 'cosmos'],
  ['thorchain-1', 'thor'],
  ['mayachain-mainnet-v1', 'maya'],
])

// 20-byte account addresses, or 32-byte module, interchain and contract account addresses
const ACCOUNT_ADDRESS_LENGTHS = [20, 32]

export const isValidCosmosSdkAddress = (chainReference: string, address: string): boolean => {
  const prefix = BECH32_PREFIXES.get(chainReference)
  if (!prefix) return false

  const decoded = decodeBech32(address)
  if (!decoded || decoded.variant !== 'bech32' || decoded.prefix !== prefix) return false

  const bytes = wordsToBytes(decoded.words)
  return !!bytes && ACCOUNT_ADDRESS_LENGTHS.includes(bytes.length)
}
