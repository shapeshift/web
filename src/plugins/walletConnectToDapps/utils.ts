import type { AccountId, ChainId, ChainReference } from '@shapeshiftoss/caip'
import {
  CHAIN_NAMESPACE,
  fromAccountId,
  fromChainId,
  toAccountId,
  toChainId,
} from '@shapeshiftoss/caip'
import type { SessionTypes } from '@walletconnect/types'
import BigNumber from 'bignumber.js'
import {
  BaseError,
  ExecutionRevertedError,
  hexToBigInt,
  hexToString,
  InsufficientFundsError,
  isAddress,
  isHex,
  validateTypedData,
} from 'viem'

import { bnOrZero } from '@/lib/bignumber/bignumber'
import { isSome } from '@/lib/utils'
import type { WalletConnectState } from '@/plugins/walletConnectToDapps/types'

/**
 * Converts hex to utf8 string if it is valid bytes
 */
export const maybeConvertHexEncodedMessageToUtf8 = (value: string) => {
  try {
    return isHex(value) ? hexToString(value) : value
  } catch (e) {
    // use raw hex string if unable to convert to utf8 (ex. keccak256)
    return value
  }
}

/**
 * Coerces a hex- or decimal-encoded string into a base-10 number string.
 * Returns undefined for empty or invalid input.
 */
export const toNumberString = (value: string | undefined): string | undefined => {
  if (!value) return undefined
  try {
    return (isHex(value) ? hexToBigInt(value) : BigInt(value)).toString()
  } catch {
    return undefined
  }
}

export const getSignParamsMessage = (params: [string, string], toUtf8: boolean, method: string) => {
  const message = params[method === 'personal_sign' ? 0 : 1]
  return toUtf8 ? maybeConvertHexEncodedMessageToUtf8(message) : message
}

const toSupportedAccountId = (accountId: string): AccountId | undefined => {
  try {
    const { chainNamespace, chainReference, account } = fromAccountId(accountId as AccountId)
    return toAccountId({ chainNamespace, chainReference, account })
  } catch {
    return undefined
  }
}

export const extractConnectedAccounts = (
  session: Pick<SessionTypes.Struct, 'namespaces'>,
): AccountId[] => {
  const namespaces: SessionTypes.Namespaces = session.namespaces ?? {}
  return Object.values(namespaces)
    .flatMap(namespace => namespace.accounts ?? [])
    .map(toSupportedAccountId)
    .filter(isSome)
}

export const isMethodPermittedForAccount = (
  session: Pick<SessionTypes.Struct, 'namespaces'>,
  method: string,
  accountId: AccountId,
): boolean =>
  Object.values(session.namespaces).some(
    namespace =>
      namespace.methods.includes(method) &&
      namespace.accounts.some(account => toSupportedAccountId(account) === accountId),
  )

// Headroom on the recommended gas limit for state drift between estimation and broadcast
const GAS_LIMIT_BUFFER_MULTIPLIER = 1.2

export const getRecommendedGasLimit = (
  baseGasLimit: string | undefined,
  dappGasLimit: string | undefined,
): string | undefined => {
  const validDappGasLimit = bnOrZero(dappGasLimit).gt(0) ? dappGasLimit : undefined
  if (!baseGasLimit) return validDappGasLimit
  if (bnOrZero(validDappGasLimit).gte(baseGasLimit)) return validDappGasLimit

  return bnOrZero(baseGasLimit)
    .times(GAS_LIMIT_BUFFER_MULTIPLIER)
    .integerValue(BigNumber.ROUND_CEIL)
    .toFixed()
}

type GasEstimateFailure = { type: 'revert'; reason?: string } | { type: 'insufficientFunds' }

export const getGasEstimateFailure = (error: unknown): GasEstimateFailure | undefined => {
  if (!(error instanceof BaseError)) return

  // revm-based nodes (e.g. reth) say "OutOfFunds", which viem doesn't map to InsufficientFundsError
  const isOutOfFunds = /OutOfFunds/i.test(error.details ?? '')
  if (isOutOfFunds || error.walk(cause => cause instanceof InsufficientFundsError)) {
    return { type: 'insufficientFunds' }
  }

  const reverted = error.walk(cause => cause instanceof ExecutionRevertedError)
  if (!(reverted instanceof BaseError)) return

  const reason = (reverted.details ?? '').match(/^execution reverted:\s*(.+)$/is)?.[1]?.trim()
  return { type: 'revert', reason: reason && !isHex(reason) ? reason : undefined }
}

export const extractAllConnectedAccounts = (
  sessionsByTopic: WalletConnectState['sessionsByTopic'],
): AccountId[] => {
  return Array.from(
    new Set(
      Object.values(sessionsByTopic)
        .map(session => {
          if (!session) return undefined
          return extractConnectedAccounts(session)
        })
        .flat()
        .filter(isSome),
    ),
  )
}

