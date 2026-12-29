import { Center, Flex, Spinner } from '@chakra-ui/react'
import { useAppKitAccount, useDisconnect } from '@reown/appkit/react'
import { useState } from 'react'

import { App } from '../../App'
import type { Credentials } from '../../hooks/useAccount'
import { useAccount } from '../../hooks/useAccount'
import { useIsRegisteredWallet } from '../../hooks/useIsRegisteredWallet'
import { AccountStep, LoginScreen, ResetScreen, VerifyStep } from './AuthScreens'
import { PortalLayout } from './PortalLayout'
import { ProfileStep, SuccessScreen, WalletStep } from './SetupScreens'
import type { Step } from './Stepper'
import { Stepper } from './Stepper'
import { ErrorText, PrimaryButton } from './ui'

// 'home' is where a visitor lands: login when signed out, the dashboard when signed in
type Screen = 'home' | 'reset' | 'success' | Step

export const Portal = (): React.JSX.Element => {
  const account = useAccount()
  const { address, isConnected } = useAppKitAccount()
  const { disconnect } = useDisconnect()
  const [screen, setScreen] = useState<Screen>('home')
  const walletToCheck = !account.token && isConnected && address ? address : ''
  const registeredQuery = useIsRegisteredWallet(walletToCheck)
  const [credentials, setCredentials] = useState<Credentials | null>(null)

  const goHome = (): void => setScreen('home')

  const handleLogout = (): void => {
    account.logout()
    goHome()
    if (isConnected) void disconnect()
  }

  const handleCredentials = (next: Credentials): void => {
    setCredentials(next)
    setScreen('Verify')
  }

  const isCheckingWallet =
    screen === 'home' && walletToCheck !== '' && registeredQuery.data === undefined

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
  const isSignedOut = !profile

  // Existing partners keep signing in with their wallet alone; new ones have to sign up first
  if (screen === 'home' && isSignedOut && registeredQuery.data) return <App />

  if (screen === 'home' && profile?.partnerName) {
    return (
      <App
        accountAddress={profile.walletAddress ?? undefined}
        onSetupWallet={() => setScreen('Wallet')}
        onLogout={handleLogout}
      />
    )
  }

  // A refresh between Verify and Profile lands here: signed in, profile still empty
  const current: Screen = screen === 'home' && profile ? 'Profile' : screen

  const content = (() => {
    switch (current) {
      case 'Account':
        return <AccountStep account={account} onDone={handleCredentials} onLogin={goHome} />
      case 'Verify':
        return credentials ? (
          <VerifyStep
            account={account}
            credentials={credentials}
            onDone={() => {
              setCredentials(null)
              goHome()
            }}
          />
        ) : null
      case 'Profile':
        return <ProfileStep account={account} onDone={() => setScreen('Wallet')} />
      case 'Wallet':
        return <WalletStep account={account} onDone={() => setScreen('success')} />
      case 'success':
        return <SuccessScreen onDone={goHome} />
      case 'reset':
        return <ResetScreen account={account} onLogin={goHome} />
      default:
        return (
          <LoginScreen
            account={account}
            isUnknownWallet={registeredQuery.data === false}
            onUnverified={handleCredentials}
            onSignUp={() => setScreen('Account')}
            onForgot={() => setScreen('reset')}
          />
        )
    }
  })()

  const isStep =
    current === 'Account' || current === 'Verify' || current === 'Profile' || current === 'Wallet'

  return (
    <PortalLayout>
      <Flex direction='column' align='center' w='full' maxW='408px'>
        {isStep && <Stepper current={current} />}
        <Flex direction='column' w='full'>
          {content}
        </Flex>
      </Flex>
    </PortalLayout>
  )
}
