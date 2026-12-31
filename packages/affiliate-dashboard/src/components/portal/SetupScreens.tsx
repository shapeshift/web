import { Box, Button, Flex, Icon, Text } from '@chakra-ui/react'
import { useAppKit, useAppKitAccount } from '@reown/appkit/react'
import { useEffect, useRef, useState } from 'react'

import type { UseAccountReturn } from '../../hooks/useAccount'
import { useAffiliateActions } from '../../hooks/useAffiliateActions'
import { useAffiliateConfig } from '../../hooks/useAffiliateConfig'
import { useSiweAuth } from '../../hooks/useSiweAuth'
import { shortenAddress, suggestPartnerCode } from '../../lib/format'
import { ActionMessage } from '../settings/ActionMessage'
import { RegisterCard } from '../settings/RegisterCard'
import { DuotoneIcon } from './DuotoneIcon'
import { ErrorText, Field, LinkButton, PrimaryButton, Title, useSubmit } from './ui'

interface StepProps {
  account: UseAccountReturn
  onDone: () => void
}

export const ProfileStep = ({ account, onDone }: StepProps): React.JSX.Element => {
  const [name, setName] = useState(account.account?.name ?? '')
  const [partnerName, setPartnerName] = useState(account.account?.partnerName ?? '')
  const [telegram, setTelegram] = useState(account.account?.telegram ?? '')
  const { error, isLoading, onSubmit } = useSubmit(async () => {
    await account.updateProfile({ name, partnerName, telegram: telegram.trim() || undefined })
    onDone()
  })

  return (
    <form onSubmit={onSubmit}>
      <Title>Profile setup</Title>
      <Field label='Name' placeholder='Name' value={name} onChange={e => setName(e.target.value)} />
      <Field
        label='Partner name'
        placeholder='Partner name'
        value={partnerName}
        onChange={e => setPartnerName(e.target.value)}
      />
      <Field
        label='Telegram handle'
        isOptional
        placeholder='@handle'
        help="We'll use this for support and to tell you about new routes and chains."
        value={telegram}
        onChange={e => setTelegram(e.target.value)}
      />
      <ErrorText>{error}</ErrorText>
      <PrimaryButton
        type='submit'
        mt={2}
        isLoading={isLoading}
        isDisabled={!name.trim() || !partnerName.trim()}
      >
        Save profile
      </PrimaryButton>
    </form>
  )
}

export const WalletStep = ({ account, onDone }: StepProps): React.JSX.Element => {
  const { open } = useAppKit()
  const { address = '', isConnected } = useAppKitAccount()
  const siwe = useSiweAuth()
  const { linkWallet } = account
  const [linkError, setLinkError] = useState<string | null>(null)
  const linkingAddress = useRef<string | null>(null)

  const isLinked =
    isConnected && account.account?.walletAddress?.toLowerCase() === address.toLowerCase()
  const configQuery = useAffiliateConfig(isLinked ? address : '')
  const actions = useAffiliateActions({ affiliateAddress: address, authHeaders: siwe.authHeaders })

  const isRegistered = isLinked && Boolean(configQuery.data)
  // An unregistered wallet resolves to undefined, which React Query reports as an error rather than a success
  const isUnregistered = isLinked && configQuery.isFetched && !configQuery.data
  const needsSignature = isConnected && !isRegistered && !siwe.isAuthenticated

  // Another wallet starts clean: the previous one's error does not apply to it
  useEffect(() => {
    linkingAddress.current = null
    setLinkError(null)
  }, [address])

  // The signature proves the wallet; linking follows from it without a second click
  useEffect(() => {
    if (!siwe.isAuthenticated || isLinked || linkingAddress.current === address) return
    linkingAddress.current = address
    setLinkError(null)
    linkWallet(siwe.authHeaders).catch((err: Error) => {
      if (linkingAddress.current === address) setLinkError(err.message)
    })
  }, [siwe.isAuthenticated, siwe.authHeaders, isLinked, address, linkWallet])

  const status = !isConnected
    ? 'Not connected'
    : `${shortenAddress(address)} · ${isLinked ? 'Linked' : 'Connected'}`

  return (
    <Box>
      <Title sub='Connect an EVM wallet to receive your affiliate rewards.'>Wallet setup</Title>
      <Flex
        align='center'
        gap='14px'
        px={4}
        py='14px'
        borderRadius='16px'
        bg='portal.surface'
        border='1px solid'
        borderColor='portal.border'
      >
        <Flex boxSize='46px' align='center' justify='center' borderRadius='12px' bg='portal.input'>
          <DuotoneIcon name='wallet' />
        </Flex>
        <Box flex={1} minW={0}>
          <Text fontSize='15px' fontWeight={600}>
            EVM Wallet
          </Text>
          <Text fontSize='13px' color={isLinked ? 'success' : 'portal.muted'}>
            {status}
          </Text>
        </Box>
        <Button
          h='38px'
          borderRadius='10px'
          fontSize='14px'
          color='white'
          bg='portal.raised'
          _hover={{ bg: 'rgba(200, 225, 249, 0.16)' }}
          onClick={() => void open()}
        >
          {isConnected ? 'Change' : 'Connect wallet'}
        </Button>
      </Flex>
      <Text mt={2} mb={6} fontSize='13px' textAlign='center' color='portal.muted'>
        You can change your payout address later in Settings.
      </Text>

      <ErrorText>{linkError ?? siwe.error}</ErrorText>

      {needsSignature && (
        <PrimaryButton isLoading={siwe.isAuthenticating} onClick={() => void siwe.signIn()}>
          Sign to link this wallet
        </PrimaryButton>
      )}

      {isUnregistered && siwe.isAuthenticated && (
        <Flex direction='column' gap={3}>
          {actions.message && (
            <ActionMessage message={actions.message} onDismiss={() => actions.clearMessage()} />
          )}
          <RegisterCard
            address={shortenAddress(address)}
            defaultPartnerCode={suggestPartnerCode(account.account?.partnerName ?? '')}
            isLoading={actions.isLoading}
            onRegister={args => actions.register(args)}
            onValidationError={message => actions.setMessage(message)}
          />
        </Flex>
      )}

      {isRegistered ? (
        <PrimaryButton onClick={onDone}>Continue</PrimaryButton>
      ) : (
        <Text mt={6} fontSize='15px' textAlign='center'>
          <LinkButton onClick={onDone}>Do it later</LinkButton>
        </Text>
      )}
    </Box>
  )
}

