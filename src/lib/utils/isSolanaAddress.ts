import { isValidAddress } from '@shapeshiftoss/address-validation'
import { solanaChainId } from '@shapeshiftoss/caip'

export const isSolanaAddress = (contractAddress: string) =>
  isValidAddress(solanaChainId, contractAddress)
