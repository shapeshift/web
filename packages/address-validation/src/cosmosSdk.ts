import { decodeBech32, wordsToBytes } from './encoding'

// 20-byte key accounts, plus 32-byte module, interchain and contract accounts where the chain has them
const ACCOUNT_RULES = new Map([
  ['cosmoshub-4', { prefix: 'cosmos', lengths: [20, 32] }],
  ['thorchain-1', { prefix: 'thor', lengths: [20, 32] }],
  ['mayachain-mainnet-v1', { prefix: 'maya', lengths: [20] }],
])

export const isValidCosmosSdkAddress = (chainReference: string, address: string): boolean => {
  const rules = ACCOUNT_RULES.get(chainReference)
  if (!rules) return false

  const decoded = decodeBech32(address)
  if (!decoded || decoded.variant !== 'bech32' || decoded.prefix !== rules.prefix) return false

  const bytes = wordsToBytes(decoded.words)
  return !!bytes && rules.lengths.includes(bytes.length)
}
