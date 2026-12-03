import { baseChainId, ethChainId, solanaChainId } from '@shapeshiftoss/caip'
import type { SessionTypes } from '@walletconnect/types'
import { BaseError, ExecutionRevertedError, HttpRequestError, InsufficientFundsError } from 'viem'
import { describe, expect, it } from 'vitest'

import {
  extractConnectedAccounts,
  getChainIdFromDomain,
  getGasEstimateFailure,
  getRecommendedGasLimit,
  getTypedDataDomainChainStatus,
  isMethodPermittedForAccount,
  parseTypedDataChainReference,
} from './utils'

const SOLANA_ADDRESS = '7EcDhSYGxXyscszYEp35KHN8vvw3svAuLKTzXwCFLtV'
const ETH_ACCOUNT_ID = 'eip155:1:0xa44c286ba83bb771cd0107b2c1df678435bd1535'
const LEGACY_SOLANA_ACCOUNT_ID = `solana:4sGjMW1sUnHzSxGspuhpqLDx6wiyjNtZ:${SOLANA_ADDRESS}`
const UNSUPPORTED_ACCOUNT_ID = 'eip155:999999:0xabc'

const session: Pick<SessionTypes.Struct, 'namespaces'> = {
  namespaces: {
    solana: {
      accounts: [LEGACY_SOLANA_ACCOUNT_ID],
      chains: ['solana:4sGjMW1sUnHzSxGspuhpqLDx6wiyjNtZ'],
      methods: [],
      events: [],
    },
    eip155: {
      accounts: [ETH_ACCOUNT_ID, UNSUPPORTED_ACCOUNT_ID],
      chains: ['eip155:1', 'eip155:999999'],
      methods: [],
      events: [],
    },
  },
}

describe('extractConnectedAccounts', () => {
  it('keeps supported accounts and rewrites a superseded Solana mainnet id', () => {
    expect(extractConnectedAccounts(session)).toEqual([
      `${solanaChainId}:${SOLANA_ADDRESS}`,
      ETH_ACCOUNT_ID,
    ])
  })
})

describe('isMethodPermittedForAccount', () => {
  const checksummedSession: Pick<SessionTypes.Struct, 'namespaces'> = {
    namespaces: {
      eip155: {
        accounts: ['eip155:8453:0xA44C286BA83Bb771cd0107B2c1Df678435Bd1535'],
        chains: ['eip155:8453'],
        methods: ['personal_sign'],
        events: [],
      },
    },
  }
  const accountId = 'eip155:8453:0xa44c286ba83bb771cd0107b2c1df678435bd1535'

  it('matches a checksummed session account to its lowercased account id', () => {
    expect(isMethodPermittedForAccount(checksummedSession, 'personal_sign', accountId)).toBe(true)
  })

  it('rejects a method the session does not permit', () => {
    expect(isMethodPermittedForAccount(checksummedSession, 'eth_sendTransaction', accountId)).toBe(
      false,
    )
  })

  it('rejects an account outside the session', () => {
    expect(
      isMethodPermittedForAccount(
        checksummedSession,
        'personal_sign',
        'eip155:1:0xa44c286ba83bb771cd0107b2c1df678435bd1535',
      ),
    ).toBe(false)
  })
})

describe('getRecommendedGasLimit', () => {
  it('raises an under-estimated dApp gas limit to the buffered estimate', () => {
    expect(getRecommendedGasLimit('123716', '99358')).toBe('148460')
  })

  it('keeps a dApp gas limit that covers the estimate', () => {
    expect(getRecommendedGasLimit('95000', '100000')).toBe('100000')
    expect(getRecommendedGasLimit('100000', '100000')).toBe('100000')
  })

  it('falls back to the dApp gas limit without an estimate', () => {
    expect(getRecommendedGasLimit(undefined, '99358')).toBe('99358')
  })

  it('ignores a zero dApp gas limit', () => {
    expect(getRecommendedGasLimit(undefined, '0')).toBe(undefined)
    expect(getRecommendedGasLimit('82798', '0')).toBe('99358')
  })

  it('uses the buffered estimate without a dApp gas limit', () => {
    expect(getRecommendedGasLimit('82798', undefined)).toBe('99358')
  })
})

