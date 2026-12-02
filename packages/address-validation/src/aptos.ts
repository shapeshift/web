const APTOS_ADDRESS_REGEX = /^0x[0-9a-fA-F]{64}$/

export const isValidAptosAddress = (address: string): boolean => APTOS_ADDRESS_REGEX.test(address)
