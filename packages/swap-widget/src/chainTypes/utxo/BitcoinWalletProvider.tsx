import { useAppKitAccount, useAppKitProvider } from '@reown/appkit/react'
import type { BitcoinConnector } from '@reown/appkit-adapter-bitcoin'
import type { ReactNode } from 'react'
import { useCallback, useMemo } from 'react'

import {
  broadcastBitcoinTx,
  getBitcoinFeePerByte,
  getBitcoinTxHex,
  getBitcoinUtxos,
} from '../../api/unchained'
import { BitcoinWalletContextProvider } from '../../contexts/BitcoinWalletContext'
import { buildTransferPsbt, finalizeSignedPsbt } from '../../utils/bitcoinPsbt'
import { getErrorMessage, isUserRejection } from '../../utils/errors'
import type { BitcoinSendTransactionParams, BitcoinWallet } from '../types'

type SignInput = {
  address: string
  index: number
  sighashTypes?: number[]
}

type BitcoinConnectorExtended = BitcoinConnector & {
  wallet?: { id?: string }
  signPSBT?: (params: {
    psbt: string
    signInputs: SignInput[]
    broadcast?: boolean
  }) => Promise<string | { txid?: string; psbt?: string }>
}

// AppKit forwards only the first signInputs index to Leather, while omitting it has Leather sign all inputs
const LEATHER_PROVIDER_ID = 'LeatherProvider'

const toWalletError = (error: unknown): unknown =>
  isUserRejection(getErrorMessage(error, '')) ? new Error('Transaction rejected by user') : error

export const BitcoinWalletProvider = ({ children }: { children: ReactNode }) => {
  const { walletProvider } = useAppKitProvider<BitcoinConnector>('bip122')
  const provider = walletProvider as BitcoinConnectorExtended | undefined

  const {
    address: appKitBtcAddress,
    allAccounts: btcAccounts,
    isConnected: isBtcConnected,
  } = useAppKitAccount({ namespace: 'bip122' })

  const address = useMemo(() => {
    if (!provider || !isBtcConnected) return undefined
    return appKitBtcAddress ?? btcAccounts[0]?.address
  }, [provider, isBtcConnected, appKitBtcAddress, btcAccounts])

  const sendTransaction = useCallback(
    async (params: BitcoinSendTransactionParams): Promise<string> => {
      if (!provider?.signPSBT || !address) throw new Error('Bitcoin wallet not connected')
      if (address.toLowerCase().startsWith('bc1p')) {
        throw new Error('Swapping from a taproot (bc1p) address is not supported yet')
      }

      const [utxos, feePerByte] = await Promise.all([
        getBitcoinUtxos(address),
        getBitcoinFeePerByte(),
      ])

      const { psbt, signInputs } = await buildTransferPsbt({
        address,
        publicKey: btcAccounts.find(account => account.address === address)?.publicKey,
        utxos,
        getPrevTxHex: getBitcoinTxHex,
        to: params.to,
        amount: BigInt(params.value),
        opReturnData: params.opReturnData,
        feePerByte,
      })

      const signed = await provider
        .signPSBT({
          psbt,
          signInputs: provider.wallet?.id === LEATHER_PROVIDER_ID ? [] : signInputs,
          broadcast: false,
        })
        .catch(error => {
          throw toWalletError(error)
        })

      const signedPsbt = typeof signed === 'string' ? signed : signed?.psbt
      if (!signedPsbt) throw new Error('Wallet did not return a signed transaction')

      const { txHex, txid } = finalizeSignedPsbt({ builtPsbt: psbt, signedPsbt })
      await broadcastBitcoinTx(txHex)

      return txid
    },
    [provider, address, btcAccounts],
  )

  const wallet = useMemo<BitcoinWallet>(
    () => ({ isConnected: !!provider && !!address, address, sendTransaction }),
    [provider, address, sendTransaction],
  )

  return <BitcoinWalletContextProvider value={wallet}>{children}</BitcoinWalletContextProvider>
}
