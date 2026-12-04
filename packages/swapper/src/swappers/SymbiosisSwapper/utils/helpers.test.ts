import { usdtOnTronAssetId } from '@shapeshiftoss/caip'
import { TxStatus } from '@shapeshiftoss/unchained-client'
import { describe, expect, it } from 'vitest'

import { SYMBIOSIS_PARTNER_ADDRESS } from './constants'
import {
  buildSymbiosisTronCallData,
  getSymbiosisFeeAssetId,
  getSymbiosisPartnerAddress,
  getSymbiosisProtocolFees,
  getSymbiosisQuoteDeadline,
  getSymbiosisSlippageBps,
  getSymbiosisTradeStatus,
  hasSymbiosisPartnerFee,
  isTronSourceTxFailed,
} from './helpers'
import type { SymbiosisFee, SymbiosisTxResponse } from './types'
import { SymbiosisStatusCode } from './types'

const BSC_USDC_ADDRESS = '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d'
const BSC_USDC_ASSET_ID = 'eip155:56/erc20:0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d'

// The fees array of a live Arbitrum USDC -> BSC quote: one host chain sToken entry, one destination entry
const liveFees: SymbiosisFee[] = [
  {
    provider: 'symbiosis',
    description: 'Cross-chain fee',
    value: {
      symbol: 'sUSDC',
      address: '0xc317169a336b484f65B0AB4A794bBe66a7491E83',
      amount: '250000',
      chainId: 13863860,
      decimals: 6,
    },
  },
  {
    provider: 'symbiosis',
    description: 'Cross-chain fee',
    value: {
      symbol: 'USDC',
      address: BSC_USDC_ADDRESS,
      amount: '250000000000000000',
      chainId: 56,
      decimals: 18,
    },
  },
]

describe('getSymbiosisSlippageBps', () => {
  it('raises slippage below the Symbiosis minimum to 10 bps', () => {
    expect(getSymbiosisSlippageBps('0.0005')).toBe(10)
    expect(getSymbiosisSlippageBps('0')).toBe(10)
  })

  it('lowers slippage above the Symbiosis maximum to 1000 bps', () => {
    expect(getSymbiosisSlippageBps('0.25')).toBe(1000)
  })
})

describe('getSymbiosisPartnerAddress', () => {
  it('sends the partner address at the registered rate', () => {
    expect(getSymbiosisPartnerAddress('60').unwrap()).toBe(SYMBIOSIS_PARTNER_ADDRESS)
  })

  it('omits the partner address for a fee-free swap', () => {
    expect(getSymbiosisPartnerAddress('0').unwrap()).toBeUndefined()
  })

  it('rejects any other rate instead of silently dropping the fee', () => {
    expect(getSymbiosisPartnerAddress('30').isErr()).toBe(true)
    expect(getSymbiosisPartnerAddress('80').isErr()).toBe(true)
  })
})

describe('buildSymbiosisTronCallData', () => {
  const functionSelector =
    'metaRoute((bytes,bytes,address[],address,address,uint256,bool,address,bytes))'

  it('prefixes the parameters with the 4-byte selector of the signature', () => {
    const data = `0x${'00'.repeat(31)}20`

    expect(buildSymbiosisTronCallData({ functionSelector, data })).toBe(
      `0xa11b1198${'00'.repeat(31)}20`,
    )
  })
})

describe('getSymbiosisFeeAssetId', () => {
  it('maps a Tron hex address to its base58 trc20 asset id', () => {
    expect(
      getSymbiosisFeeAssetId({
        chainId: 728126428,
        address: '0xa614f803b6fd780986a42c78ec9c7f77e6ded13c',
      }),
    ).toBe(usdtOnTronAssetId)
  })
})

describe('getSymbiosisProtocolFees', () => {
  it('keeps resolvable fees and skips host chain sToken fees', () => {
    expect(getSymbiosisProtocolFees(liveFees)).toEqual({
      [BSC_USDC_ASSET_ID]: {
        amountCryptoBaseUnit: '250000000000000000',
        asset: { symbol: 'USDC', chainId: 'eip155:56', precision: 18 },
        requiresBalance: false,
      },
    })
  })

  it('sums fees charged in the same asset', () => {
    const fees = getSymbiosisProtocolFees([liveFees[1], liveFees[1]])

    expect(fees[BSC_USDC_ASSET_ID]?.amountCryptoBaseUnit).toBe('500000000000000000')
  })
})

