import { decodeBase58 } from './encoding'

// Any 32-byte key, including off-curve program derived addresses
export const isValidSolanaAddress = (address: string): boolean =>
  decodeBase58(address)?.length === 32
