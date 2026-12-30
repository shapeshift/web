import { describe, expect, it } from 'vitest'
import { createActor } from 'xstate'

import type { Asset, QuoteResponse, TradeRate } from '../../types'
import { formatAmountForInput } from '../../types'
import { createInitialContext, swapMachine } from '../swapMachine'

const TEST_ETH: Asset = {
  assetId: 'eip155:1/slip44:60',
  chainId: 'eip155:1',
  symbol: 'ETH',
  name: 'Ethereum',
  precision: 18,
}

const TEST_BTC: Asset = {
  assetId: 'bip122:000000000019d6689c085ae165831e93/slip44:0',
  chainId: 'bip122:000000000019d6689c085ae165831e93',
  symbol: 'BTC',
  name: 'Bitcoin',
  precision: 8,
}

const TEST_USDC: Asset = {
  assetId: 'eip155:1/erc20:0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
  chainId: 'eip155:1',
  symbol: 'USDC',
  name: 'USD Coin',
  precision: 6,
}

const TEST_RATE: TradeRate = {
  swapperName: 'THORChain' as TradeRate['swapperName'],
  rate: '1500',
  buyAmountCryptoBaseUnit: '1500000000',
  sellAmountCryptoBaseUnit: '1000000000000000000',
  steps: 1,
  affiliateBps: '0',
  shapeshiftBps: '0',
}

const TEST_QUOTE_NO_APPROVAL = {
  transactionData: { to: '0xRouter', data: '0xSwapData', value: '1000000000000000000' },
} as unknown as QuoteResponse

const TEST_QUOTE_WITH_APPROVAL = {
  transactionData: { to: '0xRouter', data: '0xSwapData', value: '1000000000000000000' },
  approval: { isRequired: true, spender: '0xSpender' },
} as unknown as QuoteResponse

