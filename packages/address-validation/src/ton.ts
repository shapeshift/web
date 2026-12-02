import { base64 } from '@scure/base'

const RAW_ADDRESS_REGEX = /^(0|-1):[0-9a-fA-F]{64}$/
const FRIENDLY_ADDRESS_REGEX = /^[A-Za-z0-9+/_-]{48}$/

// The testnet flag (0x80) is not masked off, so testnet-only addresses fail
const BOUNCEABLE_TAG = 0x11
const NON_BOUNCEABLE_TAG = 0x51
const BASECHAIN = 0x00
const MASTERCHAIN = 0xff

const crc16Xmodem = (data: Uint8Array): number => {
  let crc = 0
  for (const byte of data) {
    crc ^= byte << 8
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
    }
  }
  return crc
}

const decodeFriendlyAddress = (address: string): Uint8Array | undefined => {
  try {
    return base64.decode(address.replace(/-/g, '+').replace(/_/g, '/'))
  } catch {
    return
  }
}

// https://github.com/ton-blockchain/TEPs/blob/master/text/0002-address.md
export const isValidTonAddress = (address: string): boolean => {
  if (RAW_ADDRESS_REGEX.test(address)) return true
  if (!FRIENDLY_ADDRESS_REGEX.test(address)) return false

  // tag, workchain, 32-byte account id, crc16
  const bytes = decodeFriendlyAddress(address)
  if (bytes?.length !== 36) return false
  if (bytes[0] !== BOUNCEABLE_TAG && bytes[0] !== NON_BOUNCEABLE_TAG) return false
  if (bytes[1] !== BASECHAIN && bytes[1] !== MASTERCHAIN) return false

  return crc16Xmodem(bytes.subarray(0, 34)) === ((bytes[34] << 8) | bytes[35])
}
