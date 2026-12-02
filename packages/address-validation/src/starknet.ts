const STARKNET_ADDRESS_REGEX = /^0x[0-9a-fA-F]{1,64}$/

// Contract addresses are bounded below the field prime: 2^251 - 256
const STARKNET_ADDRESS_BOUND = 2n ** 251n - 256n

export const isValidStarknetAddress = (address: string): boolean => {
  if (!STARKNET_ADDRESS_REGEX.test(address)) return false

  const value = BigInt(address)
  return value > 0n && value < STARKNET_ADDRESS_BOUND
}

export const normalizeStarknetAddress = (address: string): string =>
  `0x${address.slice(2).toLowerCase().padStart(64, '0')}`
