import { isValidAddress } from '@shapeshiftoss/address-validation'

import type { ValidateAddressArgs, ValidateAddressByChainId, ValidateAddressReturn } from './types'

import { getChainAdapterManager } from '@/context/PluginProvider/chainAdapterSingleton'

export const validateAddress: ValidateAddressByChainId = ({
  chainId,
  maybeAddress,
}: ValidateAddressArgs): Promise<ValidateAddressReturn> =>
  Promise.resolve(getChainAdapterManager().has(chainId) && isValidAddress(chainId, maybeAddress))
