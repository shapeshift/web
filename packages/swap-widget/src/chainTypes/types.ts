import type { CaipNetwork } from '@reown/appkit'
import type { createAppKit } from '@reown/appkit/react'
import type { ComponentType, ReactNode } from 'react'

import type { SolanaSerializedTxTransactionData, SolanaTransactionData } from '../types'

type AppKitAdapter = NonNullable<Parameters<typeof createAppKit>[0]['adapters']>[number]

export type SwapWidgetChainType = {
  network: CaipNetwork
  createAdapter: () => AppKitAdapter
  WalletProvider: ComponentType<{ children: ReactNode }>
}

export type BitcoinSendTransactionParams = {
  to: string
  value: string
  opReturnData?: string
}

export type BitcoinWallet = {
  isConnected: boolean
  address: string | undefined
  sendTransaction: (params: BitcoinSendTransactionParams) => Promise<string>
}

export type SolanaWallet = {
  isConnected: boolean
  address: string | undefined
  sendInstructions: (txData: SolanaTransactionData) => Promise<string>
  sendSerializedTransaction: (txData: SolanaSerializedTxTransactionData) => Promise<string>
  getBalance: (address: string, tokenAddress?: string) => Promise<string>
}
