import type { FC } from 'react'
import { useMemo } from 'react'

import { EIP712MessageDisplay } from '@/plugins/walletConnectToDapps/components/modals/EIP712MessageDisplay'
import { WalletConnectSigningModal } from '@/plugins/walletConnectToDapps/components/WalletConnectSigningModal/WalletConnectSigningModal'
import { useWalletConnectState } from '@/plugins/walletConnectToDapps/hooks/useWalletConnectState'
import type { EthSignTypedDataCallRequest } from '@/plugins/walletConnectToDapps/types'
import { getTypedDataDomainChainStatus } from '@/plugins/walletConnectToDapps/utils'
import type { WalletConnectRequestModalProps } from '@/plugins/walletConnectToDapps/WalletConnectModalManager'

export const EIP155SignTypedDataConfirmation: FC<
  WalletConnectRequestModalProps<EthSignTypedDataCallRequest>
> = ({ onConfirm, onReject, state, topic }) => {
  const { message, chainId } = useWalletConnectState(state)

  const isDomainChainMismatch = useMemo(() => {
    if (!message || !chainId) return false
    try {
      return getTypedDataDomainChainStatus(JSON.parse(message), chainId).status === 'mismatch'
    } catch {
      return false
    }
  }, [message, chainId])

  if (!message || !chainId) return null

  return (
    <WalletConnectSigningModal
      onConfirm={onConfirm}
      onReject={onReject}
      state={state}
      topic={topic}
      isConfirmDisabled={isDomainChainMismatch}
    >
      <EIP712MessageDisplay message={message} requestChainId={chainId} />
    </WalletConnectSigningModal>
  )
}
