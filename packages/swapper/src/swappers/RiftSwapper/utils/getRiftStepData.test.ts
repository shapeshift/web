import { describe, expect, it, vi } from 'vitest'

import type { GetTradeQuoteInput, SwapperDeps } from '../../../types'
import { BTC, ETH_ARBITRUM, USDC_ARBITRUM } from '../../../utils/test-data/assets'
import { getRiftStepData } from './getRiftStepData'

// The override path reads live chain state, so resolve to no override and hit the mocked adapter
vi.mock('../../../utils/evm/stateOverride', async importOriginal => ({
  ...(await importOriginal<object>()),
  getMinimalStateOverride: vi.fn().mockResolvedValue(undefined),
}))

const EVM_DEPOSIT_ADDRESS = '0xaa3d61dc4516607ca15462def30c2e4bc5376b3f'
const BTC_DEPOSIT_ADDRESS = 'bc1qcdvphlf88n669qpq295027cea7xs82qw72562l'
const FROM = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'

const evmDeps = {
  assertGetEvmChainAdapter: () => ({
    getGasFeeData: () =>
      Promise.resolve({
        average: { gasPrice: '1000000000', maxFeePerGas: '0', maxPriorityFeePerGas: '0' },
      }),
    getFeeData: () =>
      Promise.resolve({
        average: { chainSpecific: { gasLimit: '50000', gasPrice: '1000000000' } },
      }),
  }),
} as unknown as SwapperDeps

const utxoDeps = {
  assertGetUtxoChainAdapter: () => ({
    getFeeData: () => Promise.resolve({ fast: { txFee: '1410' } }),
  }),
} as unknown as SwapperDeps

const evmInput = { supportsEIP1559: false } as unknown as GetTradeQuoteInput
const utxoInput = { xpub: 'zpub' } as unknown as GetTradeQuoteInput

describe('getRiftStepData', () => {
  it('sends native ETH straight to the deposit address', async () => {
    const actual = await getRiftStepData({
      type: 'quote',
      input: evmInput,
      deps: evmDeps,
      sellAsset: ETH_ARBITRUM,
      sellAmountCryptoBaseUnit: '30000000000000000',
      depositAddress: EVM_DEPOSIT_ADDRESS,
      from: FROM,
    })

    expect(actual.unwrap().transactionData).toMatchObject({
      type: 'evm',
      chainId: 42161,
      to: EVM_DEPOSIT_ADDRESS,
      data: '0x',
      value: '30000000000000000',
    })
  })

  it('transfers tokens to the deposit address through the token contract', async () => {
    const actual = await getRiftStepData({
      type: 'quote',
      input: evmInput,
      deps: evmDeps,
      sellAsset: USDC_ARBITRUM,
      sellAmountCryptoBaseUnit: '100000000',
      depositAddress: EVM_DEPOSIT_ADDRESS,
      from: FROM,
    })

    expect(actual.unwrap().transactionData).toMatchObject({
      type: 'evm',
      chainId: 42161,
      to: '0xaf88d065e77c8cc2239327c5edb3a432268e5831',
      // transfer(depositAddress, 100000000)
      data: '0xa9059cbb000000000000000000000000aa3d61dc4516607ca15462def30c2e4bc5376b3f0000000000000000000000000000000000000000000000000000000005f5e100',
      value: '0',
    })
  })

  it('returns an error when the deposit address is invalid', async () => {
    const actual = await getRiftStepData({
      type: 'quote',
      input: evmInput,
      deps: evmDeps,
      sellAsset: USDC_ARBITRUM,
      sellAmountCryptoBaseUnit: '100000000',
      depositAddress: 'invalid',
      from: FROM,
    })

    expect(actual.isErr()).toBe(true)
  })

  it('sends BTC to the deposit address with no memo', async () => {
    const actual = await getRiftStepData({
      type: 'quote',
      input: utxoInput,
      deps: utxoDeps,
      sellAsset: BTC,
      sellAmountCryptoBaseUnit: '170000000',
      depositAddress: BTC_DEPOSIT_ADDRESS,
      from: 'bc1qsender',
    })

    expect(actual.unwrap()).toEqual({
      networkFeeCryptoBaseUnit: '1410',
      transactionData: { type: 'utxo', to: BTC_DEPOSIT_ADDRESS, value: '170000000' },
    })
  })
})
