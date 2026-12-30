import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { describe, expect, it } from 'vitest'

import { SwapMachineCtx } from '../../machines/SwapMachineContext'
import type { Asset, QuoteResponse } from '../../types'
import { DepositStep } from '../DepositStep'

const TEST_BTC: Asset = {
  assetId: 'bip122:000000000019d6689c085ae165831e93/slip44:0',
  chainId: 'bip122:000000000019d6689c085ae165831e93',
  symbol: 'BTC',
  name: 'Bitcoin',
  precision: 8,
}

const TEST_ETH: Asset = {
  assetId: 'eip155:1/slip44:60',
  chainId: 'eip155:1',
  symbol: 'ETH',
  name: 'Ethereum',
  precision: 18,
}

const makeDepositQuote = (quoteId = 'deposit-q-1'): QuoteResponse =>
  ({
    quoteId,
    depositAddress: 'bc1qdepositaddress',
    expiresAt: Date.now() - 1000,
    sellAsset: TEST_BTC,
    buyAsset: TEST_ETH,
    steps: [{ sellAmountCryptoBaseUnit: '10000000', buyAmountCryptoBaseUnit: '1000000000000000' }],
    approval: { isRequired: false, spender: '', approvalTxs: [] },
  }) as unknown as QuoteResponse

const Harness = ({ initialRetries = 0 }: { initialRetries?: number }) => {
  const actorRef = SwapMachineCtx.useActorRef()
  const stateValue = SwapMachineCtx.useSelector(s => s.value)
  const retryCount = SwapMachineCtx.useSelector(s => s.context.retryCount)

  useEffect(() => {
    actorRef.send({ type: 'SET_SELL_ASSET', asset: TEST_BTC })
    actorRef.send({ type: 'SET_BUY_ASSET', asset: TEST_ETH })
    actorRef.send({
      type: 'SET_SELL_AMOUNT',
      amount: '0.1',
      amountBaseUnit: '10000000',
      fiatValue: '',
    })
    actorRef.send({ type: 'SET_SEND_ADDRESS', address: 'bc1qrefund' })
    actorRef.send({ type: 'SET_RECEIVE_ADDRESS', address: '0xreceive' })
    actorRef.send({ type: 'FETCH_QUOTE', isDepositFlow: true })
    for (let i = 0; i < initialRetries; i++) {
      actorRef.send({ type: 'QUOTE_SUCCESS', quote: makeDepositQuote(`q-${i}`) })
      actorRef.send({ type: 'DEPOSIT_EXPIRED' })
      actorRef.send({ type: 'RETRY' })
    }
    actorRef.send({ type: 'QUOTE_SUCCESS', quote: makeDepositQuote('q-final') })
    actorRef.send({ type: 'DEPOSIT_EXPIRED' })
  }, [actorRef, initialRetries])

  return (
    <div>
      <span data-testid='state'>{String(stateValue)}</span>
      <span data-testid='retry-count'>{retryCount}</span>
      <DepositStep />
    </div>
  )
}

const renderDepositStep = (initialRetries = 0) => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SwapMachineCtx.Provider>{children}</SwapMachineCtx.Provider>
  )

  return render(
    <Wrapper>
      <Harness initialRetries={initialRetries} />
    </Wrapper>,
  )
}

describe('DepositStep expired quote retry limit', () => {
  it('enables Request New Quote below the retry limit and dispatches RETRY on click', () => {
    renderDepositStep(0)

    const button = screen.getByRole('button', { name: 'Request New Quote' }) as HTMLButtonElement
    expect(button.disabled).toBe(false)
    expect(screen.getByTestId('state').textContent).toBe('deposit_expired')

    fireEvent.click(button)

    expect(screen.getByTestId('state').textContent).toBe('quoting')
    expect(screen.getByTestId('retry-count').textContent).toBe('1')
  })

  it('disables Request New Quote and shows exhaustion message when retryCount reaches 3', () => {
    renderDepositStep(3)

    const button = screen.getByRole('button', { name: 'Request New Quote' }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
    expect(
      screen.getByText(
        "You've reached the maximum number of quote attempts. Start a new swap to continue.",
      ),
    ).toBeTruthy()

    fireEvent.click(button)
    expect(screen.getByTestId('state').textContent).toBe('deposit_expired')
    expect(screen.getByTestId('retry-count').textContent).toBe('3')
  })

  it('restores retryCount to 0 on New Swap (RESET)', () => {
    renderDepositStep(3)

    expect(
      (screen.getByRole('button', { name: 'Request New Quote' }) as HTMLButtonElement).disabled,
    ).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'New Swap' }))

    expect(screen.getByTestId('state').textContent).toBe('input')
    expect(screen.getByTestId('retry-count').textContent).toBe('0')
  })
})
