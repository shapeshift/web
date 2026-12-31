import { Center, Flex, Spinner, Text } from '@chakra-ui/react'
import { useAppKitAccount, useDisconnect } from '@reown/appkit/react'
import { useState } from 'react'

import { App } from '../../App'
import { useAccount } from '../../hooks/useAccount'
import { useIsRegisteredWallet } from '../../hooks/useIsRegisteredWallet'
import { useLoginLink } from '../../hooks/useLoginLink'
import { LinkScreen, LoginScreen } from './AuthScreens'
import { PortalLayout } from './PortalLayout'
import { ProfileStep, SuccessScreen, WalletStep } from './SetupScreens'
import { Stepper } from './Stepper'
import { ErrorText, LinkButton, PrimaryButton } from './ui'

// 'home' is where a visitor lands: login when signed out, the dashboard when signed in
type Screen = 'home' | 'Profile' | 'Wallet' | 'success'

export const Portal = (): React.JSX.Element => {
  const account = useAccount()
  const { address, isConnected } = useAppKitAccount()
  const { disconnect } = useDisconnect()
  const [screen, setScreen] = useState<Screen>('home')
  const walletToCheck = !account.token && isConnected && address ? address : ''
  const registeredQuery = useIsRegisteredWallet(walletToCheck)
  const { linkToken, clearLink } = useLoginLink()

  const goHome = (): void => setScreen('home')

  const handleLogout = (): void => {
    account.logout()
    goHome()
    if (isConnected) void disconnect()
  }

  if (linkToken) {
    return (
      <PortalLayout>
        <Flex direction='column' w='full' maxW='408px'>
          <LinkScreen
            key={linkToken}
            account={account}
            linkToken={linkToken}
            onDone={() => {
              goHome()
              clearLink()
            }}
          />
        </Flex>
      </PortalLayout>
    )
  }

  const isCheckingWallet = walletToCheck !== '' && registeredQuery.data === undefined

  if ((account.token && !account.account) || isCheckingWallet) {
    const error = isCheckingWallet ? registeredQuery.error : account.error
    return (
      <PortalLayout>
        <Center flexDirection='column'>
          {error ? (
            <>
              <ErrorText>{error.message}</ErrorText>
              <PrimaryButton onClick={handleLogout}>Back to login</PrimaryButton>
            </>
          ) : (
            <Spinner color='brand.500' />
          )}
        </Center>
      </PortalLayout>
    )
  }

  const profile = account.account

  // Existing partners keep signing in with their wallet alone; new ones have to sign up first
  if (!profile && registeredQuery.data) return <App />

  if (screen === 'home' && profile?.partnerName) {
    return (
      <App
        accountAddress={profile.walletAddress ?? undefined}
        onSetupWallet={() => setScreen('Wallet')}
        onLogout={handleLogout}
      />
    )
  }

  const content = (() => {
    // Whatever the screen, a session that ended leads back here
    if (!profile) {
      return <LoginScreen account={account} isUnknownWallet={registeredQuery.data === false} />
    }
    switch (screen) {
      case 'Wallet':
        return <WalletStep account={account} onDone={() => setScreen('success')} />
      case 'success':
        return <SuccessScreen onDone={goHome} />
      default:
        return <ProfileStep account={account} onDone={() => setScreen('Wallet')} />
    }
  })()

  const isStep = profile && screen !== 'success'

  return (
    <PortalLayout>
      <Flex direction='column' align='center' w='full' maxW='408px'>
        {isStep && <Stepper current={screen === 'Wallet' ? 'Wallet' : 'Profile'} />}
        <Flex direction='column' w='full'>
          {content}
        </Flex>
        {isStep && (
          <Text mt={6} fontSize='13px' textAlign='center' color='portal.muted'>
            Signed in as {profile.email}. <LinkButton onClick={handleLogout}>Log out</LinkButton>
          </Text>
        )}
      </Flex>
    </PortalLayout>
  )
}