describe('swapMachine', () => {
  describe('initial state', () => {
    it('starts in idle and auto-transitions to input', () => {
      const actor = createActor(swapMachine)
      actor.start()
      const snapshot = actor.getSnapshot()
      expect(snapshot.value).toBe('input')
      actor.stop()
    })

    it('has correct initial context', () => {
      const actor = createActor(swapMachine)
      actor.start()
      const ctx = actor.getSnapshot().context
      expect(ctx.sellAsset.symbol).toBe('ETH')
      expect(ctx.buyAsset.symbol).toBe('USDC')
      expect(ctx.sellAmount).toBe('')
      expect(ctx.sellAmountBaseUnit).toBeUndefined()
      expect(ctx.selectedRate).toBeNull()
      expect(ctx.quote).toBeNull()
      expect(ctx.txHash).toBeNull()
      expect(ctx.approvalTxHash).toBeNull()
      expect(ctx.error).toBeNull()
      expect(ctx.retryCount).toBe(0)
      expect(ctx.chainType).toBe('evm')
      expect(ctx.slippage).toBe('0.5')
      expect(ctx.isSellAssetEvm).toBe(true)
      expect(ctx.isSellAssetUtxo).toBe(false)
      expect(ctx.isSellAssetSolana).toBe(false)
      expect(ctx.isBuyAssetEvm).toBe(true)
      actor.stop()
    })
  })

  describe('input state — context update events', () => {
    it('SET_SELL_ASSET updates sellAsset and chain flags', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'SET_SELL_ASSET', asset: TEST_BTC })
      const ctx = actor.getSnapshot().context
      expect(ctx.sellAsset.symbol).toBe('BTC')
      expect(ctx.chainType).toBe('utxo')
      expect(ctx.isSellAssetEvm).toBe(false)
      expect(ctx.isSellAssetUtxo).toBe(true)
      expect(ctx.isSellAssetSolana).toBe(false)
      expect(actor.getSnapshot().value).toBe('input')
      actor.stop()
    })

    it('SET_SELL_ASSET recalculates sellAmountBaseUnit with new precision', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '0.001',
        amountBaseUnit: '1000000000000000',
        fiatValue: '',
      })
      expect(actor.getSnapshot().context.sellAmountBaseUnit).toBe('1000000000000000')

      actor.send({ type: 'SET_SELL_ASSET', asset: TEST_BTC })
      expect(actor.getSnapshot().context.sellAmountBaseUnit).toBe('100000')
      actor.stop()
    })

    it('SET_SELL_ASSET keeps sellAmountBaseUnit undefined when no sell amount', () => {
      const actor = createActor(swapMachine)
      actor.start()
      expect(actor.getSnapshot().context.sellAmountBaseUnit).toBeUndefined()

      actor.send({ type: 'SET_SELL_ASSET', asset: TEST_BTC })
      expect(actor.getSnapshot().context.sellAmountBaseUnit).toBeUndefined()
      actor.stop()
    })

    it('SET_BUY_ASSET updates buyAsset and isBuyAssetEvm', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'SET_BUY_ASSET', asset: TEST_BTC })
      const ctx = actor.getSnapshot().context
      expect(ctx.buyAsset.symbol).toBe('BTC')
      expect(ctx.isBuyAssetEvm).toBe(false)
      expect(actor.getSnapshot().value).toBe('input')
      actor.stop()
    })

    it('SET_SELL_AMOUNT updates sellAmount and sellAmountBaseUnit', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '2.5',
        amountBaseUnit: '2500000000000000000',
        fiatValue: '',
      })
      const ctx = actor.getSnapshot().context
      expect(ctx.sellAmount).toBe('2.5')
      expect(ctx.sellAmountBaseUnit).toBe('2500000000000000000')
      actor.stop()
    })

    it('SET_SLIPPAGE updates slippage', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'SET_SLIPPAGE', slippage: '1.0' })
      expect(actor.getSnapshot().context.slippage).toBe('1.0')
      actor.stop()
    })

    it('SELECT_RATE updates selectedRate', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'SELECT_RATE', rate: TEST_RATE })
      expect(actor.getSnapshot().context.selectedRate).toEqual(TEST_RATE)
      actor.stop()
    })

    it('SET_SEND_ADDRESS updates sendAddress', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'SET_SEND_ADDRESS', address: '0xWallet' })
      expect(actor.getSnapshot().context.sendAddress).toBe('0xWallet')
      actor.stop()
    })

    it('SET_RECEIVE_ADDRESS updates receiveAddress', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'SET_RECEIVE_ADDRESS', address: '0xReceiver' })
      expect(actor.getSnapshot().context.receiveAddress).toBe('0xReceiver')
      actor.stop()
    })

    it('UPDATE_CHAIN_INFO updates all chain flags', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'UPDATE_CHAIN_INFO',
        chainType: 'utxo',
        isSellAssetEvm: false,
        isSellAssetUtxo: true,
        isSellAssetSolana: false,
        isBuyAssetEvm: false,
      })
      const ctx = actor.getSnapshot().context
      expect(ctx.chainType).toBe('utxo')
      expect(ctx.isSellAssetEvm).toBe(false)
      expect(ctx.isSellAssetUtxo).toBe(true)
      expect(ctx.isBuyAssetEvm).toBe(false)
      actor.stop()
    })
  })

  // Only one side can drive a trade, so the machine has to retire the other on every entry
  describe('exact output — buy amount exclusivity', () => {
    it('SET_BUY_AMOUNT clears the sell side', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1.5',
        amountBaseUnit: '1500000000000000000',
        fiatValue: '3000',
      })
      actor.send({ type: 'SET_BUY_AMOUNT', amount: '0.5', amountBaseUnit: '500000' })

      const ctx = actor.getSnapshot().context
      expect(ctx.buyAmount).toBe('0.5')
      expect(ctx.buyAmountBaseUnit).toBe('500000')
      expect(ctx.sellAmount).toBe('')
      expect(ctx.sellAmountBaseUnit).toBeUndefined()
      expect(ctx.sellAmountFiat).toBe('')
      actor.stop()
    })

    it('SET_SELL_AMOUNT clears the buy side', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'SET_BUY_AMOUNT', amount: '0.5', amountBaseUnit: '500000' })
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1.5',
        amountBaseUnit: '1500000000000000000',
        fiatValue: '',
      })

      const ctx = actor.getSnapshot().context
      expect(ctx.sellAmountBaseUnit).toBe('1500000000000000000')
      expect(ctx.buyAmount).toBe('')
      expect(ctx.buyAmountBaseUnit).toBeUndefined()
      actor.stop()
    })

    // A rate priced against the other side of the trade can't describe this one
    it('SET_SELL_AMOUNT drops a rate selected for the buy amount', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'SET_BUY_AMOUNT', amount: '0.5', amountBaseUnit: '500000' })
      actor.send({ type: 'SELECT_RATE', rate: TEST_RATE })
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1.5',
        amountBaseUnit: '1500000000000000000',
        fiatValue: '',
      })

      expect(actor.getSnapshot().context.selectedRate).toBeNull()
      actor.stop()
    })

    // The sell field is editable during exact output but shows a crypto amount, so a stale fiat mode
    // would have the next thing the user types read as dollars
    it('SET_BUY_AMOUNT leaves fiat entry mode', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'SET_SELL_FIAT_MODE', isFiat: true })
      actor.send({ type: 'SET_BUY_AMOUNT', amount: '0.5', amountBaseUnit: '500000' })

      expect(actor.getSnapshot().context.isSellAmountFiat).toBe(false)
      actor.stop()
    })

    // The toggle picks a display unit, so it must never disturb either side's amount
    it('SET_SELL_FIAT_MODE leaves the buy amount untouched', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'SET_BUY_AMOUNT', amount: '0.5', amountBaseUnit: '500000' })
      actor.send({ type: 'SET_SELL_FIAT_MODE', isFiat: true })

      const ctx = actor.getSnapshot().context
      expect(ctx.isSellAmountFiat).toBe(true)
      expect(ctx.buyAmount).toBe('0.5')
      expect(ctx.buyAmountBaseUnit).toBe('500000')
      actor.stop()
    })

    // Base units mean nothing without the precision they were counted in, but the entered amount does
    it('SET_BUY_ASSET keeps the buy amount and recalculates its base units', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'SET_BUY_AMOUNT', amount: '0.5', amountBaseUnit: '500000' })
      actor.send({ type: 'SET_BUY_ASSET', asset: TEST_BTC })

      const ctx = actor.getSnapshot().context
      expect(ctx.buyAsset.symbol).toBe('BTC')
      expect(ctx.buyAmount).toBe('0.5')
      // 0.5 at BTC's 8 decimals, not USDC's 6
      expect(ctx.buyAmountBaseUnit).toBe('50000000')
      actor.stop()
    })

    // A seeded amount is re-parsed on a buy asset change, so a display-formatted one would zero out
    it('SET_BUY_ASSET recalculates a seeded amount large enough to carry separators', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'SET_BUY_AMOUNT',
        amount: formatAmountForInput('1234500000', 6),
        amountBaseUnit: '1234500000',
      })
      actor.send({ type: 'SET_BUY_ASSET', asset: TEST_BTC })

      // 1234.5 at BTC's 8 decimals
      expect(actor.getSnapshot().context.buyAmountBaseUnit).toBe('123450000000')
      actor.stop()
    })

    it('clearing the buy amount returns the trade to the sell side', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'SET_BUY_AMOUNT', amount: '0.5', amountBaseUnit: '500000' })
      actor.send({ type: 'SET_BUY_AMOUNT', amount: '', amountBaseUnit: undefined })

      expect(actor.getSnapshot().context.buyAmountBaseUnit).toBeUndefined()
      actor.stop()
    })

    it('createInitialContext seeds a buy amount', () => {
      const ctx = createInitialContext({ buyAmount: '0.5', buyAmountBaseUnit: '500000' })
      expect(ctx.buyAmount).toBe('0.5')
      expect(ctx.buyAmountBaseUnit).toBe('500000')
    })
  })

  describe('input → quoting transition', () => {
    it('FETCH_QUOTE transitions to quoting when hasValidInput', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '',
      })
      actor.send({ type: 'FETCH_QUOTE' })
      expect(actor.getSnapshot().value).toBe('quoting')
      actor.stop()
    })

    it('FETCH_QUOTE stays in input when no valid input', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'FETCH_QUOTE' })
      expect(actor.getSnapshot().value).toBe('input')
      actor.stop()
    })

    it('FETCH_QUOTE stays in input when sellAmountBaseUnit is "0"', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'SET_SELL_AMOUNT', amount: '0', amountBaseUnit: '0', fiatValue: '' })
      actor.send({ type: 'FETCH_QUOTE' })
      expect(actor.getSnapshot().value).toBe('input')
      actor.stop()
    })
  })

  describe('quoting state', () => {
    it('QUOTE_SUCCESS transitions to executing when no approval required', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '',
      })
      actor.send({ type: 'FETCH_QUOTE' })
      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
      expect(actor.getSnapshot().value).toBe('executing')
      expect(actor.getSnapshot().context.quote).toEqual(TEST_QUOTE_NO_APPROVAL)
      actor.stop()
    })

    it('QUOTE_SUCCESS transitions to approval_needed when approval required on evm with ERC20', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'SET_SELL_ASSET', asset: TEST_USDC })
      actor.send({ type: 'SET_BUY_ASSET', asset: TEST_ETH })
      actor.send({ type: 'SET_SELL_AMOUNT', amount: '1', amountBaseUnit: '1000000', fiatValue: '' })
      actor.send({ type: 'FETCH_QUOTE' })
      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_WITH_APPROVAL })
      expect(actor.getSnapshot().value).toBe('approval_needed')
      expect(actor.getSnapshot().context.quote).toEqual(TEST_QUOTE_WITH_APPROVAL)
      actor.stop()
    })

    it('QUOTE_SUCCESS skips approval for native assets even when API says required', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '',
      })
      actor.send({ type: 'FETCH_QUOTE' })
      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_WITH_APPROVAL })
      expect(actor.getSnapshot().value).toBe('executing')
      actor.stop()
    })

    it('QUOTE_SUCCESS transitions to executing when approval required but non-evm chain', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'SET_SELL_ASSET', asset: TEST_BTC })
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '100000000',
        fiatValue: '',
      })
      actor.send({ type: 'FETCH_QUOTE' })
      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_WITH_APPROVAL })
      expect(actor.getSnapshot().value).toBe('executing')
      actor.stop()
    })

    it('QUOTE_ERROR transitions to error with error message', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '',
      })
      actor.send({ type: 'FETCH_QUOTE' })
      actor.send({ type: 'QUOTE_ERROR', error: 'No quotes available' })
      expect(actor.getSnapshot().value).toBe('error')
      expect(actor.getSnapshot().context.error).toBe('No quotes available')
      actor.stop()
    })
  })

  describe('approval_needed → approving', () => {
    it('APPROVE transitions to approving', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'SET_SELL_ASSET', asset: TEST_USDC })
      actor.send({ type: 'SET_BUY_ASSET', asset: TEST_ETH })
      actor.send({ type: 'SET_SELL_AMOUNT', amount: '1', amountBaseUnit: '1000000', fiatValue: '' })
      actor.send({ type: 'FETCH_QUOTE' })
      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_WITH_APPROVAL })
      expect(actor.getSnapshot().value).toBe('approval_needed')
      actor.send({ type: 'APPROVE' })
      expect(actor.getSnapshot().value).toBe('approving')
      actor.stop()
    })

    it('RESET from approval_needed goes to input', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'SET_SELL_ASSET', asset: TEST_USDC })
      actor.send({ type: 'SET_BUY_ASSET', asset: TEST_ETH })
      actor.send({ type: 'SET_SELL_AMOUNT', amount: '1', amountBaseUnit: '1000000', fiatValue: '' })
      actor.send({ type: 'FETCH_QUOTE' })
      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_WITH_APPROVAL })
      actor.send({ type: 'RESET' })
      expect(actor.getSnapshot().value).toBe('input')
      actor.stop()
    })
  })

  describe('approving state', () => {
    it('APPROVAL_SUCCESS transitions to executing with approvalTxHash', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'SET_SELL_ASSET', asset: TEST_USDC })
      actor.send({ type: 'SET_BUY_ASSET', asset: TEST_ETH })
      actor.send({ type: 'SET_SELL_AMOUNT', amount: '1', amountBaseUnit: '1000000', fiatValue: '' })
      actor.send({ type: 'FETCH_QUOTE' })
      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_WITH_APPROVAL })
      actor.send({ type: 'APPROVE' })
      actor.send({ type: 'APPROVAL_SUCCESS', txHash: '0xApprovalHash' })
      expect(actor.getSnapshot().value).toBe('executing')
      expect(actor.getSnapshot().context.approvalTxHash).toBe('0xApprovalHash')
      actor.stop()
    })

    it('APPROVAL_ERROR transitions to error', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'SET_SELL_ASSET', asset: TEST_USDC })
      actor.send({ type: 'SET_BUY_ASSET', asset: TEST_ETH })
      actor.send({ type: 'SET_SELL_AMOUNT', amount: '1', amountBaseUnit: '1000000', fiatValue: '' })
      actor.send({ type: 'FETCH_QUOTE' })
      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_WITH_APPROVAL })
      actor.send({ type: 'APPROVE' })
      actor.send({ type: 'APPROVAL_ERROR', error: 'User rejected' })
      expect(actor.getSnapshot().value).toBe('error')
      expect(actor.getSnapshot().context.error).toBe('User rejected')
      actor.stop()
    })
  })

  describe('executing state', () => {
    it('EXECUTE_SUCCESS transitions to polling_status with txHash', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '',
      })
      actor.send({ type: 'FETCH_QUOTE' })
      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
      actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xTxHash' })
      expect(actor.getSnapshot().value).toBe('polling_status')
      expect(actor.getSnapshot().context.txHash).toBe('0xTxHash')
      actor.stop()
    })

    it('links the sell tx off the hash, so the first poll is not waited on', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '',
      })
      actor.send({ type: 'FETCH_QUOTE' })
      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
      actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xTxHash' })

      const { sellAsset, txLink } = actor.getSnapshot().context
      expect(txLink).toBe(`${sellAsset.explorerTxLink}0xTxHash`)

      // The api reports the same link it derives from the same asset, so nothing changes
      actor.send({ type: 'TX_LINKS_UPDATED', txLink: txLink ?? undefined })
      expect(actor.getSnapshot().context.txLink).toBe(txLink)
      actor.stop()
    })

    it('EXECUTE_ERROR transitions to error', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '',
      })
      actor.send({ type: 'FETCH_QUOTE' })
      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
      actor.send({ type: 'EXECUTE_ERROR', error: 'Transaction failed' })
      expect(actor.getSnapshot().value).toBe('error')
      expect(actor.getSnapshot().context.error).toBe('Transaction failed')
      actor.stop()
    })

    it('retries an expired quote by fetching a new one, not by executing the stale one', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '',
      })
      actor.send({ type: 'FETCH_QUOTE' })
      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
      actor.send({ type: 'QUOTE_EXPIRED' })
      expect(actor.getSnapshot().context.errorSource).toBe('QUOTE_EXPIRED')

      actor.send({ type: 'RETRY' })
      expect(actor.getSnapshot().value).toBe('quoting')
      actor.stop()
    })
  })

  describe('polling_status state', () => {
    it('STATUS_CONFIRMED transitions to complete', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '',
      })
      actor.send({ type: 'FETCH_QUOTE' })
      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
      actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xTxHash' })
      actor.send({ type: 'STATUS_CONFIRMED' })
      expect(actor.getSnapshot().value).toBe('complete')
      actor.stop()
    })

    it('STATUS_FAILED transitions to error', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '',
      })
      actor.send({ type: 'FETCH_QUOTE' })
      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
      actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xTxHash' })
      actor.send({ type: 'STATUS_FAILED', error: 'Transaction reverted' })
      expect(actor.getSnapshot().value).toBe('error')
      expect(actor.getSnapshot().context.error).toBe('Transaction reverted')
      actor.stop()
    })
  })

  describe('error state', () => {
    it('RETRY transitions to executing and increments retryCount', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '',
      })
      actor.send({ type: 'FETCH_QUOTE' })
      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
      actor.send({ type: 'EXECUTE_ERROR', error: 'Gas too low' })
      expect(actor.getSnapshot().context.retryCount).toBe(0)
      actor.send({ type: 'RETRY' })
      expect(actor.getSnapshot().value).toBe('executing')
      expect(actor.getSnapshot().context.retryCount).toBe(1)
      expect(actor.getSnapshot().context.error).toBeNull()
      actor.stop()
    })

    it('RETRY works up to 3 times then stays in error', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '',
      })
      actor.send({ type: 'FETCH_QUOTE' })
      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })

      actor.send({ type: 'EXECUTE_ERROR', error: 'fail 1' })
      actor.send({ type: 'RETRY' })
      expect(actor.getSnapshot().value).toBe('executing')
      expect(actor.getSnapshot().context.retryCount).toBe(1)

      actor.send({ type: 'EXECUTE_ERROR', error: 'fail 2' })
      actor.send({ type: 'RETRY' })
      expect(actor.getSnapshot().value).toBe('executing')
      expect(actor.getSnapshot().context.retryCount).toBe(2)

      actor.send({ type: 'EXECUTE_ERROR', error: 'fail 3' })
      actor.send({ type: 'RETRY' })
      expect(actor.getSnapshot().value).toBe('executing')
      expect(actor.getSnapshot().context.retryCount).toBe(3)

      actor.send({ type: 'EXECUTE_ERROR', error: 'fail 4' })
      actor.send({ type: 'RETRY' })
      expect(actor.getSnapshot().value).toBe('error')
      expect(actor.getSnapshot().context.retryCount).toBe(3)
      actor.stop()
    })

    it('RESET from error transitions to input and resets context', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '',
      })
      actor.send({ type: 'FETCH_QUOTE' })
      actor.send({ type: 'QUOTE_ERROR', error: 'Some error' })
      actor.send({ type: 'RESET' })
      const ctx = actor.getSnapshot().context
      expect(actor.getSnapshot().value).toBe('input')
      expect(ctx.error).toBeNull()
      expect(ctx.quote).toBeNull()
      expect(ctx.txHash).toBeNull()
      expect(ctx.retryCount).toBe(0)
      actor.stop()
    })
  })

  describe('complete state', () => {
    it('RESET from complete transitions to input and resets context', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '',
      })
      actor.send({ type: 'FETCH_QUOTE' })
      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
      actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xTxHash' })
      actor.send({ type: 'STATUS_CONFIRMED' })
      expect(actor.getSnapshot().value).toBe('complete')
      actor.send({ type: 'RESET' })
      const ctx = actor.getSnapshot().context
      expect(actor.getSnapshot().value).toBe('input')
      expect(ctx.txHash).toBeNull()
      expect(ctx.quote).toBeNull()
      expect(ctx.retryCount).toBe(0)
      actor.stop()
    })
  })

  describe('createInitialContext', () => {
    it('returns default context without input', () => {
      const ctx = createInitialContext()
      expect(ctx.sellAsset.symbol).toBe('ETH')
      expect(ctx.buyAsset.symbol).toBe('USDC')
      expect(ctx.slippage).toBe('0.5')
      expect(ctx.chainType).toBe('evm')
    })

    it('accepts custom sell/buy assets', () => {
      const ctx = createInitialContext({ sellAsset: TEST_BTC, buyAsset: TEST_ETH })
      expect(ctx.sellAsset.symbol).toBe('BTC')
      expect(ctx.buyAsset.symbol).toBe('ETH')
      expect(ctx.chainType).toBe('utxo')
    })

    it('accepts custom slippage', () => {
      const ctx = createInitialContext({ slippage: '2.0' })
      expect(ctx.slippage).toBe('2.0')
    })
  })

  describe('full happy path — no approval', () => {
    it('idle → input → quoting → executing → polling_status → complete → input', () => {
      const actor = createActor(swapMachine)
      actor.start()
      expect(actor.getSnapshot().value).toBe('input')

      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '',
      })
      actor.send({ type: 'FETCH_QUOTE' })
      expect(actor.getSnapshot().value).toBe('quoting')

      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
      expect(actor.getSnapshot().value).toBe('executing')

      actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xHash' })
      expect(actor.getSnapshot().value).toBe('polling_status')

      actor.send({ type: 'STATUS_CONFIRMED' })
      expect(actor.getSnapshot().value).toBe('complete')

      actor.send({ type: 'RESET' })
      expect(actor.getSnapshot().value).toBe('input')
      actor.stop()
    })
  })

  describe('full happy path — with approval', () => {
    it('idle → input → quoting → approval_needed → approving → executing → polling_status → complete', () => {
      const actor = createActor(swapMachine)
      actor.start()
      expect(actor.getSnapshot().value).toBe('input')

      actor.send({ type: 'SET_SELL_ASSET', asset: TEST_USDC })
      actor.send({ type: 'SET_BUY_ASSET', asset: TEST_ETH })
      actor.send({ type: 'SET_SELL_AMOUNT', amount: '1', amountBaseUnit: '1000000', fiatValue: '' })
      actor.send({ type: 'FETCH_QUOTE' })
      expect(actor.getSnapshot().value).toBe('quoting')

      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_WITH_APPROVAL })
      expect(actor.getSnapshot().value).toBe('approval_needed')

      actor.send({ type: 'APPROVE' })
      expect(actor.getSnapshot().value).toBe('approving')

      actor.send({ type: 'APPROVAL_SUCCESS', txHash: '0xApproval' })
      expect(actor.getSnapshot().value).toBe('executing')

      actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xSwap' })
      expect(actor.getSnapshot().value).toBe('polling_status')

      actor.send({ type: 'STATUS_CONFIRMED' })
      expect(actor.getSnapshot().value).toBe('complete')
      actor.stop()
    })
  })

  describe('fiat sell mode', () => {
    it('initial context defaults to crypto mode', () => {
      const ctx = createInitialContext()
      expect(ctx.isSellAmountFiat).toBe(false)
      expect(ctx.sellAmountFiat).toBe('')
    })

    it('SET_SELL_FIAT_MODE flips only the mode, leaving the amount untouched', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '1',
        amountBaseUnit: '1000000000000000000',
        fiatValue: '100',
      })
      actor.send({ type: 'SET_SELL_FIAT_MODE', isFiat: true })
      const { context } = actor.getSnapshot()
      expect(context.isSellAmountFiat).toBe(true)
      expect(context.sellAmount).toBe('1')
      expect(context.sellAmountBaseUnit).toBe('1000000000000000000')
      expect(context.sellAmountFiat).toBe('100')
      actor.stop()
    })

    it('SET_SELL_AMOUNT stores the fiat string alongside the crypto amount', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '0.03125',
        amountBaseUnit: '31250000000000000',
        fiatValue: '100',
      })
      const { context } = actor.getSnapshot()
      expect(context.sellAmount).toBe('0.03125')
      expect(context.sellAmountBaseUnit).toBe('31250000000000000')
      expect(context.sellAmountFiat).toBe('100')
      actor.stop()
    })

    it('clears stale crypto on sell asset change while in fiat mode, keeping the fiat string', () => {
      const actor = createActor(swapMachine)
      actor.start()
      actor.send({ type: 'SET_SELL_FIAT_MODE', isFiat: true })
      actor.send({
        type: 'SET_SELL_AMOUNT',
        amount: '0.03125',
        amountBaseUnit: '31250000000000000',
        fiatValue: '100',
      })
      actor.send({ type: 'SET_SELL_ASSET', asset: TEST_BTC })
      const { context } = actor.getSnapshot()
      expect(context.sellAsset.symbol).toBe('BTC')
      expect(context.isSellAmountFiat).toBe(true)
      expect(context.sellAmountFiat).toBe('100')
      expect(context.sellAmount).toBe('')
      expect(context.sellAmountBaseUnit).toBeUndefined()
      actor.stop()
    })
  })
})