export const getRequestSigner = (method: string, params: unknown): string | undefined => {
  if (method === 'personal_sign')
    return Array.isArray(params) && params.length === 2 && typeof params[1] === 'string'
      ? params[1]
      : undefined
  if (
    ['eth_sign', 'eth_signTypedData', 'eth_signTypedData_v3', 'eth_signTypedData_v4'].includes(
      method,
    )
  )
    return Array.isArray(params) && params.length === 2 && typeof params[0] === 'string'
      ? params[0]
      : undefined
  if (['eth_sendTransaction', 'eth_signTransaction'].includes(method))
    return Array.isArray(params) && params.length === 1 && typeof params[0]?.from === 'string'
      ? params[0].from
      : undefined
  if (!params || typeof params !== 'object') return undefined
  if (['cosmos_signAmino', 'cosmos_signDirect'].includes(method))
    return 'signerAddress' in params && typeof params.signerAddress === 'string'
      ? params.signerAddress
      : undefined
  if (['signMessage', 'sendTransfer', 'signPsbt'].includes(method))
    return 'account' in params && typeof params.account === 'string' ? params.account : undefined
  return undefined
}

export const getRequestAccount = (
  accountIds: AccountId[],
  method: string,
  params: unknown,
  chainId: ChainId,
): AccountId | undefined => {
  const signer = getRequestSigner(method, params)
  if (!signer) return undefined
  const isEvm = chainId.startsWith('eip155:')
  if (isEvm && !isAddress(signer, { strict: false })) return undefined
  const matches = Array.from(new Set(accountIds)).filter(accountId => {
    const { chainId: accountChain, account } = fromAccountId(accountId)
    return (
      accountChain === chainId &&
      (isEvm ? account.toLowerCase() === signer.toLowerCase() : account === signer)
    )
  })
  return matches.length === 1 ? matches[0] : undefined
}

// EIP-712 encoders read domain.chainId as a uint256, so "0x1", "01" and " 1" all sign for chain 1.
// Parse it the same way, so we compare and display the chain the signature is actually valid on.
export const parseTypedDataChainReference = (chainId: unknown): string | undefined => {
  if (typeof chainId !== 'number' && typeof chainId !== 'string' && typeof chainId !== 'bigint')
    return undefined
  try {
    const value = BigInt(chainId)
    return value > 0n ? value.toString() : undefined
  } catch {
    return undefined
  }
}

type TypedDataLike = {
  types?: Record<string, { name?: unknown; type?: unknown }[] | undefined>
  domain?: { chainId?: unknown }
}

// domain.chainId only binds the signature when the domain type declares it. Without an
// EIP712Domain type, signers that infer one from the domain object (viem, eth-sig-util) include it.
const getSignedDomainChainId = (
  typedData: unknown,
): { value: unknown; type: unknown } | undefined => {
  const { types, domain } = (typedData ?? {}) as TypedDataLike
  const value = domain?.chainId
  if (value === undefined || value === null) return undefined

  const domainTypes = types?.EIP712Domain
  if (!Array.isArray(domainTypes)) return { value, type: 'uint256' }

  const field = domainTypes.find(field => field?.name === 'chainId')
  return field ? { value, type: field.type } : undefined
}

const isUintType = (type: unknown): boolean => typeof type === 'string' && /^uint\d*$/.test(type)

export type TypedDataDomainChainStatus =
  | { status: 'match' }
  | { status: 'missing' }
  | { status: 'mismatch'; domainChainId: unknown }

// A typed-data domain must either be bound to the request chain or not bound to any chain.
// Anything else (hex for another chain, an unsupported chain, a non-uint chainId) is rejected.
export const getTypedDataDomainChainStatus = (
  typedData: unknown,
  requestChainId: ChainId,
): TypedDataDomainChainStatus => {
  const signedChainId = getSignedDomainChainId(typedData)
  if (!signedChainId) return { status: 'missing' }

  const { chainReference } = fromChainId(requestChainId)
  return isUintType(signedChainId.type) &&
    parseTypedDataChainReference(signedChainId.value) === chainReference
    ? { status: 'match' }
    : { status: 'mismatch', domainChainId: signedChainId.value }
}

export const getChainIdFromDomain = (message: string): ChainId | undefined => {
  try {
    const parsed = JSON.parse(message)
    validateTypedData(parsed)

    const signedChainId = getSignedDomainChainId(parsed)
    if (!signedChainId || !isUintType(signedChainId.type)) return undefined

    const chainReference = parseTypedDataChainReference(signedChainId.value)
    if (!chainReference) return undefined

    return toChainId({
      chainNamespace: CHAIN_NAMESPACE.Evm,
      chainReference: chainReference as ChainReference,
    })
  } catch {
    return undefined
  }
}
