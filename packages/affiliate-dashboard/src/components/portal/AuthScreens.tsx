import { Text } from '@chakra-ui/react'
import { useEffect, useState } from 'react'

import type { Credentials, UseAccountReturn } from '../../hooks/useAccount'
import {
  CodeField,
  ErrorText,
  Field,
  isPasswordValid,
  LinkButton,
  PasswordField,
  PasswordRules,
  PrimaryButton,
  Title,
  useSubmit,
} from './ui'

const RESEND_SECONDS = 60

interface LoginScreenProps {
  account: UseAccountReturn
  isUnknownWallet: boolean
  onUnverified: (credentials: Credentials) => void
  onSignUp: () => void
  onForgot: () => void
}

export const LoginScreen = ({
  account,
  isUnknownWallet,
  onUnverified,
  onSignUp,
  onForgot,
}: LoginScreenProps) => {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { error, isLoading, onSubmit } = useSubmit(async () => {
    const isVerified = await account.login({ email, password })
    if (!isVerified) onUnverified({ email, password })
  })

  return (
    <form onSubmit={onSubmit}>
      <Title
        sub={
          isUnknownWallet
            ? "This wallet isn't registered yet. Sign up to create your partner account."
            : undefined
        }
      >
        Log in
      </Title>
      <Field
        label='Email'
        type='email'
        autoComplete='email'
        placeholder='you@example.com'
        value={email}
        onChange={e => setEmail(e.target.value)}
      />
      <PasswordField
        label='Password'
        autoComplete='current-password'
        placeholder='Password'
        value={password}
        onChange={e => setPassword(e.target.value)}
      />
      <ErrorText>{error}</ErrorText>
      <PrimaryButton type='submit' mt={2} isLoading={isLoading} isDisabled={!email || !password}>
        Log in
      </PrimaryButton>
      <Text mt={5} fontSize='15px' textAlign='center' color='portal.muted'>
        Don&apos;t have an account? <LinkButton onClick={onSignUp}>Sign Up</LinkButton>
      </Text>
      <Text mt='14px' fontSize='14px' textAlign='center'>
        <LinkButton onClick={onForgot}>Forgot your password?</LinkButton>
      </Text>
    </form>
  )
}

interface AccountStepProps {
  account: UseAccountReturn
  onDone: (credentials: Credentials) => void
  onLogin: () => void
}

export const AccountStep = ({ account, onDone, onLogin }: AccountStepProps) => {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const { error, isLoading, onSubmit } = useSubmit(async () => {
    await account.signUp({ email, password })
    onDone({ email, password })
  })

  return (
    <form onSubmit={onSubmit}>
      <Title>Sign up</Title>
      <Field
        label='Email'
        type='email'
        autoComplete='email'
        placeholder='you@example.com'
        value={email}
        onChange={e => setEmail(e.target.value)}
      />
      <PasswordField
        label='Password'
        autoComplete='new-password'
        placeholder='Password'
        value={password}
        onChange={e => setPassword(e.target.value)}
      />
      <PasswordField
        label='Repeat password'
        autoComplete='new-password'
        placeholder='Repeat password'
        value={repeat}
        onChange={e => setRepeat(e.target.value)}
      />
      <PasswordRules password={password} />
      <ErrorText>{repeat && repeat !== password ? 'Passwords do not match' : error}</ErrorText>
      <PrimaryButton
        type='submit'
        isLoading={isLoading}
        isDisabled={!email || !isPasswordValid(password) || password !== repeat}
      >
        Create account
      </PrimaryButton>
      <Text mt={5} fontSize='15px' textAlign='center' color='portal.muted'>
        Already have an account? <LinkButton onClick={onLogin}>Log in</LinkButton>
      </Text>
    </form>
  )
}

const ResendCode = ({ onResend }: { onResend: () => Promise<void> }): React.JSX.Element => {
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (secondsLeft === 0) return
    const timeout = setTimeout(() => setSecondsLeft(s => s - 1), 1000)
    return () => clearTimeout(timeout)
  }, [secondsLeft])

  const handleClick = (): void => {
    setError(null)
    onResend()
      .then(() => setSecondsLeft(RESEND_SECONDS))
      .catch((err: Error) => setError(err.message))
  }

  return (
    <Text mt={5} fontSize='15px' textAlign='center' color='portal.muted'>
      {error ?? "You haven't received a code?"}{' '}
      <LinkButton isDisabled={secondsLeft > 0} onClick={handleClick}>
        {secondsLeft > 0 ? `Resend in ${secondsLeft}s` : 'Resend code'}
      </LinkButton>
    </Text>
  )
}

interface VerifyStepProps {
  account: UseAccountReturn
  credentials: Credentials
  onDone: () => void
}

export const VerifyStep = ({ account, credentials, onDone }: VerifyStepProps) => {
  const [code, setCode] = useState('')
  const { error, isLoading, onSubmit } = useSubmit(async () => {
    await account.verify({ ...credentials, code })
    onDone()
  })

  return (
    <form onSubmit={onSubmit}>
      <Title sub={`An email with the code was sent to ${credentials.email}.`}>
        Verify your account
      </Title>
      <CodeField value={code} onChange={setCode} />
      <ErrorText>{error}</ErrorText>
      <PrimaryButton type='submit' isLoading={isLoading} isDisabled={code.length !== 6}>
        Verify
      </PrimaryButton>
      <ResendCode onResend={() => account.resendCode(credentials.email)} />
    </form>
  )
}

interface ResetScreenProps {
  account: UseAccountReturn
  onLogin: () => void
}

export const ResetScreen = ({ account, onLogin }: ResetScreenProps) => {
  const [email, setEmail] = useState('')
  const [isSent, setIsSent] = useState(false)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const { error, isLoading, onSubmit } = useSubmit(async () => {
    if (!isSent) {
      await account.forgotPassword(email)
      setIsSent(true)
      return
    }
    await account.resetPassword({ email, code, password })
    await account.login({ email, password })
    onLogin()
  })

  return (
    <form onSubmit={onSubmit}>
      <Title
        sub={
          isSent
            ? `If an account exists for ${email}, a code is on its way.`
            : 'A code to reset your password will be sent to your email.'
        }
      >
        Reset password
      </Title>
      {isSent ? (
        <>
          <CodeField value={code} onChange={setCode} />
          <PasswordField
            label='New password'
            autoComplete='new-password'
            placeholder='New password'
            value={password}
            onChange={e => setPassword(e.target.value)}
          />
          <PasswordRules password={password} />
        </>
      ) : (
        <Field
          label='Email'
          type='email'
          autoComplete='email'
          placeholder='you@example.com'
          value={email}
          onChange={e => setEmail(e.target.value)}
        />
      )}
      <ErrorText>{error}</ErrorText>
      <PrimaryButton
        type='submit'
        mt={2}
        isLoading={isLoading}
        isDisabled={isSent ? code.length !== 6 || !isPasswordValid(password) : !email}
      >
        {isSent ? 'Set new password' : 'Send reset code'}
      </PrimaryButton>
      {isSent && <ResendCode onResend={() => account.forgotPassword(email)} />}
      <Text mt={5} fontSize='15px' textAlign='center'>
        <LinkButton onClick={onLogin}>Back to login</LinkButton>
      </Text>
    </form>
  )
}