describe('hasSymbiosisPartnerFee', () => {
  const makePartnerFee = (symbol: string, amount: string): SymbiosisFee => ({
    provider: 'symbiosis',
    description: 'Partner fee',
    value: {
      symbol,
      address: '0x81C3060Ba8E87c06a493A5549e202Ee3741a794C',
      amount,
      chainId: 1,
      decimals: 8,
    },
  })

  it('accepts a route that charges the partner fee', () => {
    expect(hasSymbiosisPartnerFee([...liveFees, makePartnerFee('sUSDC', '14992411')])).toBe(true)
  })

  it('rejects a route without a partner fee', () => {
    expect(hasSymbiosisPartnerFee(liveFees)).toBe(false)
  })

  it('rejects a route whose only partner fee is zero', () => {
    expect(hasSymbiosisPartnerFee([...liveFees, makePartnerFee('symBTC', '0')])).toBe(false)
  })
})

describe('getSymbiosisQuoteDeadline', () => {
  const btcDeposit = (expiresAt: string) =>
    ({ type: 'btc', tx: { depositAddress: 'bc1p', expiresAt } }) as const

  it('uses the deposit address expiry', () => {
    expect(getSymbiosisQuoteDeadline(btcDeposit('2026-12-04T19:54:51.311796953Z')).unwrap()).toBe(
      Date.parse('2026-12-04T19:54:51.311Z'),
    )
  })

  it('rejects a deposit address without a valid expiry', () => {
    expect(getSymbiosisQuoteDeadline(btcDeposit('')).isErr()).toBe(true)
  })

  it('sets no deadline on other routes', () => {
    const evmTx = { type: 'evm', tx: { chainId: 1, to: '0x', data: '0x' } } as const

    expect(getSymbiosisQuoteDeadline(evmTx).unwrap()).toBeUndefined()
  })
})

describe('getSymbiosisTradeStatus', () => {
  const buySymbiosisChainId = 56

  const makeResponse = (overrides: Partial<SymbiosisTxResponse>): SymbiosisTxResponse => ({
    status: { code: SymbiosisStatusCode.Success, text: 'Success' },
    txIn: { hash: '0xsell', chainId: 42161 },
    tx: { hash: '0xbuy', chainId: 56 },
    ...overrides,
  })

  it('confirms with the destination hash once the destination tx is on the buy chain', () => {
    expect(getSymbiosisTradeStatus({ response: makeResponse({}), buySymbiosisChainId })).toEqual({
      status: TxStatus.Confirmed,
      buyTxHash: '0xbuy',
      message: undefined,
    })
  })

  it('stays pending when Success describes the source transaction itself', () => {
    const response = makeResponse({ tx: { hash: '0xsell', chainId: 42161 } })

    expect(getSymbiosisTradeStatus({ response, buySymbiosisChainId })).toEqual({
      status: TxStatus.Pending,
      buyTxHash: undefined,
      message: undefined,
    })
  })

  it('names the transit token when the destination swap did not complete', () => {
    const response = makeResponse({
      transitTokenSent: {
        chainId: 56,
        address: BSC_USDC_ADDRESS,
        decimals: 18,
        symbol: 'USDC',
        amount: '250000000000000000',
      },
    })

    expect(getSymbiosisTradeStatus({ response, buySymbiosisChainId })).toEqual({
      status: TxStatus.Confirmed,
      buyTxHash: '0xbuy',
      message: 'Received 0.25 USDC instead of the buy asset',
    })
  })

  it('maps pending, stuck, reverted and not found', () => {
    const pending = makeResponse({ status: { code: SymbiosisStatusCode.Pending, text: '' } })
    const stuck = makeResponse({ status: { code: SymbiosisStatusCode.Stuck, text: '' } })
    const reverted = makeResponse({ status: { code: SymbiosisStatusCode.Reverted, text: '' } })
    const notFound = makeResponse({ status: { code: SymbiosisStatusCode.NotFound, text: '' } })

    expect(getSymbiosisTradeStatus({ response: pending, buySymbiosisChainId }).status).toBe(
      TxStatus.Pending,
    )
    expect(getSymbiosisTradeStatus({ response: stuck, buySymbiosisChainId })).toEqual({
      status: TxStatus.Pending,
      buyTxHash: undefined,
      message: 'Swap is stuck and is being reverted by Symbiosis',
    })
    expect(getSymbiosisTradeStatus({ response: reverted, buySymbiosisChainId })).toEqual({
      status: TxStatus.Failed,
      buyTxHash: undefined,
      message: 'Swap was reverted by Symbiosis',
    })
    expect(getSymbiosisTradeStatus({ response: notFound, buySymbiosisChainId }).status).toBe(
      TxStatus.Pending,
    )
  })
})

describe('isTronSourceTxFailed', () => {
  it('is true for any contract result other than SUCCESS', () => {
    expect(isTronSourceTxFailed({ ret: [{ contractRet: 'REVERT' }] })).toBe(true)
    expect(isTronSourceTxFailed({ ret: [{ contractRet: 'OUT_OF_ENERGY' }] })).toBe(true)
    expect(isTronSourceTxFailed({ ret: [{ contractRet: 'SUCCESS' }] })).toBe(false)
  })
})
