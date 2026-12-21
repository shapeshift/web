import { useAppKitProvider } from '@reown/appkit/react'
import type { Provider } from '@reown/appkit-adapter-solana/react'
import { useAppKitConnection } from '@reown/appkit-adapter-solana/react'
import { Connection } from '@solana/web3.js'
import type { ReactNode } from 'react'
import { useMemo } from 'react'

import { SolanaWalletContextProvider } from '../../contexts/SolanaWalletContext'
import type { SolanaWallet } from '../types'
import { getSolanaBalance } from './balance'
import type { SolanaSigner } from './transactions'
import { sendInstructions, sendSerializedTransaction } from './transactions'

const SOLANA_PUBLIC_RPC = 'https://api.mainnet-beta.solana.com'

let publicConnection: Connection | undefined
const getPublicConnection = (): Connection =>
  (publicConnection ??= new Connection(SOLANA_PUBLIC_RPC, 'confirmed'))

const getAddress = (provider: Provider | undefined): string | undefined => {
  try {
    const publicKey = provider?.publicKey
    return publicKey?.toBase58?.() ?? publicKey?.toString?.()
  } catch {
    return undefined
  }
}

export const SolanaWalletProvider = ({ children }: { children: ReactNode }) => {
  const { walletProvider } = useAppKitProvider<Provider>('solana')
  const { connection } = useAppKitConnection()

  const wallet = useMemo<SolanaWallet>(() => {
    const address = getAddress(walletProvider)
    const signer: SolanaSigner | undefined =
      walletProvider && address && connection
        ? { provider: walletProvider, address, connection }
        : undefined

    const requireSigner = (): SolanaSigner => {
      if (!signer) throw new Error('Solana wallet not connected')
      return signer
    }

    return {
      isConnected: !!signer,
      address,
      sendInstructions: txData => sendInstructions(txData, requireSigner()),
      sendSerializedTransaction: txData => sendSerializedTransaction(txData, requireSigner()),
      getBalance: (balanceAddress, tokenAddress) =>
        getSolanaBalance(connection ?? getPublicConnection(), balanceAddress, tokenAddress),
    }
  }, [walletProvider, connection])

  return <SolanaWalletContextProvider value={wallet}>{children}</SolanaWalletContextProvider>
}
