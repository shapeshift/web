import { solana as solanaNetwork } from '@reown/appkit/networks'
import { SolanaAdapter } from '@reown/appkit-adapter-solana/react'

import type { SwapWidgetChainType } from '../types'
import { SolanaWalletProvider } from './SolanaWalletProvider'

export const solana: SwapWidgetChainType = {
  network: solanaNetwork,
  createAdapter: () => new SolanaAdapter(),
  WalletProvider: SolanaWalletProvider,
}
