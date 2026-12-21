import { createContext, useContext } from 'react'

import type { SolanaWallet } from '../chainTypes/types'

const SolanaWalletContext = createContext<SolanaWallet | undefined>(undefined)

export const SolanaWalletContextProvider = SolanaWalletContext.Provider

export const useSolanaWallet = (): SolanaWallet | undefined => useContext(SolanaWalletContext)
