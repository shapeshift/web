const APTOS_ADDRESS_REGEX = /^0x[0-9a-fA-F]{64}$/

// AIP-40 special addresses 0x0-0xf are reserved for the framework, not user accounts
const SPECIAL_ADDRESS_REGEX = /^0x0{63}[0-9a-fA-F]$/

export const isValidAptosAddress = (address: string): boolean =>
  APTOS_ADDRESS_REGEX.test(address) && !SPECIAL_ADDRESS_REGEX.test(address)