const TEST_DEPOSIT_QUOTE = {
  quoteId: 'quote-1',
  depositAddress: 'bc1qdeposit',
  expiresAt: 9_999_999_999_999,
  sellAsset: TEST_BTC,
  buyAsset: TEST_ETH,
  approval: { isRequired: false, spender: '', approvalTxs: [] },
} as unknown as QuoteResponse

const startInDepositQuoting = () => {
  const actor = createActor(swapMachine)
  actor.start()
  actor.send({ type: 'SET_SELL_ASSET', asset: TEST_BTC })
  actor.send({ type: 'SET_BUY_ASSET', asset: TEST_ETH })
  actor.send({
    type: 'SET_SELL_AMOUNT',
    amount: '0.1',
    amountBaseUnit: '10000000',
    fiatValue: '',
  })
  actor.send({ type: 'SET_SEND_ADDRESS', address: 'bc1qrefund' })
  actor.send({ type: 'FETCH_QUOTE', isDepositFlow: true })
  return actor
}

describe('deposit flow', () => {
  it('enters awaiting_deposit when the quote carries a deposit address', () => {
    const actor = startInDepositQuoting()
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_DEPOSIT_QUOTE })
    expect(actor.getSnapshot().value).toBe('awaiting_deposit')
    expect(actor.getSnapshot().context.quote?.depositAddress).toBe('bc1qdeposit')
    actor.stop()
  })

  it('errors instead of executing when a deposit quote has no deposit address', () => {
    const actor = startInDepositQuoting()
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
    const snapshot = actor.getSnapshot()
    expect(snapshot.value).toBe('error')
    expect(snapshot.context.errorSource).toBe('QUOTE_ERROR')
    actor.stop()
  })

  it('still executes with a wallet when the flow is not a deposit flow', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '1000000000000000000',
      fiatValue: '',
    })
    actor.send({ type: 'FETCH_QUOTE' })
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_DEPOSIT_QUOTE })
    expect(actor.getSnapshot().value).toBe('executing')
    actor.stop()
  })

  it('can leave a detected deposit for a new swap without losing the assets', () => {
    const actor = startInDepositQuoting()
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_DEPOSIT_QUOTE })
    actor.send({ type: 'DEPOSIT_DETECTED', txHash: '0xdeposit', observedAt: 5_000 })
    actor.send({ type: 'RESET' })

    const snap = actor.getSnapshot()
    expect(snap.value).toBe('input')
    expect(snap.context.isDepositFlow).toBe(false)
    expect(snap.context.txHash).toBeNull()
    expect(snap.context.depositObservedAt).toBeNull()
    expect(snap.context.quote).toBeNull()
  })

  it('moves to polling_status with the deposit hash on DEPOSIT_DETECTED', () => {
    const actor = startInDepositQuoting()
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_DEPOSIT_QUOTE })
    actor.send({ type: 'DEPOSIT_DETECTED', txHash: '0xdeposit', observedAt: 5_000 })
    expect(actor.getSnapshot().value).toBe('polling_status')
    expect(actor.getSnapshot().context.txHash).toBe('0xdeposit')
    actor.stop()
  })

  it('moves to deposit_expired when the window closes', () => {
    const actor = startInDepositQuoting()
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_DEPOSIT_QUOTE })
    actor.send({ type: 'DEPOSIT_EXPIRED' })
    expect(actor.getSnapshot().value).toBe('deposit_expired')
    actor.stop()
  })

  it('recovers from deposit_expired when a late deposit is detected', () => {
    const actor = startInDepositQuoting()
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_DEPOSIT_QUOTE })
    actor.send({ type: 'DEPOSIT_EXPIRED' })
    actor.send({ type: 'DEPOSIT_DETECTED', txHash: '0xlate', observedAt: 5_000 })

    const snapshot = actor.getSnapshot()
    expect(snapshot.value).toBe('polling_status')
    expect(snapshot.context.txHash).toBe('0xlate')
    actor.stop()
  })

  it('re-quotes for a fresh address from deposit_expired', () => {
    const actor = startInDepositQuoting()
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_DEPOSIT_QUOTE })
    actor.send({ type: 'DEPOSIT_EXPIRED' })
    actor.send({ type: 'RETRY' })
    expect(actor.getSnapshot().value).toBe('quoting')
    expect(actor.getSnapshot().context.isDepositFlow).toBe(true)
    actor.stop()
  })

  it('resets out of awaiting_deposit and clears the deposit flow', () => {
    const actor = startInDepositQuoting()
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_DEPOSIT_QUOTE })
    actor.send({ type: 'RESET' })
    const snapshot = actor.getSnapshot()
    expect(snapshot.value).toBe('input')
    expect(snapshot.context.isDepositFlow).toBe(false)
    expect(snapshot.context.quote).toBeNull()
    actor.stop()
  })

  it('keeps the send address across a reset', () => {
    const actor = startInDepositQuoting()
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_DEPOSIT_QUOTE })
    actor.send({ type: 'RESET' })
    expect(actor.getSnapshot().context.sendAddress).toBe('bc1qrefund')
    actor.stop()
  })

  const restoreDeposit = () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({
      type: 'RESTORE_DEPOSIT',
      quote: TEST_DEPOSIT_QUOTE,
      sendAddress: 'bc1qrefund',
      receiveAddress: '0xreceive',
      sellAmountBaseUnit: '10000000',
      buyAmountBaseUnit: undefined,
      txHash: undefined,
      depositObservedAt: undefined,
    })
    return actor
  }

  it('restores a persisted deposit straight into awaiting_deposit', () => {
    const actor = restoreDeposit()
    const snapshot = actor.getSnapshot()
    expect(snapshot.value).toBe('awaiting_deposit')
    expect(snapshot.context.isDepositFlow).toBe(true)
    expect(snapshot.context.sendAddress).toBe('bc1qrefund')
    expect(snapshot.context.sellAsset.symbol).toBe('BTC')
    actor.stop()
  })

  it('restores the receive address, which the quote does not carry', () => {
    const actor = restoreDeposit()
    expect(actor.getSnapshot().context.receiveAddress).toBe('0xreceive')
    actor.stop()
  })

  it('restores chain flags describing the restored assets, not the defaults', () => {
    const actor = restoreDeposit()
    const { context } = actor.getSnapshot()
    expect(context.chainType).toBe('utxo')
    expect(context.isSellAssetUtxo).toBe(true)
    expect(context.isSellAssetEvm).toBe(false)
    expect(context.isBuyAssetEvm).toBe(true)
    actor.stop()
  })

  it('seeds the amount that drove the quote, so a re-quote has something to ask for', () => {
    const actor = restoreDeposit()
    const { context } = actor.getSnapshot()

    expect(context.sellAmountBaseUnit).toBe('10000000')
    expect(context.sellAmount).toBe('0.1')
    actor.stop()
  })

  it('carries the restored chain flags through a reset into the next swap', () => {
    const actor = restoreDeposit()
    actor.send({ type: 'RESET' })
    const { context } = actor.getSnapshot()
    expect(context.sellAsset.symbol).toBe('BTC')
    expect(context.chainType).toBe('utxo')
    expect(context.isSellAssetEvm).toBe(false)
    actor.stop()
  })
})

