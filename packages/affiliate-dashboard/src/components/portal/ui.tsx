import type { ButtonProps, InputProps } from '@chakra-ui/react'
import {
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Heading,
  Icon,
  IconButton,
  Input,
  InputGroup,
  InputRightElement,
  PinInput,
  PinInputField,
  Text,
} from '@chakra-ui/react'
import type { FormEvent, ReactNode } from 'react'
import { useCallback, useState } from 'react'

export const Title = ({ children, sub }: { children: ReactNode; sub?: ReactNode }) => (
  <Box textAlign='center' mb={7}>
    <Heading as='h1' fontFamily='portalHeading' fontSize='30px' fontWeight={600}>
      {children}
    </Heading>
    {sub && (
      <Text mt='10px' mx='auto' maxW='340px' fontSize='15px' lineHeight={1.5} color='portal.muted'>
        {sub}
      </Text>
    )}
  </Box>
)

const inputStyles: InputProps = {
  h: 12,
  px: 4,
  borderRadius: '12px',
  border: '2px solid transparent',
  bg: 'portal.input',
  fontFamily: 'portalBody',
  fontSize: '16px',
  _placeholder: { color: 'rgba(195, 222, 254, 0.3)' },
  _hover: { bg: '#1d2125' },
  _focusVisible: { borderColor: 'brand.200', boxShadow: 'none' },
}

interface FieldProps extends InputProps {
  label: string
  help?: string
  isOptional?: boolean
}

export const Field = ({ label, help, isOptional, ...props }: FieldProps): React.JSX.Element => (
  <FormControl mb={4}>
    <FormLabel display='flex' alignItems='center' gap={2} mb={2} fontSize='14px' color='#c7d1db'>
      {label}
      {isOptional && (
        <Text as='span' px={2} py='1px' borderRadius='6px' fontSize='12px' bg='portal.raised'>
          optional
        </Text>
      )}
    </FormLabel>
    <Input {...inputStyles} {...props} />
    {help && (
      <Text mt={2} fontSize='13px' color='portal.muted'>
        {help}
      </Text>
    )}
  </FormControl>
)

export const PasswordField = ({ label, ...props }: FieldProps): React.JSX.Element => {
  const [isVisible, setIsVisible] = useState(false)
  return (
    <FormControl mb={4}>
      <FormLabel mb={2} fontSize='14px' color='#c7d1db'>
        {label}
      </FormLabel>
      <InputGroup>
        <Input {...inputStyles} {...props} pr={12} type={isVisible ? 'text' : 'password'} />
        <InputRightElement h={12} w={12}>
          <IconButton
            aria-label={isVisible ? 'Hide password' : 'Show password'}
            onClick={() => setIsVisible(v => !v)}
            size='sm'
            variant='ghost'
            colorScheme='gray'
            color={isVisible ? 'brand.300' : 'portal.muted'}
            icon={
              <Icon viewBox='0 0 24 24' boxSize='19px' fill='none' stroke='currentColor'>
                <path
                  strokeWidth={2}
                  d='M2.1 12.3a1 1 0 0 1 0-.7 10.8 10.8 0 0 1 19.8 0 1 1 0 0 1 0 .7 10.8 10.8 0 0 1-19.8 0zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'
                />
              </Icon>
            }
          />
        </InputRightElement>
      </InputGroup>
    </FormControl>
  )
}

export const CodeField = ({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}): React.JSX.Element => (
  <Flex justify='center' gap='10px' mb={7} role='group' aria-label='6-digit code'>
    <PinInput otp autoFocus placeholder='' value={value} onChange={onChange}>
      {Array.from({ length: 6 }, (_, i) => (
        <PinInputField
          key={i}
          boxSize={{ base: '46px', sm: '58px' }}
          borderRadius='12px'
          border='2px solid transparent'
          bg='portal.input'
          fontFamily='portalBody'
          fontSize='22px'
          fontWeight={600}
          _hover={{ bg: '#1d2125' }}
          _focusVisible={{ borderColor: 'brand.200', boxShadow: 'none' }}
        />
      ))}
    </PinInput>
  </Flex>
)

export const PASSWORD_RULES = [
  { label: 'Use at least 8 characters', test: (p: string) => p.length >= 8 },
  {
    label: 'Use lowercase and uppercase letters',
    test: (p: string) => /[a-z]/.test(p) && /[A-Z]/.test(p),
  },
  { label: 'At least one number 0-9', test: (p: string) => /[0-9]/.test(p) },
  {
    label: 'At least one special character _.()@&%#$',
    test: (p: string) => /[_.()@&%#$]/.test(p),
  },
]

export const isPasswordValid = (password: string): boolean =>
  PASSWORD_RULES.every(rule => rule.test(password))

export const PasswordRules = ({ password }: { password: string }): React.JSX.Element => (
  <Box mb={6}>
    {PASSWORD_RULES.map(({ label, test }) => {
      const isMet = test(password)
      return (
        <Flex key={label} align='center' gap='10px' h='27px'>
          <Flex
            boxSize='18px'
            align='center'
            justify='center'
            borderRadius='full'
            border='1.5px solid'
            borderColor={isMet ? 'brand.500' : 'portal.muted'}
            bg={isMet ? 'brand.500' : undefined}
          >
            {isMet && (
              <Icon viewBox='0 0 24 24' boxSize='11px' fill='none' stroke='white'>
                <path d='M20 6 9 17l-5-5' strokeWidth={3} strokeLinecap='round' />
              </Icon>
            )}
          </Flex>
          <Text fontSize='14px' color={isMet ? 'white' : 'portal.muted'}>
            {label}
          </Text>
        </Flex>
      )
    })}
  </Box>
)

export const PrimaryButton = (props: ButtonProps): React.JSX.Element => (
  <Button
    w='full'
    h={12}
    borderRadius='12px'
    fontSize='16px'
    bg='brand.500'
    color='white'
    _hover={{ bg: 'brand.400', _disabled: { bg: 'brand.500' } }}
    _active={{ bg: 'brand.600' }}
    {...props}
  />
)

export const LinkButton = (props: ButtonProps): React.JSX.Element => (
  <Button variant='link' color='brand.200' fontSize='inherit' fontWeight={500} {...props} />
)

export const ErrorText = ({ children }: { children: ReactNode }): React.JSX.Element | null =>
  children ? (
    <Text role='alert' mb={4} fontSize='14px' textAlign='center' color='red.400'>
      {children}
    </Text>
  ) : null

interface UseSubmitReturn {
  error: string | null
  isLoading: boolean
  onSubmit: (e: FormEvent) => void
}

export const useSubmit = (action: () => Promise<void>): UseSubmitReturn => {
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const onSubmit = useCallback(
    (e: FormEvent): void => {
      e.preventDefault()
      setError(null)
      setIsLoading(true)
      action()
        .catch((err: unknown) =>
          setError(err instanceof Error ? err.message : 'Something went wrong'),
        )
        .finally(() => setIsLoading(false))
    },
    [action],
  )

  return { error, isLoading, onSubmit }
}
