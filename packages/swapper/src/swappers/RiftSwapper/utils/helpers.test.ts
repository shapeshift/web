import {
  arbitrumAssetId,
  bscAssetId,
  btcAssetId,
  polygonAssetId,
  usdcOnArbitrumOneAssetId,
} from '@shapeshiftoss/caip'
import { KnownChainIds } from '@shapeshiftoss/types'
import { TxStatus } from '@shapeshiftoss/unchained-client'
import { DAO_TREASURY_BASE, DAO_TREASURY_BITCOIN } from '@shapeshiftoss/utils'
import { describe, expect, it } from 'vitest'

import { TradeQuoteError } from '../../../types'
import type { RiftDeliveryStep, RiftOrderResponse, RiftQuoteResponse } from '../types'
import { getRiftDelivery, getRiftFeeParams, getRiftTradeStatus, toRiftAsset } from './helpers'

const DELIVERY: RiftDeliveryStep = {
  type: 'delivery',
  amount_in: '6070142639',
  execution_cost: '29342',
  integrator_fee: '36420679',
  amount_out: '6033692618',
}

const QUOTE: RiftQuoteResponse = {
  id: '01a21844-b402-7612-b676-6d4139c2bc8f',
  from: 'bitcoin.btc',
  to: 'evm:8453.0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
  amount_in: '10000000',
  estimated_amount_out: '6033692618',
  estimated_execution_cost: '29342',
  route: [
    {
      type: 'venue',
      venue: 'rift_otc',
      from: 'bitcoin.btc',
      to: 'evm:8453.0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf',
      amount_in: '10000000',
      amount_out: '9995966',
    },
    DELIVERY,
  ],
  expires_at: '2026-11-26T14:41:25.442967Z',
  integrator_fee_bps: 60,
  integrator_fee_recipient: DAO_TREASURY_BASE.toLowerCase(),
}

const ORDER: RiftOrderResponse = {
  id: '01a21845-41e9-7a32-a449-82e90941ab9c',
  quote_id: '01a21844-feb2-7c73-be0e-0a4595d1f287',
  from: 'bitcoin.btc',
  to: 'evm:8453.0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
  quoted_amount_in: '170000000',
  amount_out: null,
  deposit_address: 'bc1qcdvphlf88n669qpq295027cea7xs82qw72562l',
  deposit_tx: null,
  payout_tx: null,
  to_address: DAO_TREASURY_BASE.toLowerCase(),
  refund_address: DAO_TREASURY_BITCOIN,
  integrator_fee_bps: 60,
  integrator_fee_recipient: DAO_TREASURY_BASE.toLowerCase(),
  integrator_fee: null,
  integrator_fee_tx: null,
  status: 'awaiting_deposit',
  deposit_deadline: '2026-12-03T14:32:01.734800Z',
  created_at: '2026-11-26T14:32:01.734800Z',
}

const DEPOSIT_TX = 'a551cbbd63eb73e47f4fa356cba1cde24db23702c7490de67d19266d714d763c'
const PAYOUT_TX = '0x9626b0f92d41d6cac47e30e50c95c49ec90b5b8ccd19c83c2b680ef28d6fecdf'

describe('toRiftAsset', () => {
  it('maps each native gas coin to its own Rift asset, not bridged WETH', () => {
    expect(toRiftAsset(KnownChainIds.ArbitrumMainnet, arbitrumAssetId)).toBe('evm:42161.eth')
    expect(toRiftAsset(KnownChainIds.BnbSmartChainMainnet, bscAssetId)).toBe('evm:56.bnb')
    expect(toRiftAsset(KnownChainIds.PolygonMainnet, polygonAssetId)).toBe('evm:137.pol')
    expect(toRiftAsset(KnownChainIds.BitcoinMainnet, btcAssetId)).toBe('bitcoin.btc')
  })

  it('maps a token to its contract on its chain', () => {
    expect(toRiftAsset(KnownChainIds.ArbitrumMainnet, usdcOnArbitrumOneAssetId)).toBe(
      'evm:42161.0xaf88d065e77c8cc2239327c5edb3a432268e5831',
    )
  })
})

