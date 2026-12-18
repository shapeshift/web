import { bytesToHex } from '@noble/hashes/utils'

import {
  decodeBase58Check,
  decodeBech32,
  encodeBase58Check,
  startsWithBytes,
  wordsToBytes,
} from './encoding'

// CAIP-2 references: the first 32 hex digits of each chain's genesis block hash
const BITCOIN = '000000000019d6689c085ae165831e93'
const BITCOIN_CASH = '000000000000000000651ef99cb9fcbe'
const LITECOIN = '12a765e31ffd4059bada1e25190f6e98'
const DOGECOIN = '00000000001a91e3dace36e2be3bf030'
const ZCASH = '00040fe8ec8471911baa1db1266ea15d'

const HASH160_LENGTH = 20
const EXTENDED_KEY_BODY_LENGTH = 74

// SLIP-132 extended public key versions
const XPUB = [0x04, 0x88, 0xb2, 0x1e]
const YPUB = [0x04, 0x9d, 0x7c, 0xb2]
const ZPUB = [0x04, 0xb2, 0x47, 0x46]
const LTUB = [0x01, 0x9d, 0xa4, 0x62]
const MTUB = [0x01, 0xb2, 0x6e, 0xf6]
const DGUB = [0x02, 0xfa, 0xca, 0xfd]

type UtxoRules = {
  base58Versions: number[][]
  segwitPrefix?: string
  texPrefix?: string
  xpubVersions: number[][]
}

const UTXO_RULES = new Map<string, UtxoRules>([
  [
    BITCOIN,
    { base58Versions: [[0x00], [0x05]], segwitPrefix: 'bc', xpubVersions: [XPUB, YPUB, ZPUB] },
  ],
  [BITCOIN_CASH, { base58Versions: [[0x00], [0x05]], xpubVersions: [XPUB] }],
  [
    LITECOIN,
    {
      base58Versions: [[0x30], [0x32]],
      segwitPrefix: 'ltc',
      xpubVersions: [XPUB, ZPUB, LTUB, MTUB],
    },
  ],
  [DOGECOIN, { base58Versions: [[0x1e], [0x16]], xpubVersions: [XPUB, DGUB] }],
  [
    ZCASH,
    {
      base58Versions: [
        [0x1c, 0xb8],
        [0x1c, 0xbd],
      ],
      texPrefix: 'tex',
      xpubVersions: [XPUB],
    },
  ],
])

const hasVersionedPayload = (
  payload: Uint8Array,
  versions: number[][],
  bodyLength: number,
): boolean =>
  versions.some(
    version => payload.length === version.length + bodyLength && startsWithBytes(payload, version),
  )

const isValidBase58Address = (address: string, versions: number[][]): boolean => {
  const payload = decodeBase58Check(address)
  return !!payload && hasVersionedPayload(payload, versions, HASH160_LENGTH)
}

// BIP-173/350, limited to v0 P2WPKH/P2WSH and v1 taproot since other witness programs are anyone-can-spend
const isValidSegwitAddress = (address: string, prefix: string): boolean => {
  const decoded = decodeBech32(address)
  if (!decoded || decoded.prefix !== prefix) return false

  const [version, ...programWords] = decoded.words
  const program = wordsToBytes(programWords)
  if (!program) return false

  if (version === 0) {
    return decoded.variant === 'bech32' && (program.length === 20 || program.length === 32)
  }

  return version === 1 && decoded.variant === 'bech32m' && program.length === 32
}

// A P2PKH hash that must be paid from transparent inputs
// https://zips.z.cash/zip-0320
const decodeTexHash = (address: string, prefix: string): Uint8Array | undefined => {
  const decoded = decodeBech32(address)
  if (!decoded || decoded.variant !== 'bech32m' || decoded.prefix !== prefix) return

  const hash = wordsToBytes(decoded.words)
  if (hash?.length === HASH160_LENGTH) return hash
}

const CASHADDR_PREFIX = 'bitcoincash'
const CASHADDR_CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l'
const CASHADDR_GENERATORS = [
  0x98f2bc8e61n,
  0x79b76d99e2n,
  0xf33e5fb3c4n,
  0xae2eabe2a8n,
  0x1e4f43e470n,
]
// Version byte plus a 20-byte hash is 34 characters, followed by an 8 character checksum
const CASHADDR_PAYLOAD_LENGTH = 42
const CASHADDR_P2PKH_VERSION = 0x00
const CASHADDR_P2SH_VERSION = 0x08
const CASHADDR_PREFIX_WORDS = Array.from(CASHADDR_PREFIX, char => char.charCodeAt(0) & 0x1f)