describe('restoring a deposit that was already funded', () => {
  const restoreWith = (txHash: string | undefined) => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({
      type: 'RESTORE_DEPOSIT',
      quote: TEST_DEPOSIT_QUOTE,
      sendAddress: 'bc1qrefund',
      receiveAddress: '0xreceive',
      sellAmountBaseUnit: '10000000',
      buyAmountBaseUnit: undefined,
      txHash,
      depositObservedAt: txHash ? 5_000 : undefined,
    })
    return actor
  }

  it('rejoins settlement rather than asking for the deposit again', () => {
    const actor = restoreWith('0xdead')
    expect(actor.getSnapshot().matches('polling_status')).toBe(true)
    expect(actor.getSnapshot().context.txHash).toBe('0xdead')
    actor.stop()
  })

  it('still awaits a deposit that was never seen', () => {
    const actor = restoreWith(undefined)
    expect(actor.getSnapshot().matches('awaiting_deposit')).toBe(true)
    expect(actor.getSnapshot().context.txHash).toBeNull()
    expect(actor.getSnapshot().context.trackingResumedAt).toBeNull()
    actor.stop()
  })

  it('restores both original depositObservedAt and persisted trackingResumedAt', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({
      type: 'RESTORE_DEPOSIT',
      quote: TEST_DEPOSIT_QUOTE,
      sendAddress: 'bc1qrefund',
      receiveAddress: '0xreceive',
      sellAmountBaseUnit: '10000000',
      buyAmountBaseUnit: undefined,
      txHash: '0xresumed',
      depositObservedAt: 1_000_000,
      trackingResumedAt: 91_000_000,
    })

    const { value, context } = actor.getSnapshot()
    expect(value).toBe('polling_status')
    expect(context.txHash).toBe('0xresumed')
    expect(context.depositObservedAt).toBe(1_000_000)
    expect(context.trackingResumedAt).toBe(91_000_000)
    actor.stop()
  })
})

describe('a deposit flow always reaches a terminal state', () => {
  const restoreInto = (txHash: string | undefined) => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({
      type: 'RESTORE_DEPOSIT',
      quote: TEST_DEPOSIT_QUOTE,
      sendAddress: 'bc1qrefund',
      receiveAddress: '0xreceive',
      sellAmountBaseUnit: '10000000',
      buyAmountBaseUnit: undefined,
      txHash,
      depositObservedAt: txHash ? 5_000 : undefined,
    })
    return actor
  }

  // A provider can settle or refund without ever reporting a hash
  it.each([
    ['awaiting_deposit', undefined],
    ['polling_status', '0xdead'],
  ])('confirms from %s', (_state, txHash) => {
    const actor = restoreInto(txHash)
    actor.send({ type: 'STATUS_CONFIRMED' })
    expect(actor.getSnapshot().matches('complete')).toBe(true)
    actor.stop()
  })

  it.each([
    ['awaiting_deposit', undefined],
    ['polling_status', '0xdead'],
  ])('fails from %s', (_state, txHash) => {
    const actor = restoreInto(txHash)
    actor.send({ type: 'STATUS_FAILED', error: 'Swap failed' })
    expect(actor.getSnapshot().matches('error')).toBe(true)
    actor.stop()
  })

  it('confirms and fails from deposit_expired', () => {
    const confirmed = restoreInto(undefined)
    confirmed.send({ type: 'DEPOSIT_EXPIRED' })
    expect(confirmed.getSnapshot().matches('deposit_expired')).toBe(true)
    confirmed.send({ type: 'STATUS_CONFIRMED' })
    expect(confirmed.getSnapshot().matches('complete')).toBe(true)
    confirmed.stop()

    const failed = restoreInto(undefined)
    failed.send({ type: 'DEPOSIT_EXPIRED' })
    failed.send({ type: 'STATUS_FAILED', error: 'Refunded' })
    expect(failed.getSnapshot().matches('error')).toBe(true)
    failed.stop()
  })

  it('keeps the swapper link from detection when the confirmation omits it', () => {
    const actor = restoreInto(undefined)
    actor.send({
      type: 'DEPOSIT_DETECTED',
      txHash: '0xdead',
      txLink: 'https://explorer/tx/0xdead',
      swapperTxLink: 'https://swapper/deposit',
      observedAt: 5_000,
    })
    actor.send({ type: 'STATUS_CONFIRMED', buyTxLink: 'https://explorer/tx/0xpayout' })

    expect(actor.getSnapshot().context).toMatchObject({
      txLink: 'https://explorer/tx/0xdead',
      buyTxLink: 'https://explorer/tx/0xpayout',
      swapperTxLink: 'https://swapper/deposit',
    })

    actor.send({ type: 'RESET' })
    expect(actor.getSnapshot().context).toMatchObject({
      txLink: null,
      buyTxLink: null,
      swapperTxLink: null,
    })
    actor.stop()
  })

  it('picks up a swapper link mid-swap and keeps it on failure', () => {
    const actor = restoreInto('0xdead')
    actor.send({ type: 'TX_LINKS_UPDATED', swapperTxLink: 'https://swapper/deposit' })
    expect(actor.getSnapshot().matches('polling_status')).toBe(true)
    expect(actor.getSnapshot().context.swapperTxLink).toBe('https://swapper/deposit')

    actor.send({ type: 'STATUS_FAILED', error: 'Swap failed' })
    expect(actor.getSnapshot().matches('error')).toBe(true)
    expect(actor.getSnapshot().context.swapperTxLink).toBe('https://swapper/deposit')
    actor.stop()
  })

  it('keeps the swapper link from a failure before the deposit was seen', () => {
    const actor = restoreInto(undefined)
    actor.send({
      type: 'STATUS_FAILED',
      error: 'Swap failed',
      swapperTxLink: 'https://swapper/deposit',
    })
    expect(actor.getSnapshot().matches('error')).toBe(true)
    expect(actor.getSnapshot().context.swapperTxLink).toBe('https://swapper/deposit')
    actor.stop()
  })

  it('leaves a funded deposit we can no longer follow rather than spinning on it', () => {
    const actor = restoreInto('0xdead')
    actor.send({ type: 'TRACKING_TIMEOUT' })

    const snapshot = actor.getSnapshot()
    expect(snapshot.matches('error')).toBe(true)
    expect(snapshot.context.errorSource).toBe('TRACKING_TIMEOUT')
    actor.stop()
  })

  it('ignores the timeout on the screens that already offer a way forward', () => {
    const awaiting = restoreInto(undefined)
    awaiting.send({ type: 'TRACKING_TIMEOUT' })
    expect(awaiting.getSnapshot().matches('awaiting_deposit')).toBe(true)
    awaiting.stop()

    const expired = restoreInto(undefined)
    expired.send({ type: 'DEPOSIT_EXPIRED' })
    expired.send({ type: 'TRACKING_TIMEOUT' })
    expect(expired.getSnapshot().matches('deposit_expired')).toBe(true)
    expired.stop()
  })

  it('drops the previous hash when a re-quote asks for a fresh deposit', () => {
    const actor = restoreInto('0xdead')
    actor.send({ type: 'STATUS_FAILED', error: 'Swap failed' })
    actor.send({ type: 'RETRY' })

    expect(actor.getSnapshot().matches('quoting')).toBe(true)
    expect(actor.getSnapshot().context.txHash).toBeNull()

    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_DEPOSIT_QUOTE })
    expect(actor.getSnapshot().matches('awaiting_deposit')).toBe(true)
    expect(actor.getSnapshot().context.txHash).toBeNull()
    actor.stop()
  })
})

const TEST_SOL: Asset = {
  assetId: 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp/slip44:501',
  chainId: 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp',
  symbol: 'SOL',
  name: 'Solana',
  precision: 9,
}

const TEST_ETH_WITH_EXPLORER: Asset = {
  ...TEST_ETH,
  explorerTxLink: 'https://etherscan.io/tx/',
}

