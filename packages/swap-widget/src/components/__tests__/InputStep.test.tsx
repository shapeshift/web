import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { describe, expect, it, vi } from 'vitest'

import type { SwapWalletContextValue } from '../../contexts/SwapWalletContext'
import { SwapWalletProvider } from '../../contexts/SwapWalletContext'
import type { SwapDisplayValues } from '../../hooks/useSwapDisplayValues'
import { SwapMachineCtx } from '../../machines/SwapMachineContext'
import type { Asset } from '../../types'
import { InputStep } from '../InputStep'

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

const makeWallet = (): SwapWalletContextValue => ({
  sendAddress: '0x3333333333333333333333333333333333333333',
  walletSendAddress: '0x3333333333333333333333333333333333333333',
  setCustomRefundAddress: vi.fn(),
  receiveAddress: '0x4444444444444444444444444444444444444444',
  isReceiveAddressResolving: false,
  isReceiveAddressBlocked: false,
  customReceiveAddress: '',
  setCustomReceiveAddress: vi.fn(),
  evm: {
    address: '0x3333333333333333333333333333333333333333',
    isConnected: true,
    walletClient: undefined,
  },
  bitcoin: undefined,
  solana: undefined,
  canSignSellChain: true,
})

const makeDisplayValues = (overrides?: Partial<SwapDisplayValues>): SwapDisplayValues => ({
  rates: undefined,
  minimumAmountError: undefined,
  isLoadingRates: false,
  ratesError: null,
  sellAssetBalance: undefined,
  isSellBalanceLoading: false,
  refetchSellBalance: undefined,
  buyAssetBalance: undefined,
  isBuyBalanceLoading: false,
  refetchBuyBalance: undefined,
  sellChainInfo: undefined,
  buyChainInfo: undefined,
  displayRate: undefined,
  buyAmount: undefined,
  isExactOutput: false,
  sellAmountBaseUnit: '1000000000000000',
  hasInsufficientBalance: false,
  sellChainNativeAsset: undefined,
  networkFeeDisplay: undefined,
  sellUsdValue: '$2.00',
  buyUsdValue: '$0.00',
  sellAssetUsdPrice: '2000',
  buyAssetUsdPrice: '1',
  sellBalanceFiatValue: undefined,
  buyBalanceFiatValue: undefined,
  ...overrides,
})

const renderInputStep = ({
  sellAsset = TEST_ETH,
  minimumAmountError,
}: {
  sellAsset?: Asset
  minimumAmountError: SwapDisplayValues['minimumAmountError']
}) => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <SwapMachineCtx.Provider
      options={{
        input: undefined,
      }}
    >
      <SwapWalletProvider value={makeWallet()}>{children}</SwapWalletProvider>
    </SwapMachineCtx.Provider>
  )

  return render(
    <Wrapper>
      <TestHarness sellAsset={sellAsset} minimumAmountError={minimumAmountError} />
    </Wrapper>,
  )
}

const TestHarness = ({
  sellAsset,
  minimumAmountError,
}: {
  sellAsset: Asset
  minimumAmountError: SwapDisplayValues['minimumAmountError']
}) => {
  const actorRef = SwapMachineCtx.useActorRef()
  const currentSellAssetId = SwapMachineCtx.useSelector(s => s.context.sellAsset.assetId)

  useEffect(() => {
    if (currentSellAssetId !== sellAsset.assetId) {
      actorRef.send({ type: 'SET_SELL_ASSET', asset: sellAsset })
    }
    actorRef.send({
      type: 'SET_SELL_AMOUNT',
      amount: '0.001',
      amountBaseUnit: '1000000000000000',
      fiatValue: '',
    })
  }, [actorRef, currentSellAssetId, sellAsset])

  return (
    <InputStep
      displayValues={makeDisplayValues({ minimumAmountError })}
      onOpenTokenModal={vi.fn()}
      onSellAmountChange={vi.fn()}
      onBuyAmountChange={vi.fn()}
      onToggleSellFiat={vi.fn()}
      onSwapTokens={vi.fn()}
      onSelectRate={vi.fn()}
      onButtonClick={vi.fn()}
      isBuyAssetLocked={false}
      isBuyAmountLocked={false}
      isReceiveAddressLocked={false}
      allowShapeshiftRedirect={false}
    />
  )
}

describe('InputStep minimum amount display', () => {
  it('preserves full precision for an 18-decimal token with 10000000000000001 base units', () => {
    renderInputStep({
      sellAsset: TEST_ETH,
      minimumAmountError: {
        assetId: TEST_ETH.assetId,
        minAmountCryptoBaseUnit: '10000000000000001',
      },
    })

    expect(screen.getByRole('button', { name: 'Minimum is 0.010000000000000001 ETH' })).toBeTruthy()
  })

  it('preserves minimums requiring more than eight decimal places', () => {
    renderInputStep({
      sellAsset: TEST_ETH,
      minimumAmountError: {
        assetId: TEST_ETH.assetId,
        minAmountCryptoBaseUnit: '12345678901',
      },
    })

    expect(screen.getByRole('button', { name: 'Minimum is 0.000000012345678901 ETH' })).toBeTruthy()
  })

  it('formats minimums for tokens with fewer decimals such as 6', () => {
    renderInputStep({
      sellAsset: TEST_USDC,
      minimumAmountError: {
        assetId: TEST_USDC.assetId,
        minAmountCryptoBaseUnit: '1500001',
      },
    })

    expect(screen.getByRole('button', { name: 'Minimum is 1.500001 USDC' })).toBeTruthy()
  })

  it('formats exact whole-token minimums without trailing zeros', () => {
    renderInputStep({
      sellAsset: TEST_ETH,
      minimumAmountError: {
        assetId: TEST_ETH.assetId,
        minAmountCryptoBaseUnit: '2000000000000000000',
      },
    })

    expect(screen.getByRole('button', { name: 'Minimum is 2 ETH' })).toBeTruthy()
  })

  it('does not display a minimum belonging to a different sell asset', () => {
    renderInputStep({
      sellAsset: TEST_ETH,
      minimumAmountError: {
        assetId: TEST_BTC.assetId,
        minAmountCryptoBaseUnit: '100000',
      },
    })

    expect(screen.queryByRole('button', { name: /^Minimum is / })).toBeNull()
  })
})
