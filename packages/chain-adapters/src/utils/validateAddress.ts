import { isValidAddress } from '@shapeshiftoss/address-validation'
import type { ChainId } from '@shapeshiftoss/caip'

import type { ValidAddressResult } from '../types'
import { ValidAddressResultType } from '../types'

export const validateAddress = (chainId: ChainId, address: string): Promise<ValidAddressResult> =>
  Promise.resolve(
    isValidAddress(chainId, address)
      ? { valid: true, result: ValidAddressResultType.Valid }
      : { valid: false, result: ValidAddressResultType.Invalid },
  )
