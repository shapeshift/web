import { Box, Text } from '@chakra-ui/react'
import { useEffect, useState } from 'react'

import type { UseAccountReturn } from '../../hooks/useAccount'
import { ErrorText, Field, LinkButton, PrimaryButton, Title, useSubmit } from './ui'

const RESEND_SECONDS = 60

interface LoginScreenProps {
  account: UseAccountReturn
  isUnknownWallet: boolean
}

export const LoginScreen = ({ account, isUnknownWallet }: LoginScreenProps): React.JSX.Element => {
  const [email, setEmail] = useState('')
  const [isSent, setIsSent] = useState(false)
  const { error, isLoading, onSubmit } = useSubmit(async () => {
    await account.sendLoginLink(email)
    setIsSent(true)
  })

  if (isSent)
    return (
      <CheckEmail
        email={email}
        onResend={() => account.sendLoginLink(email)}
        onChangeEmail={() => setIsSent(false)}
      />
    )

  return (
    <form onSubmit={onSubmit}>
      <Title
        sub={
          isUnknownWallet
            ? "This wallet isn't registered yet. Enter your email to create your partner account."
            : "Enter your email and we'll send you a link. No password needed."
        }
      >
        Log in or sign up
      </Title>
      <Field
        label='Email'
        type='email'
        autoComplete='email'
        placeholder='you@example.com'
        value={email}
        onChange={e => setEmail(e.target.value)}
      />
      <ErrorText>{error}</ErrorText>
      <PrimaryButton type='submit' mt={2} isLoading={isLoading} isDisabled={!email}>
        Continue
      </PrimaryButton>
      {!isUnknownWallet && (
        <Text mt={5} fontSize='14px' textAlign='center' color='portal.muted'>
          Already registered with a wallet? Connect it at the top right.
        </Text>
      )}
    </form>
  )
}

interface CheckEmailProps {
  email: string
  onResend: () => Promise<void>
  onChangeEmail: () => void
}

const CheckEmail = ({ email, onResend, onChangeEmail }: CheckEmailProps): React.JSX.Element => {
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS)
  const { error, isLoading, onSubmit } = useSubmit(async () => {
    await onResend()
    setSecondsLeft(RESEND_SECONDS)
  })

  useEffect(() => {
    if (secondsLeft === 0) return
    const timeout = setTimeout(() => setSecondsLeft(s => s - 1), 1000)
    return () => clearTimeout(timeout)
  }, [secondsLeft])

  return (
    <form onSubmit={onSubmit}>
      <Title
        sub={
          <>
            We sent a link to{' '}
            <Text as='span' color='white' fontWeight={600} wordBreak='break-word'>
              {email}
            </Text>
            . It works once and expires in 10 minutes.
          </>
        }
      >
        Check your email
      </Title>
      <ErrorText>{error}</ErrorText>
      <PrimaryButton type='submit' isLoading={isLoading} isDisabled={secondsLeft > 0}>
        {secondsLeft > 0 ? `Resend in ${secondsLeft}s` : 'Resend link'}
      </PrimaryButton>
      <Text mt={5} fontSize='15px' textAlign='center' color='portal.muted'>
        Nothing yet? Check your spam or{' '}
        <LinkButton onClick={onChangeEmail}>use another email</LinkButton>
      </Text>
    </form>
  )
}

interface LinkScreenProps {
  account: UseAccountReturn
  linkToken: string
  onDone: () => void
}

// Asks for a click because mail scanners open links on their own, which would use this one up
export const LinkScreen = ({ account, linkToken, onDone }: LinkScreenProps): React.JSX.Element => {
  const { error, isLoading, onSubmit } = useSubmit(async () => {
    try {
      await account.login(linkToken)
    } catch (err) {
      // Reopening an old email while still logged in
      if (!account.token) throw err
    }
    onDone()
  })

  if (error)
    return (
      <Box>
        <Title sub={error}>Could not log you in</Title>
        <PrimaryButton onClick={onDone}>Get a new link</PrimaryButton>
      </Box>
    )

  return (
    <form onSubmit={onSubmit}>
      <Title sub='Click continue to finish logging in.'>Welcome</Title>
      <PrimaryButton type='submit' isLoading={isLoading}>
        Continue
      </PrimaryButton>
    </form>
  )
}
