import type { Swapper } from '../../types'
import { executeEvmTransaction } from '../../utils'

export const riftSwapper: Swapper = {
  executeEvmTransaction,
  executeUtxoTransaction: (txToSign, { signAndBroadcastTransaction }) => {
    return signAndBroadcastTransaction(txToSign)
  },
}
