import { decodeBase58Check } from './encoding'

const TRON_ADDRESS_VERSION = 0x41

export const isValidTronAddress = (address: string): boolean => {
  const payload = decodeBase58Check(address)
  return payload?.length === 21 && payload[0] === TRON_ADDRESS_VERSION
}