export const SuccessScreen = ({ onDone }: { onDone: () => void }): React.JSX.Element => (
  <Box textAlign='center'>
    <Icon viewBox='0 8 29.5 32' w='72px' h='78px' mb={7} aria-label='ShapeShift'>
      <path
        fill='currentColor'
        d='M29.4538 8.99139C29.4538 8.44062 29.015 8 28.4665 8C27.918 8 28.2471 8 28.1374 8.05508H28.0826L19.581 11.6351H9.98248L1.37122 8.05508C1.26152 8.05508 1.15183 8 0.987279 8C0.438791 8 0 8.44062 0 8.99139C0 9.54217 0 9.04647 0 9.10155C0 9.15663 1.97456 21.2186 1.97456 21.2186L0.0548487 27.7728C0.0548487 27.938 0.0548487 27.9931 0.0548487 28.1033C0.0548487 28.4888 0.274244 28.8193 0.548488 28.9845L6.80125 32.179C9.3243 33.7212 10.3664 35.4836 12.2861 37.7418L13.9316 39.6145V39.7246C14.2058 39.8898 14.4252 40 14.6995 40C14.9737 40 15.248 39.8898 15.4125 39.6695L17.058 37.7418C18.9777 35.4836 20.0198 33.7212 22.5429 32.179L28.7956 28.9845C29.1247 28.8193 29.2893 28.4888 29.2893 28.1033C29.2893 27.7177 29.2893 27.938 29.2893 27.8279L27.3696 21.2737L29.3441 9.15663C29.3441 9.15663 29.3441 9.10155 29.3441 9.04647L29.4538 8.99139ZM26.5468 11.4699L25.4498 18.2444L21.8298 13.5077L26.6017 11.525L26.5468 11.4699ZM10.2567 14.1687H19.1422L23.585 20.0069H5.81397L10.2567 14.1687ZM14.7543 29.6454L6.47216 22.5404H23.0365L14.7543 29.6454ZM7.67883 13.4527L4.05881 18.1893L2.96184 11.4148L7.73368 13.3976L7.67883 13.4527ZM2.90699 27.1119L3.94911 23.9725L11.0246 30.3064L2.90699 27.1119ZM14.7543 36.0344L11.6279 32.2892L14.7543 32.7298L17.8807 32.2892L14.7543 36.0344ZM18.4292 30.3064L25.5047 23.9725L26.5468 27.1119L18.4292 30.3064Z'
      />
    </Icon>
    <Title sub='Your ShapeShift account is ready.'>You&apos;re all set</Title>
    <PrimaryButton onClick={onDone}>Go to dashboard</PrimaryButton>
  </Box>
)
