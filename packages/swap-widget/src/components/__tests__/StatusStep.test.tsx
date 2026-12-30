import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { describe, expect, it } from 'vitest'

import { SwapMachineCtx } from '../../machines/SwapMachineContext'
import type { Asset, QuoteResponse } from '../../types'
import { StatusStep } from '../StatusStep'

const TEST_ETH: Asset = {
  assetId: 'eip155:1/slip44:60',
  chainId: 'eip155:1',
  symbol: 'ETH',
  name: 'Ethereum',
  precision: 18,
}

const TEST_USDC: Asset = {
  assetId: 'eip155:1/erc20:0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
  chainId: 'eip155:1',
  symbol: 'USDC',
  name: 'USD Coin',
  precision: 6,
}

const TEST_BTC: Asset = {
  assetId: 'bip122:000000000019d6689c085ae165831e93/slip44:0',
  chainId: 'bip122:000000000019d6689c085ae165831e93',
  symbol: 'BTC',
  name: 'Bitcoin',
  precision: 8,
}

const Harness = ({
  sellAsset,
  errorEvent,
}: {
  sellAsset: Asset
  errorEvent: {
    error: string
    code?: string
    details?: unknown
  }
}) => {
  const actorRef = SwapMachineCtx.useActorRef()

  useEffect(() => {
    actorRef.send({ type: 'SET_SELL_ASSET', asset: sellAsset })
    actorRef.send({ type: 'SET_BUY_ASSET', asset: TEST_USDC })
    actorRef.send({
      type: 'SET_SELL_AMOUNT',
      amount: '0.001',
      amountBaseUnit: '1000000000000000',
      fiatValue: '',
    })
    actorRef.send({ type: 'FETCH_QUOTE' })
    actorRef.send({
      type: 'QUOTE_ERROR',
      ...errorEvent,
    })
  }, [actorRef, errorEvent, sellAsset])

  return <StatusStep isPayment={false} />
}

const renderStatusWithQuoteError = ({
  sellAsset = TEST_ETH,
  errorEvent,
}: {
  sellAsset?: Asset
  errorEvent: {
    error: string
    code?: string
    details?: unknown
  }
}) => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SwapMachineCtx.Provider>{children}</SwapMachineCtx.Provider>
  )

  return render(
    <Wrapper>
      <Harness sellAsset={sellAsset} errorEvent={errorEvent} />
    </Wrapper>,
  )
}

describe('StatusStep quote error display', () => {
  it('displays full-precision minimum for an 18-decimal token on SellAmountBelowMinimum', () => {
    renderStatusWithQuoteError({
      sellAsset: TEST_ETH,
      errorEvent: {
        error: 'Amount below minimum',
        code: 'SellAmountBelowMinimum',
        details: {
          minAmountCryptoBaseUnit: '10000000000000001',
          assetId: TEST_ETH.assetId,
        },
      },
    })

    expect(screen.getByText('Quote Failed')).toBeTruthy()
    expect(screen.getByText('Minimum is 0.010000000000000001 ETH')).toBeTruthy()
  })

  it('falls back to error message when SellAmountBelowMinimum belongs to a different asset', () => {
    renderStatusWithQuoteError({
      sellAsset: TEST_ETH,
      errorEvent: {
        error: 'Amount below minimum for route',
        code: 'SellAmountBelowMinimum',
        details: {
          minAmountCryptoBaseUnit: '100000',
          assetId: TEST_BTC.assetId,
        },
      },
    })

    expect(screen.getByText('Amount below minimum for route')).toBeTruthy()
    expect(screen.queryByText(/^Minimum is /)).toBeNull()
  })

  it('falls back to error message for non-minimum errors or malformed details', () => {
    renderStatusWithQuoteError({
      sellAsset: TEST_ETH,
      errorEvent: {
        error: 'No quotes available',
        code: 'NO_ROUTE',
      },
    })

    expect(screen.getByText('No quotes available')).toBeTruthy()
    expect(screen.queryByText(/^Minimum is /)).toBeNull()
  })
})

