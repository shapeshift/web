import { Box, Flex, Icon, Text } from '@chakra-ui/react'
import { keyframes } from '@emotion/react'

export const STEPS = ['Account', 'Verify', 'Profile', 'Wallet'] as const
export type Step = (typeof STEPS)[number]

const spin = keyframes`to { transform: rotate(360deg); }`

const LoadingRing = (): React.JSX.Element => (
  <>
    <Box
      position='absolute'
      inset={0}
      borderRadius='full'
      border='2px solid rgba(55, 97, 249, 0.22)'
    />
    <Box
      position='absolute'
      inset={0}
      animation={`${spin} 1.4s linear infinite`}
      sx={{ '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }}
    >
      <Box
        position='absolute'
        inset={0}
        borderRadius='full'
        bgImage='conic-gradient(from 90deg, transparent, #3761F9 50%, #8FA8FF 75%, transparent 75%)'
        sx={{
          mask: 'radial-gradient(closest-side, transparent calc(100% - 2.2px), #000 calc(100% - 2px))',
        }}
      />
      <Box
        position='absolute'
        top='-1px'
        left='10px'
        boxSize='4px'
        borderRadius='full'
        bg='white'
        boxShadow='0 0 6px 1px #6F8FFF'
      />
    </Box>
  </>
)

export const Stepper = ({ current }: { current: Step }): React.JSX.Element => {
  const currentIndex = STEPS.indexOf(current)

  return (
    <Flex
      as='ol'
      listStyleType='none'
      gap='2px'
      p={1}
      mb={7}
      borderRadius='full'
      bg='portal.surface'
      border='1px solid'
      borderColor='portal.border'
    >
      {STEPS.map((step, i) => {
        const isDone = i < currentIndex
        const isActive = i === currentIndex
        return (
          <Flex
            as='li'
            key={step}
            align='center'
            gap={2}
            h='34px'
            pl='6px'
            pr='10px'
            borderRadius='full'
            bg={isActive ? 'portal.raised' : undefined}
            aria-current={isActive ? 'step' : undefined}
          >
            <Flex
              position='relative'
              boxSize='24px'
              align='center'
              justify='center'
              borderRadius='full'
              fontSize='11px'
              fontWeight={600}
              bg={isDone ? 'brand.500' : undefined}
              color={isDone || isActive ? 'white' : 'portal.muted'}
              boxShadow={
                isDone || isActive ? undefined : 'inset 0 0 0 1.5px rgba(159, 173, 188, 0.35)'
              }
            >
              {isActive && <LoadingRing />}
              {isDone ? (
                <Icon viewBox='0 0 24 24' boxSize='13px' fill='none' stroke='currentColor'>
                  <path d='M20 6 9 17l-5-5' strokeWidth={2.5} strokeLinecap='round' />
                </Icon>
              ) : (
                i + 1
              )}
            </Flex>
            <Text
              display={{ base: isActive ? 'block' : 'none', sm: 'block' }}
              fontSize='13.5px'
              fontWeight={500}
              color={isDone || isActive ? 'white' : 'portal.muted'}
            >
              {step}
            </Text>
          </Flex>
        )
      })}
    </Flex>
  )
}
