import type { ButtonProps, InputProps } from '@chakra-ui/react'
import { Box, Button, FormControl, FormLabel, Heading, Input, Text } from '@chakra-ui/react'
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