const TEST_QUOTE = {
  quoteId: 'status-q-1',
  depositAddress: 'bc1qdeposit',
  expiresAt: Date.now() + 60_000,
  sellAsset: TEST_ETH,
  buyAsset: TEST_USDC,
  steps: [{ transactionData: { type: 'evm', chainId: 1, to: '0x1', data: '0x', value: '0' } }],
  approval: { isRequired: false, spender: '', approvalTxs: [] },
} as unknown as QuoteResponse

const TrackingTimeoutHarness = ({
  txHash,
  initialRetries = 0,
}: {
  txHash?: string
  initialRetries?: number
}) => {
  const actorRef = SwapMachineCtx.useActorRef()
  const stateValue = SwapMachineCtx.useSelector(s => s.value)
  const retryCount = SwapMachineCtx.useSelector(s => s.context.retryCount)
  const currentTxHash = SwapMachineCtx.useSelector(s => s.context.txHash)

  useEffect(() => {
    actorRef.send({ type: 'SET_SELL_ASSET', asset: TEST_ETH })
    actorRef.send({ type: 'SET_BUY_ASSET', asset: TEST_USDC })
    actorRef.send({
      type: 'SET_SELL_AMOUNT',
      amount: '1',
      amountBaseUnit: '1000000000000000000',
      fiatValue: '',
    })
    actorRef.send({ type: 'FETCH_QUOTE' })
    actorRef.send({ type: 'QUOTE_SUCCESS', quote: TEST_QUOTE })
    if (txHash) {
      actorRef.send({ type: 'EXECUTE_SUCCESS', txHash })
    }
    for (let i = 0; i < initialRetries; i++) {
      actorRef.send({ type: 'TRACKING_TIMEOUT' })
      actorRef.send({ type: 'RETRY' })
    }
    actorRef.send({ type: 'TRACKING_TIMEOUT' })
  }, [actorRef, initialRetries, txHash])

  return (
    <div>
      <span data-testid='state'>{String(stateValue)}</span>
      <span data-testid='retry-count'>{retryCount}</span>
      <span data-testid='tx-hash'>{currentTxHash ?? ''}</span>
      <StatusStep isPayment={false} />
    </div>
  )
}

describe('StatusStep tracking timeout recovery', () => {
  it('shows Resume Tracking (not Retry) when txHash exists and resumes polling on click', () => {
    render(
      <SwapMachineCtx.Provider>
        <TrackingTimeoutHarness txHash='0xExistingHash' />
      </SwapMachineCtx.Provider>,
    )

    expect(screen.getByText('Still Processing')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()

    const resumeBtn = screen.getByRole('button', { name: 'Resume Tracking' }) as HTMLButtonElement
    expect(resumeBtn.disabled).toBe(false)

    fireEvent.click(resumeBtn)

    expect(screen.getByTestId('state').textContent).toBe('polling_status')
    expect(screen.getByTestId('retry-count').textContent).toBe('1')
    expect(screen.getByTestId('tx-hash').textContent).toBe('0xExistingHash')
  })

  it('does not show Resume Tracking when txHash is missing', () => {
    render(
      <SwapMachineCtx.Provider>
        <TrackingTimeoutHarness txHash={undefined} />
      </SwapMachineCtx.Provider>,
    )

    expect(screen.getByTestId('state').textContent).toBe('executing')
    expect(screen.queryByRole('button', { name: 'Resume Tracking' })).toBeNull()
  })

  it('disables Resume Tracking when retry limit is exhausted and prevents RETRY', () => {
    render(
      <SwapMachineCtx.Provider>
        <TrackingTimeoutHarness txHash='0xExistingHash' initialRetries={3} />
      </SwapMachineCtx.Provider>,
    )

    const resumeBtn = screen.getByRole('button', { name: 'Resume Tracking' }) as HTMLButtonElement
    expect(resumeBtn.disabled).toBe(true)

    fireEvent.click(resumeBtn)
    expect(screen.getByTestId('state').textContent).toBe('error')
    expect(screen.getByTestId('retry-count').textContent).toBe('3')
    expect(screen.getByRole('button', { name: 'New Swap' })).toBeTruthy()
  })
})
