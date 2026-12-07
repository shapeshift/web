import { keccak_256 } from '@noble/hashes/sha3'
import { utf8ToBytes } from '@noble/hashes/utils'

const EVM_ADDRESS_REGEX = /^0x[0-9a-fA-F]{40}$/

// https://eips.ethereum.org/EIPS/eip-55
export const checksumEvmAddress = (address: string): string => {
  const hex = address.slice(2).toLowerCase()
  const hash = keccak_256(utf8ToBytes(hex))

  let checksummed = '0x'
  for (let i = 0; i < hex.length; i++) {
    const nibble = i % 2 === 0 ? hash[i >> 1] >> 4 : hash[i >> 1] & 0x0f
    checksummed += nibble >= 8 ? hex[i].toUpperCase() : hex[i]
  }
  return checksummed
}

// Lowercase carries no checksum, anything else must match it, as viem and its encoders require
export const isValidEvmAddress = (address: string): boolean => {
  if (!EVM_ADDRESS_REGEX.test(address)) return false
  return address === address.toLowerCase() || checksumEvmAddress(address) === address
}