describe('getRiftFeeParams', () => {
  it('omits the fee for a fee-free swap', () => {
    expect(
      getRiftFeeParams({ affiliateBps: '0', buyChainId: KnownChainIds.BaseMainnet }).unwrap(),
    ).toBeUndefined()
  })

  it('pays the integer bps to the buy chain treasury', () => {
    expect(
      getRiftFeeParams({ affiliateBps: '60', buyChainId: KnownChainIds.BaseMainnet }).unwrap(),
    ).toEqual({ integrator_fee_bps: 60, integrator_fee_recipient: DAO_TREASURY_BASE })

    expect(
      getRiftFeeParams({ affiliateBps: '60', buyChainId: KnownChainIds.BitcoinMainnet }).unwrap(),
    ).toEqual({ integrator_fee_bps: 60, integrator_fee_recipient: DAO_TREASURY_BITCOIN })
  })

  it('rejects a fee above the Rift maximum', () => {
    expect(
      getRiftFeeParams({ affiliateBps: '1001', buyChainId: KnownChainIds.BaseMainnet }).unwrapErr()
        .code,
    ).toBe(TradeQuoteError.UnsupportedTradePair)
  })
})

describe('getRiftDelivery', () => {
  const feeParams = { integrator_fee_bps: 60, integrator_fee_recipient: DAO_TREASURY_BASE }
  const zeroFeeQuote: RiftQuoteResponse = {
    ...QUOTE,
    route: [{ ...DELIVERY, integrator_fee: '0' }],
  }

  it('returns the delivery step', () => {
    expect(getRiftDelivery({ quote: QUOTE, feeParams }).unwrap()).toBe(DELIVERY)
  })

  it('rejects a quote that dropped the requested fee', () => {
    expect(getRiftDelivery({ quote: zeroFeeQuote, feeParams }).unwrapErr().code).toBe(
      TradeQuoteError.SellAmountBelowMinimum,
    )
  })

  it('accepts a zero fee when no fee was requested', () => {
    expect(getRiftDelivery({ quote: zeroFeeQuote, feeParams: undefined }).isOk()).toBe(true)
  })
})

describe('getRiftTradeStatus', () => {
  it('confirms a delivered order with the payout tx and amount', () => {
    expect(
      getRiftTradeStatus({
        ...ORDER,
        status: 'delivered',
        deposit_tx: DEPOSIT_TX,
        payout_tx: PAYOUT_TX,
        amount_out: '102549838565',
      }),
    ).toEqual({
      status: TxStatus.Confirmed,
      buyTxHash: PAYOUT_TX,
      sellTxHash: DEPOSIT_TX,
      swapperTxId: ORDER.id,
      swapperTxLink: `https://www.rift.trade/transactions/${ORDER.id}`,
      message: undefined,
      actualBuyAmountCryptoBaseUnit: '102549838565',
    })
  })

  it('fails a refunded order without reporting the refund as the buy', () => {
    const status = getRiftTradeStatus({
      ...ORDER,
      status: 'refunded',
      deposit_tx: DEPOSIT_TX,
      payout_tx: PAYOUT_TX,
      amount_out: '169000000',
    })

    expect(status.status).toBe(TxStatus.Failed)
    expect(status.buyTxHash).toBeUndefined()
    expect(status.actualBuyAmountCryptoBaseUnit).toBeUndefined()
  })

  it.each([
    ['awaiting_deposit', TxStatus.Pending],
    ['funded', TxStatus.Pending],
    ['executing', TxStatus.Pending],
    ['underfunded', TxStatus.Pending],
    ['expired', TxStatus.Failed],
    ['frozen', TxStatus.Failed],
  ] as const)('maps %s to %s', (status, txStatus) => {
    expect(getRiftTradeStatus({ ...ORDER, status }).status).toBe(txStatus)
  })
})