describe('getGasEstimateFailure', () => {
  const estimateError = (cause: BaseError) => new BaseError('Estimate gas failed', { cause })
  const reverted = (details: string) =>
    estimateError(new ExecutionRevertedError({ cause: new BaseError('RPC error', { details }) }))

  it('returns the contract revert reason', () => {
    expect(
      getGasEstimateFailure(reverted('execution reverted: ERC20: insufficient allowance')),
    ).toEqual({ type: 'revert', reason: 'ERC20: insufficient allowance' })
  })

  it('omits the reason when the node gives none', () => {
    expect(getGasEstimateFailure(reverted('execution reverted'))).toEqual({
      type: 'revert',
      reason: undefined,
    })
    expect(getGasEstimateFailure(reverted('gas required exceeds allowance (0)'))).toEqual({
      type: 'revert',
      reason: undefined,
    })
    expect(getGasEstimateFailure(reverted('execution reverted: 0x08c379a0000000'))).toEqual({
      type: 'revert',
      reason: undefined,
    })
  })

  it('flags insufficient funds', () => {
    expect(getGasEstimateFailure(estimateError(new InsufficientFundsError()))).toEqual({
      type: 'insufficientFunds',
    })
    expect(
      getGasEstimateFailure(
        estimateError(new BaseError('RPC error', { details: 'EVM error: OutOfFunds' })),
      ),
    ).toEqual({ type: 'insufficientFunds' })
  })

  it('ignores estimation outages', () => {
    expect(getGasEstimateFailure(new HttpRequestError({ url: 'https://rpc.example' }))).toBe(
      undefined,
    )
    expect(getGasEstimateFailure(new Error('unchained unavailable'))).toBe(undefined)
    expect(getGasEstimateFailure(null)).toBe(undefined)
  })
})

describe('typed data domain chainId', () => {
  const typedData = (chainId?: unknown) => ({
    types: {
      EIP712Domain: [
        { name: 'name', type: 'string' },
        ...(chainId === undefined ? [] : [{ name: 'chainId', type: 'uint256' }]),
      ],
      Mail: [{ name: 'contents', type: 'string' }],
    },
    primaryType: 'Mail',
    domain: chainId === undefined ? { name: 'Test' } : { name: 'Test', chainId },
    message: { contents: 'hi' },
  })

  it('parses domain chainId the way EIP-712 encoders do', () => {
    expect(parseTypedDataChainReference(1)).toBe('1')
    expect(parseTypedDataChainReference('0x1')).toBe('1')
    expect(parseTypedDataChainReference('01')).toBe('1')
    expect(parseTypedDataChainReference(' 1')).toBe('1')
    expect(parseTypedDataChainReference('0x2105')).toBe('8453')
    expect(parseTypedDataChainReference(0)).toBe(undefined)
    expect(parseTypedDataChainReference('')).toBe(undefined)
    expect(parseTypedDataChainReference('-1')).toBe(undefined)
    expect(parseTypedDataChainReference('1.5')).toBe(undefined)
    expect(parseTypedDataChainReference({})).toBe(undefined)
  })

  it('resolves hex and padded chainIds to the supported chain', () => {
    expect(getChainIdFromDomain(JSON.stringify(typedData('0x1')))).toBe(ethChainId)
    expect(getChainIdFromDomain(JSON.stringify(typedData(' 1')))).toBe(ethChainId)
    expect(getChainIdFromDomain(JSON.stringify(typedData('0x2105')))).toBe(baseChainId)
    expect(getChainIdFromDomain(JSON.stringify(typedData(11155111)))).toBe(undefined)
  })

  it('matches the request chain in any encoding', () => {
    expect(getTypedDataDomainChainStatus(typedData(1), ethChainId).status).toBe('match')
    expect(getTypedDataDomainChainStatus(typedData('0x1'), ethChainId).status).toBe('match')
    expect(getTypedDataDomainChainStatus(typedData('01'), ethChainId).status).toBe('match')
  })

  it('flags a domain bound to another chain', () => {
    expect(getTypedDataDomainChainStatus(typedData('0x2105'), ethChainId).status).toBe('mismatch')
    expect(getTypedDataDomainChainStatus(typedData(8453), ethChainId).status).toBe('mismatch')
    expect(getTypedDataDomainChainStatus(typedData(11155111), ethChainId).status).toBe('mismatch')
    expect(getTypedDataDomainChainStatus(typedData('garbage'), ethChainId).status).toBe('mismatch')
  })

  it('reports a domain without chainId as missing', () => {
    expect(getTypedDataDomainChainStatus(typedData(), ethChainId).status).toBe('missing')
  })

  it('treats a chainId the domain type does not declare as unbound', () => {
    const undeclared = { ...typedData(), domain: { name: 'Test', chainId: 8453 } }
    expect(getTypedDataDomainChainStatus(undeclared, ethChainId).status).toBe('missing')
    expect(getChainIdFromDomain(JSON.stringify(undeclared))).toBe(undefined)
  })

  it('checks domain.chainId when there is no EIP712Domain type to infer from', () => {
    const { EIP712Domain: _, ...types } = typedData(1).types
    expect(getTypedDataDomainChainStatus({ ...typedData(1), types }, ethChainId).status).toBe(
      'match',
    )
    expect(getTypedDataDomainChainStatus({ ...typedData(8453), types }, ethChainId).status).toBe(
      'mismatch',
    )
  })

  it('flags a chainId declared with a non-uint type', () => {
    const data = typedData('0x1')
    const types = {
      ...data.types,
      EIP712Domain: [
        { name: 'name', type: 'string' },
        { name: 'chainId', type: 'string' },
      ],
    }
    expect(getTypedDataDomainChainStatus({ ...data, types }, ethChainId).status).toBe('mismatch')
  })

  it('flags an object chainId without throwing', () => {
    expect(getTypedDataDomainChainStatus(typedData({ toString: null }), ethChainId).status).toBe(
      'mismatch',
    )
  })
})
