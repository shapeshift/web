import { createContext, useContext } from 'react'

import type { BitcoinWallet, SolanaWallet } from '../chainTypes/types'
import type { UseEvmSigningResult } from '../hooks/useEvmSigning'

export type SwapWalletContextValue = {
  // The connected wallet address, or the deposit flow's refund address
  sendAddress: string | undefined
  // Absent on a deposit flow, where nothing is signed
  walletSendAddress: string | undefined
  setCustomRefundAddress: (address: string) => void
  receiveAddress: string | undefined
  isReceiveAddressResolving: boolean
  // A locked address the buy chain rejects - nothing can be quoted until the integrator fixes it
  isReceiveAddressBlocked: boolean
  customReceiveAddress: string
  setCustomReceiveAddress: (address: string) => void
  evm: UseEvmSigningResult
  // Absent when the integrator didn't enable the chain type
  bitcoin: BitcoinWallet | undefined
  solana: SolanaWallet | undefined
  canSignSellChain: boolean
}

const SwapWalletContext = createContext<SwapWalletContextValue | null>(null)

export const SwapWalletProvider = SwapWalletContext.Provider

export const useSwapWallet = (): SwapWalletContextValue => {
  const ctx = useContext(SwapWalletContext)
  if (!ctx) throw new Error('useSwapWallet must be used within SwapWalletProvider')
  return ctx
}
