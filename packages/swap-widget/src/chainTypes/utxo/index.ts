import { bitcoin } from '@reown/appkit/networks'
import { BitcoinAdapter } from '@reown/appkit-adapter-bitcoin'

import type { SwapWidgetChainType } from '../types'
import { BitcoinWalletProvider } from './BitcoinWalletProvider'

export const utxo: SwapWidgetChainType = {
  network: bitcoin,
  createAdapter: () => new BitcoinAdapter(),
  WalletProvider: BitcoinWalletProvider,
}