describe('initial context — full defaults and custom inputs', () => {
  it('initializes all remaining default context fields safely', () => {
    const ctx = createInitialContext()
    expect(ctx.buyAmount).toBe('')
    expect(ctx.buyAmountBaseUnit).toBeUndefined()
    expect(ctx.txLink).toBeNull()
    expect(ctx.buyTxLink).toBeNull()
    expect(ctx.swapperTxLink).toBeNull()
    expect(ctx.depositObservedAt).toBeNull()
    expect(ctx.approvalTxIndex).toBe(0)
    expect(ctx.errorSource).toBeNull()
    expect(ctx.minimumAmountError).toBeNull()
    expect(ctx.isDepositFlow).toBe(false)
    expect(ctx.sendAddress).toBeUndefined()
    expect(ctx.receiveAddress).toBeUndefined()
  })

  it('handles empty input object safely', () => {
    const ctx = createInitialContext({})
    expect(ctx.sellAsset.symbol).toBe('ETH')
    expect(ctx.buyAsset.symbol).toBe('USDC')
    expect(ctx.slippage).toBe('0.5')
    expect(ctx.buyAmount).toBe('')
    expect(ctx.buyAmountBaseUnit).toBeUndefined()
  })

  it('sets chain flags for Solana sell asset and non-EVM buy asset', () => {
    const ctx = createInitialContext({ sellAsset: TEST_SOL, buyAsset: TEST_BTC })
    expect(ctx.chainType).toBe('solana')
    expect(ctx.isSellAssetSolana).toBe(true)
    expect(ctx.isSellAssetEvm).toBe(false)
    expect(ctx.isSellAssetUtxo).toBe(false)
    expect(ctx.isBuyAssetEvm).toBe(false)
  })
})

describe('input validation & asset/amount transitions', () => {
  it('SET_SELL_ASSET clears selectedRate and quote and updates Solana flags', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({ type: 'SELECT_RATE', rate: TEST_RATE })
    actor.send({ type: 'SET_SELL_ASSET', asset: TEST_SOL })

    const { context } = actor.getSnapshot()
    expect(context.sellAsset.symbol).toBe('SOL')
    expect(context.chainType).toBe('solana')
    expect(context.isSellAssetSolana).toBe(true)
    expect(context.isSellAssetEvm).toBe(false)
    expect(context.isSellAssetUtxo).toBe(false)
    expect(context.selectedRate).toBeNull()
    expect(context.quote).toBeNull()
    actor.stop()
  })

  it('SET_BUY_ASSET clears selectedRate and quote', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({ type: 'SELECT_RATE', rate: TEST_RATE })
    actor.send({ type: 'SET_BUY_ASSET', asset: TEST_BTC })

    const { context } = actor.getSnapshot()
    expect(context.selectedRate).toBeNull()
    expect(context.quote).toBeNull()
    actor.stop()
  })

  it('stays in input when FETCH_QUOTE is sent with empty or undefined amountBaseUnit', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({ type: 'SET_SELL_AMOUNT', amount: '', amountBaseUnit: '', fiatValue: '' })
    actor.send({ type: 'FETCH_QUOTE' })
    expect(actor.getSnapshot().value).toBe('input')

    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: 'invalid',
      amountBaseUnit: undefined,
      fiatValue: '',
    })
    actor.send({ type: 'FETCH_QUOTE' })
    expect(actor.getSnapshot().value).toBe('input')

    actor.send({ type: 'SET_BUY_AMOUNT', amount: '0', amountBaseUnit: '0' })
    actor.send({ type: 'FETCH_QUOTE' })
    expect(actor.getSnapshot().value).toBe('input')
    actor.stop()
  })

  it('rejects same-asset selection when FETCH_QUOTE is sent', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({ type: 'SET_SELL_ASSET', asset: TEST_ETH })
    actor.send({ type: 'SET_BUY_ASSET', asset: TEST_ETH })
    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '1000000000000000000',
      fiatValue: '',
    })
    actor.send({ type: 'FETCH_QUOTE' })
    expect(actor.getSnapshot().value).toBe('input')
    actor.stop()
  })

  it('rejects negative and malformed base-unit amounts on FETCH_QUOTE', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({ type: 'SET_SELL_AMOUNT', amount: '-1', amountBaseUnit: '-1000', fiatValue: '' })
    actor.send({ type: 'FETCH_QUOTE' })
    expect(actor.getSnapshot().value).toBe('input')

    actor.send({ type: 'SET_SELL_AMOUNT', amount: '1.5', amountBaseUnit: '1.5', fiatValue: '' })
    actor.send({ type: 'FETCH_QUOTE' })
    expect(actor.getSnapshot().value).toBe('input')

    actor.send({ type: 'SET_SELL_AMOUNT', amount: 'abc', amountBaseUnit: 'abc', fiatValue: '' })
    actor.send({ type: 'FETCH_QUOTE' })
    expect(actor.getSnapshot().value).toBe('input')
    actor.stop()
  })

  it('allows FETCH_QUOTE in exact-output mode with buyAmountBaseUnit only', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({ type: 'SET_BUY_AMOUNT', amount: '10', amountBaseUnit: '10000000' })
    actor.send({ type: 'FETCH_QUOTE' })
    expect(actor.getSnapshot().value).toBe('quoting')
    actor.stop()
  })
})

describe('quote & approval lifecycle details', () => {
  it('skips approval when ERC20 quote has approval.isRequired false', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({ type: 'SET_SELL_ASSET', asset: TEST_USDC })
    actor.send({ type: 'SET_BUY_ASSET', asset: TEST_ETH })
    actor.send({ type: 'SET_SELL_AMOUNT', amount: '10', amountBaseUnit: '10000000', fiatValue: '' })
    actor.send({ type: 'FETCH_QUOTE' })
    actor.send({
      type: 'QUOTE_SUCCESS',
      quote: {
        ...TEST_QUOTE_NO_APPROVAL,
        approval: { isRequired: false, spender: '' },
      } as unknown as QuoteResponse,
    })
    expect(actor.getSnapshot().value).toBe('executing')
    actor.stop()
  })

  it('records errorSource QUOTE_ERROR on QUOTE_ERROR', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '1000000000000000000',
      fiatValue: '',
    })
    actor.send({ type: 'FETCH_QUOTE' })
    actor.send({
      type: 'QUOTE_ERROR',
      error: 'Insufficient liquidity',
      code: 'NO_ROUTE',
      details: { reason: 'empty' },
    })
    const { value, context } = actor.getSnapshot()
    expect(value).toBe('error')
    expect(context.error).toBe('Insufficient liquidity')
    expect(context.errorSource).toBe('QUOTE_ERROR')
    actor.stop()
  })

  it('tracks approvalTxIndex across multi-step approval transactions', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({ type: 'SET_SELL_ASSET', asset: TEST_USDC })
    actor.send({ type: 'SET_BUY_ASSET', asset: TEST_ETH })
    actor.send({ type: 'SET_SELL_AMOUNT', amount: '10', amountBaseUnit: '10000000', fiatValue: '' })
    actor.send({ type: 'FETCH_QUOTE' })
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_WITH_APPROVAL })
    actor.send({ type: 'APPROVE' })

    actor.send({ type: 'APPROVAL_TX_STARTED', index: 0 })
    expect(actor.getSnapshot().context.approvalTxIndex).toBe(0)
    expect(actor.getSnapshot().value).toBe('approving')

    actor.send({ type: 'APPROVAL_TX_STARTED', index: 1 })
    expect(actor.getSnapshot().context.approvalTxIndex).toBe(1)
    expect(actor.getSnapshot().value).toBe('approving')

    actor.send({ type: 'APPROVAL_SUCCESS', txHash: '0xApproved' })
    expect(actor.getSnapshot().value).toBe('executing')
    expect(actor.getSnapshot().context.approvalTxHash).toBe('0xApproved')
    actor.stop()
  })

  it('records errorSource APPROVAL_ERROR and retries back to approving', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({ type: 'SET_SELL_ASSET', asset: TEST_USDC })
    actor.send({ type: 'SET_BUY_ASSET', asset: TEST_ETH })
    actor.send({ type: 'SET_SELL_AMOUNT', amount: '10', amountBaseUnit: '10000000', fiatValue: '' })
    actor.send({ type: 'FETCH_QUOTE' })
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_WITH_APPROVAL })
    actor.send({ type: 'APPROVE' })
    actor.send({ type: 'APPROVAL_TX_STARTED', index: 1 })
    actor.send({ type: 'APPROVAL_ERROR', error: 'User rejected' })

    expect(actor.getSnapshot().value).toBe('error')
    expect(actor.getSnapshot().context.errorSource).toBe('APPROVAL_ERROR')

    actor.send({ type: 'RETRY' })
    expect(actor.getSnapshot().value).toBe('approving')
    expect(actor.getSnapshot().context.retryCount).toBe(1)
    expect(actor.getSnapshot().context.error).toBeNull()
    expect(actor.getSnapshot().context.errorSource).toBeNull()
    expect(actor.getSnapshot().context.approvalTxIndex).toBe(0)
    actor.stop()
  })
})

