import { createContext, useContext } from 'react'

import type { BitcoinWallet } from '../chainTypes/types'

const BitcoinWalletContext = createContext<BitcoinWallet | undefined>(undefined)

export const BitcoinWalletContextProvider = BitcoinWalletContext.Provider

export const useBitcoinWallet = (): BitcoinWallet | undefined => useContext(BitcoinWalletContext)
