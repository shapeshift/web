import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Asset } from '../types'
import { TokenSelectModal } from './TokenSelectModal'

const mocks = vi.hoisted(() => ({
  assets: [
    {
      assetId: 'eip155:1/slip44:60',
      chainId: 'eip155:1',
      symbol: 'ETH',
      name: 'Ethereum',
      precision: 18,
    },
    {
      assetId: 'eip155:1/erc20:0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
      chainId: 'eip155:1',
      symbol: 'USDC',
      name: 'USD Coin',
      precision: 6,
    },
  ],
  balances: {},
  marketData: {},
  loadingAssetIds: new Set<string>(),
  refetchSpecific: vi.fn(),
}))

vi.mock('../hooks/useAssets', () => ({
  useAssets: () => ({ data: mocks.assets, isLoading: false }),
  useChains: () => ({
    data: [{ chainId: 'eip155:1', name: 'Ethereum', nativeAsset: mocks.assets[0] }],
    isLoading: false,
  }),
}))
vi.mock('../contexts/SwapWalletContext', () => ({
  useSwapWallet: () => ({ evm: {}, bitcoin: undefined, solana: undefined }),
}))
vi.mock('../hooks/useBalances', () => ({
  useMultiChainBalances: () => ({
    data: mocks.balances,
    loadingAssetIds: mocks.loadingAssetIds,
    refetchSpecific: mocks.refetchSpecific,
  }),
}))
vi.mock('../hooks/useMarketData', () => ({ useAllMarketData: () => ({ data: mocks.marketData }) }))
vi.mock('../machines/SwapMachineContext', () => ({
  SwapMachineCtx: { useSelector: () => 'eip155:1/slip44:60' },
}))
vi.mock('react-virtuoso', () => ({
  Virtuoso: ({
    data,
    itemContent,
  }: {
    data: Asset[]
    itemContent: (index: number, asset: Asset) => ReactNode
  }) => (
    <>
      {data.map((asset, index) => (
        <div key={asset.assetId}>{itemContent(index, asset)}</div>
      ))}
    </>
  ),
}))

afterEach(cleanup)

const renderModal = (): void => {
  render(<TokenSelectModal isOpen onClose={vi.fn()} onSelect={vi.fn()} allowShapeshiftRedirect />)
}

describe('token picker search', () => {
  it.each(['ETH', ' eth ', '\tEthereum\n', ' 0xA0B86991c6218b36c1d19d4a2e9eb0ce3606eb48 '])(
    'finds a token for %j',
    (query: string): void => {
      renderModal()
      fireEvent.change(screen.getByPlaceholderText('Search for a token or paste address'), {
        target: { value: query },
      })
      const symbol = query.toLowerCase().includes('0xa0') ? 'USDC' : 'ETH'
      expect(screen.getByText(symbol, { selector: '.ssw-token-symbol' })).not.toBeNull()
      expect(screen.queryByText('No tokens found')).toBeNull()
    },
  )

  it.each(['Ethereum', ' ethereum ', '\tETHEREUM\n'])(
    'finds a chain for %j',
    (query: string): void => {
      renderModal()
      fireEvent.change(screen.getByPlaceholderText('Search chains'), { target: { value: query } })
      expect(screen.getByText('Ethereum', { selector: '.ssw-chain-name' })).not.toBeNull()
    },
  )

  it('keeps the default token list for whitespace-only searches', (): void => {
    renderModal()
    fireEvent.change(screen.getByPlaceholderText('Search for a token or paste address'), {
      target: { value: ' \t ' },
    })
    expect(screen.getByText('ETH', { selector: '.ssw-token-symbol' })).not.toBeNull()
    expect(screen.getByText('USDC', { selector: '.ssw-token-symbol' })).not.toBeNull()
  })

  it('keeps unmatched searches empty', (): void => {
    renderModal()
    fireEvent.change(screen.getByPlaceholderText('Search for a token or paste address'), {
      target: { value: 'missing-token' },
    })
    expect(screen.getByText('No tokens found')).not.toBeNull()
  })
})
