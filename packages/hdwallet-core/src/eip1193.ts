import { errorCodes, ethErrors, serializeError } from 'eth-rpc-errors'

import type { AddEthereumChainParameter } from './ethereum'

const UNRECOGNIZED_CHAIN_ERROR_CODE = 4902

export type Eip1193Provider = {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>
}

export type ProviderError = { code: number; message: string }

export const unwrapProviderError = (error: unknown): ProviderError => {
  const serializedError = serializeError(error)
  const originalError = (
    serializedError.data as { originalError?: { code?: unknown; message?: unknown } } | undefined
  )?.originalError
  const code = typeof originalError?.code === 'number' ? originalError.code : serializedError.code
  // A shallow-copied Error loses its non-enumerable message, so fall back to the serialized one
  const message =
    typeof originalError?.message === 'string' ? originalError.message : serializedError.message
  return { code, message }
}

const toSwitchChainError = (providerError: ProviderError) =>
  providerError.code === errorCodes.provider.userRejectedRequest
    ? ethErrors.provider.userRejectedRequest()
    : providerError

export async function addEthereumChain(
  provider: Eip1193Provider,
  params: AddEthereumChainParameter,
): Promise<void> {
  await provider.request({ method: 'wallet_addEthereumChain', params: [params] })
}

export async function switchEthereumChain(
  provider: Eip1193Provider,
  params: AddEthereumChainParameter,
): Promise<void> {
  try {
    await provider.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: params.chainId }],
    })
  } catch (switchError) {
    const providerSwitchError = unwrapProviderError(switchError)
    const isChainMissing =
      providerSwitchError.code === UNRECOGNIZED_CHAIN_ERROR_CODE ||
      providerSwitchError.code === errorCodes.rpc.internal
    if (!isChainMissing) throw toSwitchChainError(providerSwitchError)

    try {
      await addEthereumChain(provider, params)
    } catch (addChainError) {
      const providerAddChainError = unwrapProviderError(addChainError)
      // MetaMask throws this after successfully adding the chain: https://github.com/shapeshift/web/issues/9301#issuecomment-2790459115
      const isAddedDespiteError =
        providerAddChainError.code === errorCodes.rpc.internal &&
        providerAddChainError.message.includes('is not a function')
      if (isAddedDespiteError) return
      throw toSwitchChainError(providerAddChainError)
    }
  }
}
