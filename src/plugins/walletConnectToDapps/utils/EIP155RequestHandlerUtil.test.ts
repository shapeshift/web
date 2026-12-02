import { ethChainId } from '@shapeshiftoss/caip'
import type { EvmChainAdapter } from '@shapeshiftoss/chain-adapters'
import type { HDWallet } from '@shapeshiftoss/hdwallet-core'
import type { AccountMetadata } from '@shapeshiftoss/types'
import { describe, expect, it, vi } from 'vitest'

import { approveEIP155Request } from './EIP155RequestHandlerUtil'

import type { SupportedSessionRequest } from '@/plugins/walletConnectToDapps/types'
import { EIP155_SigningMethod } from '@/plugins/walletConnectToDapps/types'

const ADDRESS = '0xa44c286ba83bb771cd0107b2c1df678435bd1535'

const typedData = (chainId?: unknown, declareChainId = true) => ({
  types: {
    EIP712Domain: [
      { name: 'name', type: 'string' },
      ...(declareChainId ? [{ name: 'chainId', type: 'uint256' }] : []),
    ],
    Mail: [{ name: 'contents', type: 'string' }],
  },
  primaryType: 'Mail',
  domain: chainId === undefined ? { name: 'Test' } : { name: 'Test', chainId },
  message: { contents: 'hi' },
})

const signTypedData = (chainId?: unknown, declareChainId = true) => {
  const ethSignTypedData = vi.fn().mockResolvedValue({ address: ADDRESS, signature: '0xsig' })
  const promise = approveEIP155Request({
    requestEvent: {
      id: 1,
      topic: 'topic',
      params: {
        chainId: ethChainId,
        request: {
          method: EIP155_SigningMethod.ETH_SIGN_TYPED_DATA_V4,
          params: [ADDRESS, JSON.stringify(typedData(chainId, declareChainId))],
        },
      },
    } as unknown as SupportedSessionRequest,
    assertRequestAuthorized: () => {},
    wallet: { ethSignTypedData } as unknown as HDWallet,
    chainAdapter: {
      getBip44Params: () => ({ purpose: 44, coinType: 60, accountNumber: 0 }),
      getAddress: () => Promise.resolve(ADDRESS),
    } as unknown as EvmChainAdapter,
    accountMetadata: {
      bip44Params: { purpose: 44, coinType: 60, accountNumber: 0 },
    } as AccountMetadata,
    accountId: `${ethChainId}:${ADDRESS}`,
  })
  return { promise, ethSignTypedData }
}

describe('approveEIP155Request typed data domain chainId', () => {
  it('signs hex and padded forms of the request chain as the numeric chain id', async () => {
    for (const chainId of [1, '1', '0x1', '01', ' 1']) {
      const { promise, ethSignTypedData } = signTypedData(chainId)
      await promise
      expect(ethSignTypedData.mock.calls[0][0].typedData.domain.chainId).toBe(1)
    }
  })

  it('refuses a domain bound to another chain', async () => {
    for (const chainId of ['0x2105', 8453, '0xa4b1', 11155111, 'garbage']) {
      const { promise, ethSignTypedData } = signTypedData(chainId)
      await expect(promise).rejects.toThrow('typed data domain chainId does not match request')
      expect(ethSignTypedData).not.toHaveBeenCalled()
    }
  })

  it('signs a domain without chainId unchanged', async () => {
    const { promise, ethSignTypedData } = signTypedData()
    await promise
    expect(ethSignTypedData.mock.calls[0][0].typedData.domain).toEqual({ name: 'Test' })
  })

  it('signs a chainId the domain type does not declare unchanged', async () => {
    const { promise, ethSignTypedData } = signTypedData(8453, false)
    await promise
    expect(ethSignTypedData.mock.calls[0][0].typedData.domain).toEqual({
      name: 'Test',
      chainId: 8453,
    })
  })
})
