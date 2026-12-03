import { VStack } from '@chakra-ui/react'
import { useMutation } from '@tanstack/react-query'
import type { FC, ReactNode } from 'react'
import type { UseFormReturn } from 'react-hook-form'

import { WalletConnectModalSigningFooter } from './WalletConnectModalSigningFooter'

import { DialogBody } from '@/components/Modal/components/DialogBody'
import { PeerMeta } from '@/plugins/walletConnectToDapps/components/PeerMeta'
import { useWalletConnectState } from '@/plugins/walletConnectToDapps/hooks/useWalletConnectState'
import type {
  CustomTransactionData,
  TransactionParams,
  WalletConnectState,
} from '@/plugins/walletConnectToDapps/types'

type WalletConnectSigningModalProps = {
  onConfirm: (customTransactionData?: CustomTransactionData) => Promise<void>
  onReject: () => Promise<void>
  state: WalletConnectState
  topic: string
  children: ReactNode
  transaction?: TransactionParams
  formContext?: UseFormReturn<CustomTransactionData>
  isConfirmDisabled?: boolean
}

export const WalletConnectSigningModal: FC<WalletConnectSigningModalProps> = ({
  onConfirm,
  onReject,
  state,
  topic,
  children,
  transaction,
  formContext,
  isConfirmDisabled,
}) => {
  const { accountId } = useWalletConnectState(state)
  const peerMetadata = state.sessionsByTopic[topic]?.peer.metadata

  const { mutate: handleConfirm, isPending: isConfirmPending } = useMutation({
    mutationFn: onConfirm,
  })

  const { mutate: handleReject, isPending: isRejectPending } = useMutation({
    mutationFn: onReject,
  })

  if (!accountId) return null

  return (
    <VStack spacing={0} align='stretch' flex={1} minHeight={0}>
      {peerMetadata && <PeerMeta metadata={peerMetadata} />}
      <DialogBody flex={1} overflow='auto' minHeight={0} pb={6}>
        {children}
      </DialogBody>
      <WalletConnectModalSigningFooter
        accountId={accountId}
        transaction={transaction}
        onConfirm={handleConfirm}
        onReject={handleReject}
        isSubmitting={isConfirmPending || isRejectPending}
        formContext={formContext}
        isConfirmDisabled={isConfirmDisabled}
      />
    </VStack>
  )
}