// https://reference.cash/protocol/blockchain/encoding/cashaddr#checksum
const cashAddrPolymod = (values: number[]): bigint => {
  let checksum = 1n
  for (const value of values) {
    const top = checksum >> 35n
    checksum = ((checksum & 0x07ffffffffn) << 5n) ^ BigInt(value)
    for (let index = 0; index < CASHADDR_GENERATORS.length; index++) {
      if ((top >> BigInt(index)) & 1n) checksum ^= CASHADDR_GENERATORS[index]
    }
  }
  return checksum ^ 1n
}

// The prefix is optional. Uppercase is valid CashAddr, but bchaddrjs and our swappers only handle lowercase
const parseCashAddr = (address: string): string | undefined => {
  if (address !== address.toLowerCase()) return

  const separator = address.indexOf(':')
  if (separator !== -1 && address.slice(0, separator) !== CASHADDR_PREFIX) return

  const payload = address.slice(separator + 1)
  if (payload.length !== CASHADDR_PAYLOAD_LENGTH) return

  const words: number[] = []
  for (const char of payload) {
    const word = CASHADDR_CHARSET.indexOf(char)
    if (word === -1) return
    words.push(word)
  }

  if (cashAddrPolymod([...CASHADDR_PREFIX_WORDS, 0, ...words]) !== 0n) return

  const bytes = wordsToBytes(words.slice(0, -8))
  if (!bytes || bytes.length !== 1 + HASH160_LENGTH) return

  // Token-aware and P2SH32 types are valid CashAddr, but our wallets only pay to 20-byte P2PKH/P2SH
  if (bytes[0] !== CASHADDR_P2PKH_VERSION && bytes[0] !== CASHADDR_P2SH_VERSION) return

  return payload
}

export const isValidUtxoAddress = (chainReference: string, address: string): boolean => {
  const rules = UTXO_RULES.get(chainReference)
  if (!rules) return false

  if (isValidBase58Address(address, rules.base58Versions)) return true

  if (rules.segwitPrefix) return isValidSegwitAddress(address, rules.segwitPrefix)

  if (rules.texPrefix) return !!decodeTexHash(address, rules.texPrefix)

  if (chainReference === BITCOIN_CASH) return !!parseCashAddr(address)

  return false
}

export const normalizeUtxoAddress = (chainReference: string, address: string): string => {
  if (chainReference === BITCOIN_CASH) {
    const payload = parseCashAddr(address)
    if (payload) return `${CASHADDR_PREFIX}:${payload}`
  }

  const rules = UTXO_RULES.get(chainReference)
  if (!rules) return address

  if (rules.segwitPrefix && isValidSegwitAddress(address, rules.segwitPrefix)) {
    return address.toLowerCase()
  }

  // Sanctions lists and swappers know the P2PKH form of the same hash
  const texHash = rules.texPrefix && decodeTexHash(address, rules.texPrefix)
  if (texHash) return encodeBase58Check(new Uint8Array([...rules.base58Versions[0], ...texHash]))

  return address
}

// BIP-32 serialization after the version: depth, parent fingerprint, child number, chain code, key
const DEPTH_OFFSET = 4
const COMPRESSED_PUBLIC_KEY_OFFSET = 4 + 1 + 4 + 4 + 32

const SECP256K1_P = 2n ** 256n - 2n ** 32n - 977n

const modPow = (base: bigint, exponent: bigint, modulus: bigint): bigint => {
  let result = 1n
  for (let b = base % modulus, e = exponent; e > 0n; e >>= 1n, b = (b * b) % modulus) {
    if (e & 1n) result = (result * b) % modulus
  }
  return result
}

// A compressed key is a curve point when x is a field element and x^3 + 7 is a square (Euler's criterion)
const isCompressedSecp256k1Key = (key: Uint8Array): boolean => {
  if (key[0] !== 0x02 && key[0] !== 0x03) return false
  const x = BigInt(`0x${bytesToHex(key.subarray(1))}`)
  if (x >= SECP256K1_P) return false
  return modPow(x ** 3n + 7n, (SECP256K1_P - 1n) / 2n, SECP256K1_P) === 1n
}

// A master key (depth 0) has no parent, so its fingerprint and child number must be zero
const hasConsistentDepth = (payload: Uint8Array): boolean =>
  payload[DEPTH_OFFSET] !== 0 ||
  payload.subarray(DEPTH_OFFSET + 1, DEPTH_OFFSET + 9).every(byte => byte === 0)

export const isValidUtxoXpub = (chainReference: string, xpub: string): boolean => {
  const rules = UTXO_RULES.get(chainReference)
  if (!rules) return false

  const payload = decodeBase58Check(xpub)
  if (!payload || !hasVersionedPayload(payload, rules.xpubVersions, EXTENDED_KEY_BODY_LENGTH)) {
    return false
  }

  return (
    hasConsistentDepth(payload) &&
    isCompressedSecp256k1Key(payload.subarray(COMPRESSED_PUBLIC_KEY_OFFSET))
  )
}