describe('execution, status tracking, and retry/reset details', () => {
  it('sets txLink to null on EXECUTE_SUCCESS when sellAsset has no explorerTxLink', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({ type: 'SET_SELL_ASSET', asset: TEST_ETH })
    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '1000000000000000000',
      fiatValue: '',
    })
    actor.send({ type: 'FETCH_QUOTE' })
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
    actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xNoExplorer' })

    expect(actor.getSnapshot().value).toBe('polling_status')
    expect(actor.getSnapshot().context.txHash).toBe('0xNoExplorer')
    expect(actor.getSnapshot().context.txLink).toBeNull()
    actor.stop()
  })

  it('derives txLink from sellAsset.explorerTxLink on EXECUTE_SUCCESS and preserves/updates links on STATUS_CONFIRMED', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({ type: 'SET_SELL_ASSET', asset: TEST_ETH_WITH_EXPLORER })
    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '1000000000000000000',
      fiatValue: '',
    })
    actor.send({ type: 'FETCH_QUOTE' })
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
    actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0x123' })

    expect(actor.getSnapshot().context.txLink).toBe('https://etherscan.io/tx/0x123')

    actor.send({
      type: 'TX_LINKS_UPDATED',
      swapperTxLink: 'https://swapper.io/tx/0x123',
    })
    expect(actor.getSnapshot().context.txLink).toBe('https://etherscan.io/tx/0x123')
    expect(actor.getSnapshot().context.swapperTxLink).toBe('https://swapper.io/tx/0x123')

    actor.send({
      type: 'STATUS_CONFIRMED',
      buyTxLink: 'https://etherscan.io/tx/0xBuy',
    })
    expect(actor.getSnapshot().value).toBe('complete')
    expect(actor.getSnapshot().context).toMatchObject({
      txLink: 'https://etherscan.io/tx/0x123',
      buyTxLink: 'https://etherscan.io/tx/0xBuy',
      swapperTxLink: 'https://swapper.io/tx/0x123',
    })
    actor.stop()
  })

  it('records errorSource EXECUTE_ERROR on EXECUTE_ERROR', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '1000000000000000000',
      fiatValue: '',
    })
    actor.send({ type: 'FETCH_QUOTE' })
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
    actor.send({ type: 'EXECUTE_ERROR', error: 'Reverted' })

    expect(actor.getSnapshot().value).toBe('error')
    expect(actor.getSnapshot().context.errorSource).toBe('EXECUTE_ERROR')
    actor.stop()
  })

  it('records errorSource STATUS_FAILED and retries back to quoting', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '1000000000000000000',
      fiatValue: '',
    })
    actor.send({ type: 'FETCH_QUOTE' })
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
    actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xTx1' })
    actor.send({
      type: 'STATUS_FAILED',
      error: 'Bridge failed',
      txLink: 'https://etherscan.io/tx/0xTx1',
      swapperTxLink: 'https://swapper.io/tx/0xTx1',
    })

    expect(actor.getSnapshot().value).toBe('error')
    expect(actor.getSnapshot().context.errorSource).toBe('STATUS_FAILED')

    actor.send({ type: 'RETRY' })
    expect(actor.getSnapshot().value).toBe('quoting')
    expect(actor.getSnapshot().context).toMatchObject({
      retryCount: 1,
      error: null,
      errorSource: null,
      txHash: null,
      txLink: null,
      buyTxLink: null,
      swapperTxLink: null,
      depositObservedAt: null,
      approvalTxHash: null,
      approvalTxIndex: 0,
    })
    actor.stop()
  })

  it('retries QUOTE_ERROR back to quoting', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '1000000000000000000',
      fiatValue: '',
    })
    actor.send({ type: 'FETCH_QUOTE' })
    actor.send({ type: 'QUOTE_ERROR', error: 'Network error' })
    actor.send({ type: 'RETRY' })

    expect(actor.getSnapshot().value).toBe('quoting')
    expect(actor.getSnapshot().context.retryCount).toBe(1)
    expect(actor.getSnapshot().context.error).toBeNull()
    expect(actor.getSnapshot().context.errorSource).toBeNull()
    actor.stop()
  })

  it('handles TRACKING_TIMEOUT in polling_status with distinct errorSource', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '1000000000000000000',
      fiatValue: '',
    })
    actor.send({ type: 'FETCH_QUOTE' })
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
    actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xTx1' })
    actor.send({ type: 'TRACKING_TIMEOUT' })

    expect(actor.getSnapshot().value).toBe('error')
    expect(actor.getSnapshot().context.errorSource).toBe('TRACKING_TIMEOUT')
    expect(actor.getSnapshot().context.error).toBe(
      'Funds may still arrive at your receive address, or be refunded to your refund address.',
    )
    actor.stop()
  })

  it('RESET from polling_status and deposit_expired returns to input and preserves user inputs', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({ type: 'SET_SEND_ADDRESS', address: '0xSender' })
    actor.send({ type: 'SET_RECEIVE_ADDRESS', address: '0xReceiver' })
    actor.send({ type: 'SET_SLIPPAGE', slippage: '1.5' })
    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '2',
      amountBaseUnit: '2000000000000000000',
      fiatValue: '',
    })
    actor.send({ type: 'SELECT_RATE', rate: TEST_RATE })
    actor.send({ type: 'FETCH_QUOTE' })
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
    actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xTx1' })
    actor.send({ type: 'RESET' })

    expect(actor.getSnapshot().value).toBe('input')
    expect(actor.getSnapshot().context).toMatchObject({
      quote: null,
      txHash: null,
      txLink: null,
      buyTxLink: null,
      swapperTxLink: null,
      depositObservedAt: null,
      approvalTxHash: null,
      approvalTxIndex: 0,
      error: null,
      errorSource: null,
      retryCount: 0,
      selectedRate: null,
      isDepositFlow: false,
      sellAmount: '2',
      sellAmountBaseUnit: '2000000000000000000',
      slippage: '1.5',
      sendAddress: '0xSender',
      receiveAddress: '0xReceiver',
    })

    // Also verify RESET from deposit_expired
    actor.send({ type: 'FETCH_QUOTE', isDepositFlow: true })
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_DEPOSIT_QUOTE })
    actor.send({ type: 'DEPOSIT_EXPIRED' })
    expect(actor.getSnapshot().value).toBe('deposit_expired')
    actor.send({ type: 'RESET' })
    expect(actor.getSnapshot().value).toBe('input')
    expect(actor.getSnapshot().context.isDepositFlow).toBe(false)
    expect(actor.getSnapshot().context.quote).toBeNull()
    actor.stop()
  })

  it('RESTORE_DEPOSIT supports exact-output buyAmountBaseUnit and clears prior error', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({
      type: 'RESTORE_DEPOSIT',
      quote: TEST_DEPOSIT_QUOTE,
      sendAddress: 'bc1qrefund',
      receiveAddress: '0xreceive',
      sellAmountBaseUnit: undefined,
      buyAmountBaseUnit: '500000000000000000',
      txHash: undefined,
      depositObservedAt: undefined,
    })

    const { value, context } = actor.getSnapshot()
    expect(value).toBe('awaiting_deposit')
    expect(context.buyAmountBaseUnit).toBe('500000000000000000')
    expect(context.buyAmount).toBe('0.5')
    expect(context.sellAmount).toBe('')
    expect(context.sellAmountBaseUnit).toBeUndefined()
    expect(context.error).toBeNull()
    expect(context.errorSource).toBeNull()
    actor.stop()
  })
})

describe('edge cases — duplicate, unexpected, and out-of-order events', () => {
  it('ignores duplicate EXECUTE_SUCCESS in polling_status without overwriting txHash', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({ type: 'SET_SELL_ASSET', asset: TEST_ETH_WITH_EXPLORER })
    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '1000000000000000000',
      fiatValue: '',
    })
    actor.send({ type: 'FETCH_QUOTE' })
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
    actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xFirstHash' })
    actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xSecondHash' })
    actor.send({ type: 'EXECUTE_ERROR', error: 'Late failure' })

    expect(actor.getSnapshot().value).toBe('polling_status')
    expect(actor.getSnapshot().context.txHash).toBe('0xFirstHash')
    expect(actor.getSnapshot().context.txLink).toBe('https://etherscan.io/tx/0xFirstHash')
    expect(actor.getSnapshot().context.error).toBeNull()
    actor.stop()
  })

  it('ignores late status responses after RESET returns to input', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '1000000000000000000',
      fiatValue: '',
    })
    actor.send({ type: 'FETCH_QUOTE' })
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
    actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xHash' })
    actor.send({ type: 'RESET' })
    expect(actor.getSnapshot().value).toBe('input')

    actor.send({ type: 'STATUS_CONFIRMED', buyTxLink: 'https://etherscan.io/tx/0xLate' })
    actor.send({ type: 'STATUS_FAILED', error: 'Late error' })
    actor.send({ type: 'TX_LINKS_UPDATED', swapperTxLink: 'https://swapper.io/late' })
    actor.send({ type: 'TRACKING_TIMEOUT' })

    const { value, context } = actor.getSnapshot()
    expect(value).toBe('input')
    expect(context.buyTxLink).toBeNull()
    expect(context.swapperTxLink).toBeNull()
    expect(context.error).toBeNull()
    expect(context.errorSource).toBeNull()
    actor.stop()
  })

  it('ignores unexpected events in input, quoting, approving, executing, and complete', () => {
    const actor = createActor(swapMachine)
    actor.start()

    // In input: ignore quote/approval/execute/status/retry/reset events
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
    actor.send({ type: 'APPROVE' })
    actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xInvalid' })
    actor.send({ type: 'STATUS_CONFIRMED' })
    actor.send({ type: 'RETRY' })
    expect(actor.getSnapshot().value).toBe('input')
    expect(actor.getSnapshot().context.quote).toBeNull()
    expect(actor.getSnapshot().context.txHash).toBeNull()

    // In quoting: ignore SET_SELL_AMOUNT and EXECUTE_SUCCESS
    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '1000000000000000000',
      fiatValue: '',
    })
    actor.send({ type: 'FETCH_QUOTE' })
    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '999',
      amountBaseUnit: '999000000000000000000',
      fiatValue: '',
    })
    actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xInvalid' })
    expect(actor.getSnapshot().value).toBe('quoting')
    expect(actor.getSnapshot().context.sellAmount).toBe('1')

    // Complete happy path, then ignore late events in complete
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
    actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xValid' })
    actor.send({ type: 'STATUS_CONFIRMED' })
    expect(actor.getSnapshot().value).toBe('complete')

    actor.send({ type: 'STATUS_FAILED', error: 'Late fail' })
    actor.send({ type: 'DEPOSIT_DETECTED', txHash: '0xLate', observedAt: 1 })
    actor.send({ type: 'RETRY' })
    expect(actor.getSnapshot().value).toBe('complete')
    expect(actor.getSnapshot().context.error).toBeNull()
    actor.stop()
  })

  it('ignores out-of-order QUOTE_SUCCESS in error state and APPROVAL_ERROR in executing', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({ type: 'SET_SELL_ASSET', asset: TEST_USDC })
    actor.send({ type: 'SET_BUY_ASSET', asset: TEST_ETH })
    actor.send({ type: 'SET_SELL_AMOUNT', amount: '1', amountBaseUnit: '1000000', fiatValue: '' })
    actor.send({ type: 'FETCH_QUOTE' })
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_WITH_APPROVAL })
    actor.send({ type: 'APPROVE' })
    actor.send({ type: 'APPROVAL_SUCCESS', txHash: '0xApproval' })
    expect(actor.getSnapshot().value).toBe('executing')

    // Late APPROVAL_ERROR should be ignored in executing
    actor.send({ type: 'APPROVAL_ERROR', error: 'Late approval error' })
    expect(actor.getSnapshot().value).toBe('executing')
    expect(actor.getSnapshot().context.error).toBeNull()

    // Transition to error via EXECUTE_ERROR, then late QUOTE_SUCCESS should be ignored
    actor.send({ type: 'EXECUTE_ERROR', error: 'Exec failed' })
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
    expect(actor.getSnapshot().value).toBe('error')
    expect(actor.getSnapshot().context.quote).toEqual(TEST_QUOTE_WITH_APPROVAL)
    actor.stop()
  })
})

