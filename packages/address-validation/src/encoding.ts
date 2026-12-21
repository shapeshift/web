import { sha256 } from '@noble/hashes/sha2'
import { base58, bech32, bech32m, createBase58check } from '@scure/base'

const base58check = createBase58check(sha256)

// Base58 decoding is quadratic, and nothing valid here is longer than an extended public key
const BASE58_MAX_LENGTH = 112

export const decodeBase58 = (value: string): Uint8Array | undefined => {
  if (!value || value.length > BASE58_MAX_LENGTH) return
  try {
    return base58.decode(value)
  } catch {
    return
  }
}

export const decodeBase58Check = (value: string): Uint8Array | undefined => {
  if (!value || value.length > BASE58_MAX_LENGTH) return
  try {
    return base58check.decode(value)
  } catch {
    return
  }
}

export const encodeBase58Check = (payload: Uint8Array): string => base58check.encode(payload)

export const startsWithBytes = (bytes: Uint8Array, prefix: readonly number[]): boolean =>
  prefix.every((byte, index) => bytes[index] === byte)

type Bech32Variant = 'bech32' | 'bech32m'

type Bech32Decoded = {
  variant: Bech32Variant
  prefix: string
  words: number[]
}

const BECH32_LIMIT = 90

export const decodeBech32 = (value: string): Bech32Decoded | undefined => {
  const decodedBech32 = bech32.decodeUnsafe(value, BECH32_LIMIT)
  if (decodedBech32) return { variant: 'bech32', ...decodedBech32 }

  const decodedBech32m = bech32m.decodeUnsafe(value, BECH32_LIMIT)
  if (decodedBech32m) return { variant: 'bech32m', ...decodedBech32m }
}

// Undefined when the words carry excess or non-zero padding bits
export const wordsToBytes = (words: number[]): Uint8Array | undefined =>
  bech32.fromWordsUnsafe(words) || undefined