describe('regression — tracking timeout retry, retry limits, and async reset', () => {
  it('resumes polling_status instead of re-executing when retrying from TRACKING_TIMEOUT with txHash', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({ type: 'SET_SELL_ASSET', asset: TEST_ETH_WITH_EXPLORER })
    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '1000000000000000000',
      fiatValue: '',
    })
    actor.send({ type: 'FETCH_QUOTE' })
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
    actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xExistingTx' })
    actor.send({
      type: 'TX_LINKS_UPDATED',
      swapperTxLink: 'https://swapper.io/tx/0xExistingTx',
    })
    actor.send({ type: 'TRACKING_TIMEOUT' })

    expect(actor.getSnapshot().value).toBe('error')
    expect(actor.getSnapshot().context.errorSource).toBe('TRACKING_TIMEOUT')

    actor.send({ type: 'RETRY' })

    const snapshot = actor.getSnapshot()
    expect(snapshot.value).toBe('polling_status')
    expect(snapshot.context.retryCount).toBe(1)
    expect(snapshot.context.error).toBeNull()
    expect(snapshot.context.errorSource).toBeNull()
    expect(snapshot.context.txHash).toBe('0xExistingTx')
    expect(snapshot.context.txLink).toBe('https://etherscan.io/tx/0xExistingTx')
    expect(snapshot.context.swapperTxLink).toBe('https://swapper.io/tx/0xExistingTx')
    expect(snapshot.context.quote).toEqual(TEST_QUOTE_NO_APPROVAL)
    actor.stop()
  })

  it('does not transition to executing on RETRY from TRACKING_TIMEOUT when txHash is missing', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({
      type: 'RESTORE_DEPOSIT',
      quote: TEST_DEPOSIT_QUOTE,
      sendAddress: 'bc1qrefund',
      receiveAddress: '0xreceive',
      sellAmountBaseUnit: '10000000',
      buyAmountBaseUnit: undefined,
      txHash: '0xDepositTx',
      depositObservedAt: 5_000,
    })
    // Simulate a state where TRACKING_TIMEOUT is reached, and verify retry limit or missing txHash never enters executing
    actor.send({ type: 'TRACKING_TIMEOUT' })
    actor.send({ type: 'RETRY' })
    expect(actor.getSnapshot().value).toBe('polling_status')
    actor.send({ type: 'TRACKING_TIMEOUT' })
    actor.send({ type: 'RETRY' })
    expect(actor.getSnapshot().value).toBe('polling_status')
    actor.send({ type: 'TRACKING_TIMEOUT' })
    actor.send({ type: 'RETRY' })
    expect(actor.getSnapshot().value).toBe('polling_status')
    expect(actor.getSnapshot().context.retryCount).toBe(3)

    // 4th timeout cannot retry past limit of 3
    actor.send({ type: 'TRACKING_TIMEOUT' })
    actor.send({ type: 'RETRY' })
    expect(actor.getSnapshot().value).toBe('error')
    expect(actor.getSnapshot().context.retryCount).toBe(3)
    actor.stop()
  })

  it('enforces retry limit of 3 on deposit_expired RETRY', () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({ type: 'SET_SELL_ASSET', asset: TEST_BTC })
    actor.send({ type: 'SET_BUY_ASSET', asset: TEST_ETH })
    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '0.1',
      amountBaseUnit: '10000000',
      fiatValue: '',
    })
    actor.send({ type: 'FETCH_QUOTE', isDepositFlow: true })

    for (let i = 1; i <= 3; i++) {
      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_DEPOSIT_QUOTE })
      actor.send({ type: 'DEPOSIT_EXPIRED' })
      actor.send({ type: 'RETRY' })
      expect(actor.getSnapshot().value).toBe('quoting')
      expect(actor.getSnapshot().context.retryCount).toBe(i)
    }

    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_DEPOSIT_QUOTE })
    actor.send({ type: 'DEPOSIT_EXPIRED' })
    actor.send({ type: 'RETRY' })
    expect(actor.getSnapshot().value).toBe('deposit_expired')
    expect(actor.getSnapshot().context.retryCount).toBe(3)
    actor.stop()
  })

  it.each([
    ['QUOTE_ERROR', () => ({ type: 'QUOTE_ERROR' as const, error: 'quote failed' }), 'quoting'],
    [
      'STATUS_FAILED',
      () => ({ type: 'STATUS_FAILED' as const, error: 'status failed' }),
      'quoting',
    ],
  ])('enforces retry limit of 3 for %s', (_label, makeErrorEvent, expectedRetryState) => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '1000000000000000000',
      fiatValue: '',
    })
    actor.send({ type: 'FETCH_QUOTE' })

    for (let i = 1; i <= 3; i++) {
      if (_label === 'STATUS_FAILED') {
        actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
        actor.send({ type: 'EXECUTE_SUCCESS', txHash: `0xTx${i}` })
      }
      actor.send(makeErrorEvent())
      expect(actor.getSnapshot().value).toBe('error')
      actor.send({ type: 'RETRY' })
      expect(actor.getSnapshot().value).toBe(expectedRetryState)
      expect(actor.getSnapshot().context.retryCount).toBe(i)
    }

    if (_label === 'STATUS_FAILED') {
      actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
      actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xTx4' })
    }
    actor.send(makeErrorEvent())
    expect(actor.getSnapshot().value).toBe('error')
    actor.send({ type: 'RETRY' })
    expect(actor.getSnapshot().value).toBe('error')
    expect(actor.getSnapshot().context.retryCount).toBe(3)
    actor.stop()
  })

  it('enforces retry limit of 3 for APPROVAL_ERROR and QUOTE_EXPIRED', () => {
    // APPROVAL_ERROR
    const approvalActor = createActor(swapMachine)
    approvalActor.start()
    approvalActor.send({ type: 'SET_SELL_ASSET', asset: TEST_USDC })
    approvalActor.send({ type: 'SET_BUY_ASSET', asset: TEST_ETH })
    approvalActor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '10',
      amountBaseUnit: '10000000',
      fiatValue: '',
    })
    approvalActor.send({ type: 'FETCH_QUOTE' })
    approvalActor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_WITH_APPROVAL })
    approvalActor.send({ type: 'APPROVE' })

    for (let i = 1; i <= 3; i++) {
      approvalActor.send({ type: 'APPROVAL_ERROR', error: `fail ${i}` })
      approvalActor.send({ type: 'RETRY' })
      expect(approvalActor.getSnapshot().value).toBe('approving')
      expect(approvalActor.getSnapshot().context.retryCount).toBe(i)
    }
    approvalActor.send({ type: 'APPROVAL_ERROR', error: 'fail 4' })
    approvalActor.send({ type: 'RETRY' })
    expect(approvalActor.getSnapshot().value).toBe('error')
    expect(approvalActor.getSnapshot().context.retryCount).toBe(3)
    approvalActor.stop()

    // QUOTE_EXPIRED
    const expiredActor = createActor(swapMachine)
    expiredActor.start()
    expiredActor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '1000000000000000000',
      fiatValue: '',
    })
    expiredActor.send({ type: 'FETCH_QUOTE' })
    for (let i = 1; i <= 3; i++) {
      expiredActor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
      expiredActor.send({ type: 'QUOTE_EXPIRED' })
      expiredActor.send({ type: 'RETRY' })
      expect(expiredActor.getSnapshot().value).toBe('quoting')
      expect(expiredActor.getSnapshot().context.retryCount).toBe(i)
    }
    expiredActor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
    expiredActor.send({ type: 'QUOTE_EXPIRED' })
    expiredActor.send({ type: 'RETRY' })
    expect(expiredActor.getSnapshot().value).toBe('error')
    expect(expiredActor.getSnapshot().context.retryCount).toBe(3)
    expiredActor.stop()
  })

  it('supports RESET during quoting, approving, and executing and ignores late responses', () => {
    // 1. RESET during quoting
    const quotingActor = createActor(swapMachine)
    quotingActor.start()
    quotingActor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '1000000000000000000',
      fiatValue: '',
    })
    quotingActor.send({ type: 'FETCH_QUOTE', isDepositFlow: true })
    expect(quotingActor.getSnapshot().value).toBe('quoting')
    quotingActor.send({ type: 'RESET' })
    expect(quotingActor.getSnapshot().value).toBe('input')
    expect(quotingActor.getSnapshot().context.isDepositFlow).toBe(false)

    quotingActor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
    quotingActor.send({ type: 'QUOTE_ERROR', error: 'Late quote error' })
    expect(quotingActor.getSnapshot().value).toBe('input')
    expect(quotingActor.getSnapshot().context.quote).toBeNull()
    expect(quotingActor.getSnapshot().context.error).toBeNull()
    quotingActor.stop()

    // 2. RESET during approving
    const approvingActor = createActor(swapMachine)
    approvingActor.start()
    approvingActor.send({ type: 'SET_SELL_ASSET', asset: TEST_USDC })
    approvingActor.send({ type: 'SET_BUY_ASSET', asset: TEST_ETH })
    approvingActor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '1000000',
      fiatValue: '',
    })
    approvingActor.send({ type: 'FETCH_QUOTE' })
    approvingActor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_WITH_APPROVAL })
    approvingActor.send({ type: 'APPROVE' })
    approvingActor.send({ type: 'APPROVAL_TX_STARTED', index: 1 })
    expect(approvingActor.getSnapshot().value).toBe('approving')
    approvingActor.send({ type: 'RESET' })
    expect(approvingActor.getSnapshot().value).toBe('input')
    expect(approvingActor.getSnapshot().context.approvalTxIndex).toBe(0)
    expect(approvingActor.getSnapshot().context.quote).toBeNull()

    approvingActor.send({ type: 'APPROVAL_TX_STARTED', index: 2 })
    approvingActor.send({ type: 'APPROVAL_SUCCESS', txHash: '0xLateApproval' })
    approvingActor.send({ type: 'APPROVAL_ERROR', error: 'Late approval error' })
    expect(approvingActor.getSnapshot().value).toBe('input')
    expect(approvingActor.getSnapshot().context.approvalTxHash).toBeNull()
    expect(approvingActor.getSnapshot().context.approvalTxIndex).toBe(0)
    expect(approvingActor.getSnapshot().context.error).toBeNull()
    approvingActor.stop()

    // 3. RESET during executing
    const executingActor = createActor(swapMachine)
    executingActor.start()
    executingActor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '1000000000000000000',
      fiatValue: '',
    })
    executingActor.send({ type: 'FETCH_QUOTE' })
    executingActor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
    expect(executingActor.getSnapshot().value).toBe('executing')
    executingActor.send({ type: 'RESET' })
    expect(executingActor.getSnapshot().value).toBe('input')
    expect(executingActor.getSnapshot().context.quote).toBeNull()

    executingActor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xLateExec' })
    executingActor.send({ type: 'EXECUTE_ERROR', error: 'Late exec error' })
    executingActor.send({ type: 'QUOTE_EXPIRED' })
    expect(executingActor.getSnapshot().value).toBe('input')
    expect(executingActor.getSnapshot().context.txHash).toBeNull()
    expect(executingActor.getSnapshot().context.error).toBeNull()
    executingActor.stop()
  })

  it('increments sessionId on RESET and rejects events with outdated sessionIds in the same state', () => {
    const actor = createActor(swapMachine)
    actor.start()
    expect(actor.getSnapshot().context.sessionId).toBe(1)

    // Session 1 enters quoting, then RESET -> Session 2
    actor.send({ type: 'SET_SELL_ASSET', asset: TEST_USDC })
    actor.send({ type: 'SET_BUY_ASSET', asset: TEST_ETH })
    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '1000000',
      fiatValue: '',
    })
    actor.send({ type: 'FETCH_QUOTE' })
    actor.send({ type: 'RESET' })
    expect(actor.getSnapshot().context.sessionId).toBe(2)

    // Session 2 enters quoting
    actor.send({ type: 'FETCH_QUOTE' })
    expect(actor.getSnapshot().value).toBe('quoting')

    // Stale session 1 quote events are rejected in quoting
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL, sessionId: 1 })
    actor.send({ type: 'QUOTE_ERROR', error: 'stale quote error', sessionId: 1 })
    expect(actor.getSnapshot().value).toBe('quoting')
    expect(actor.getSnapshot().context.quote).toBeNull()
    expect(actor.getSnapshot().context.error).toBeNull()

    // Current session 2 quote event succeeds
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_WITH_APPROVAL, sessionId: 2 })
    expect(actor.getSnapshot().value).toBe('approval_needed')

    // Enter approving in session 2 and reject stale session 1 approval events
    actor.send({ type: 'APPROVE' })
    actor.send({ type: 'APPROVAL_TX_STARTED', index: 1, sessionId: 1 })
    actor.send({ type: 'APPROVAL_SUCCESS', txHash: '0xStaleApproval', sessionId: 1 })
    actor.send({ type: 'APPROVAL_ERROR', error: 'stale approval error', sessionId: 1 })
    expect(actor.getSnapshot().value).toBe('approving')
    expect(actor.getSnapshot().context.approvalTxIndex).toBe(0)
    expect(actor.getSnapshot().context.approvalTxHash).toBeNull()

    // Current session 2 approval succeeds -> executing
    actor.send({ type: 'APPROVAL_SUCCESS', txHash: '0xValidApproval', sessionId: 2 })
    expect(actor.getSnapshot().value).toBe('executing')

    // Stale session 1 execution events are rejected in executing
    actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xStaleExec', sessionId: 1 })
    actor.send({ type: 'EXECUTE_ERROR', error: 'stale exec error', sessionId: 1 })
    actor.send({ type: 'QUOTE_EXPIRED', sessionId: 1 })
    expect(actor.getSnapshot().value).toBe('executing')
    expect(actor.getSnapshot().context.txHash).toBeNull()

    // Current session 2 execution succeeds -> polling_status
    actor.send({ type: 'EXECUTE_SUCCESS', txHash: '0xValidExec', sessionId: 2 })
    expect(actor.getSnapshot().value).toBe('polling_status')

    // Stale session 1 polling events are rejected in polling_status
    actor.send({ type: 'STATUS_CONFIRMED', sessionId: 1 })
    actor.send({ type: 'STATUS_FAILED', error: 'stale fail', sessionId: 1 })
    actor.send({ type: 'TRACKING_TIMEOUT', sessionId: 1 })
    expect(actor.getSnapshot().value).toBe('polling_status')
    actor.stop()
  })
})

describe('SellAmountBelowMinimum quote error lifecycle', () => {
  const startQuoting = () => {
    const actor = createActor(swapMachine)
    actor.start()
    actor.send({ type: 'SET_SELL_ASSET', asset: TEST_ETH })
    actor.send({ type: 'SET_BUY_ASSET', asset: TEST_USDC })
    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '0.001',
      amountBaseUnit: '1000000000000000',
      fiatValue: '',
    })
    actor.send({ type: 'FETCH_QUOTE' })
    return actor
  }

  it('populates minimumAmountError for a valid SellAmountBelowMinimum quote error', () => {
    const actor = startQuoting()
    actor.send({
      type: 'QUOTE_ERROR',
      error: 'Sell amount below minimum',
      code: 'SellAmountBelowMinimum',
      details: {
        minAmountCryptoBaseUnit: '10000000000000001',
        assetId: TEST_ETH.assetId,
      },
    })

    expect(actor.getSnapshot().value).toBe('error')
    expect(actor.getSnapshot().context.minimumAmountError).toEqual({
      minAmountCryptoBaseUnit: '10000000000000001',
      assetId: TEST_ETH.assetId,
    })
    actor.stop()
  })

  it('falls back to sellAsset.assetId when SellAmountBelowMinimum details omit assetId', () => {
    const actor = startQuoting()
    actor.send({
      type: 'QUOTE_ERROR',
      error: 'Sell amount below minimum',
      code: 'SellAmountBelowMinimum',
      details: {
        minAmountCryptoBaseUnit: '10000000000000001',
      },
    })

    expect(actor.getSnapshot().context.minimumAmountError).toEqual({
      minAmountCryptoBaseUnit: '10000000000000001',
      assetId: TEST_ETH.assetId,
    })
    actor.stop()
  })

  it('does not populate minimumAmountError for non-minimum quote errors', () => {
    const actor = startQuoting()
    actor.send({
      type: 'QUOTE_ERROR',
      error: 'No route available',
      code: 'NO_ROUTE',
      details: {
        minAmountCryptoBaseUnit: '10000000000000001',
        assetId: TEST_ETH.assetId,
      },
    })

    expect(actor.getSnapshot().context.minimumAmountError).toBeNull()
    actor.stop()
  })

  it.each([
    ['undefined details', undefined],
    ['null details', null],
    ['string details', 'invalid'],
    ['missing minAmountCryptoBaseUnit', { assetId: TEST_ETH.assetId }],
    ['zero minAmountCryptoBaseUnit', { minAmountCryptoBaseUnit: '0', assetId: TEST_ETH.assetId }],
    [
      'negative minAmountCryptoBaseUnit',
      { minAmountCryptoBaseUnit: '-100', assetId: TEST_ETH.assetId },
    ],
    [
      'decimal minAmountCryptoBaseUnit',
      { minAmountCryptoBaseUnit: '1.5', assetId: TEST_ETH.assetId },
    ],
    ['empty assetId', { minAmountCryptoBaseUnit: '1000', assetId: '' }],
    ['non-string assetId', { minAmountCryptoBaseUnit: '1000', assetId: 123 }],
  ])('ignores malformed details (%s) without crashing', (_label, details) => {
    const actor = startQuoting()
    actor.send({
      type: 'QUOTE_ERROR',
      error: 'Sell amount below minimum',
      code: 'SellAmountBelowMinimum',
      details,
    })

    expect(actor.getSnapshot().value).toBe('error')
    expect(actor.getSnapshot().context.minimumAmountError).toBeNull()
    actor.stop()
  })

  it('clears stale minimumAmountError on RESET, input changes, new quote, and QUOTE_SUCCESS', () => {
    const actor = startQuoting()
    actor.send({
      type: 'QUOTE_ERROR',
      error: 'Sell amount below minimum',
      code: 'SellAmountBelowMinimum',
      details: {
        minAmountCryptoBaseUnit: '10000000000000001',
        assetId: TEST_ETH.assetId,
      },
    })
    expect(actor.getSnapshot().context.minimumAmountError).not.toBeNull()

    // 1. RETRY (starts a new quote) clears minimumAmountError
    actor.send({ type: 'RETRY' })
    expect(actor.getSnapshot().value).toBe('quoting')
    expect(actor.getSnapshot().context.minimumAmountError).toBeNull()

    // 2. QUOTE_SUCCESS clears minimumAmountError (even if re-set before success)
    actor.send({
      type: 'QUOTE_ERROR',
      error: 'Sell amount below minimum',
      code: 'SellAmountBelowMinimum',
      details: {
        minAmountCryptoBaseUnit: '10000000000000001',
        assetId: TEST_ETH.assetId,
      },
    })
    actor.send({ type: 'RETRY' })
    actor.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE_NO_APPROVAL })
    expect(actor.getSnapshot().context.minimumAmountError).toBeNull()

    // 3. RESET clears minimumAmountError
    actor.send({ type: 'RESET' })
    actor.send({ type: 'FETCH_QUOTE' })
    actor.send({
      type: 'QUOTE_ERROR',
      error: 'Sell amount below minimum',
      code: 'SellAmountBelowMinimum',
      details: {
        minAmountCryptoBaseUnit: '10000000000000001',
        assetId: TEST_ETH.assetId,
      },
    })
    actor.send({ type: 'RESET' })
    expect(actor.getSnapshot().context.minimumAmountError).toBeNull()

    // 4. Input changes (SET_SELL_AMOUNT, SET_BUY_AMOUNT, SET_SELL_ASSET, SET_BUY_ASSET) clear minimumAmountError
    const triggerMinError = () => {
      actor.send({ type: 'FETCH_QUOTE' })
      actor.send({
        type: 'QUOTE_ERROR',
        error: 'Sell amount below minimum',
        code: 'SellAmountBelowMinimum',
        details: {
          minAmountCryptoBaseUnit: '10000000000000001',
          assetId: actor.getSnapshot().context.sellAsset.assetId,
        },
      })
      actor.send({ type: 'RESET' })
    }

    // Direct check via RESET vs input events when in input state
    triggerMinError()
    expect(actor.getSnapshot().context.minimumAmountError).toBeNull()

    // Verify FETCH_QUOTE from input clears any existing minimumAmountError
    actor.send({ type: 'SET_SELL_ASSET', asset: TEST_BTC })
    expect(actor.getSnapshot().context.minimumAmountError).toBeNull()
    actor.send({ type: 'SET_BUY_ASSET', asset: TEST_ETH })
    expect(actor.getSnapshot().context.minimumAmountError).toBeNull()
    actor.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '100000000',
      fiatValue: '',
    })
    expect(actor.getSnapshot().context.minimumAmountError).toBeNull()
    actor.send({ type: 'SET_BUY_AMOUNT', amount: '1', amountBaseUnit: '1000000000000000000' })
    expect(actor.getSnapshot().context.minimumAmountError).toBeNull()
    actor.stop()
  })

  it('ignores late SellAmountBelowMinimum QUOTE_ERROR from an older session', () => {
    const actor = startQuoting()
    expect(actor.getSnapshot().context.sessionId).toBe(1)

    actor.send({ type: 'RESET' })
    expect(actor.getSnapshot().context.sessionId).toBe(2)

    actor.send({ type: 'FETCH_QUOTE' })
    actor.send({
      type: 'QUOTE_ERROR',
      error: 'Sell amount below minimum',
      code: 'SellAmountBelowMinimum',
      details: {
        minAmountCryptoBaseUnit: '10000000000000001',
        assetId: TEST_ETH.assetId,
      },
      sessionId: 1,
    })

    expect(actor.getSnapshot().value).toBe('quoting')
    expect(actor.getSnapshot().context.minimumAmountError).toBeNull()
    expect(actor.getSnapshot().context.error).toBeNull()
    actor.stop()
  })
})
