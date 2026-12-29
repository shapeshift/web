import { Box, Flex, Heading, Stack, Text } from '@chakra-ui/react'
import type { ReactNode } from 'react'

import type { DuotoneIconName } from './DuotoneIcon'
import { DuotoneIcon } from './DuotoneIcon'
import { PortalHeader } from './PortalHeader'

const FEATURES: { icon: DuotoneIconName; label: string }[] = [
  { icon: 'plug', label: 'Setup and manage your ShapeShift integrations' },
  { icon: 'chart', label: 'Real-time analytics dashboard' },
  { icon: 'chats', label: 'Dedicated partner support' },
  { icon: 'ticket', label: 'Create your partner code' },
  { icon: 'coins', label: 'Start monetizing and collect fees' },
]

export const PortalLayout = ({ children }: { children: ReactNode }): React.JSX.Element => (
  <Flex
    direction='column'
    minH='100vh'
    position='relative'
    overflowX='hidden'
    bg='portal.canvas'
    color='white'
    fontFamily='portalBody'
  >
    <Box
      position='absolute'
      top='-240px'
      left='50%'
      transform='translateX(-50%)'
      w='1100px'
      h='780px'
      pointerEvents='none'
      bgImage='radial-gradient(50% 50% at 50% 50%, rgba(55, 97, 249, 0.2), transparent)'
    />
    <PortalHeader />
    <Flex as='main' position='relative' flex={1} gap={7} p={{ base: 4, md: 6 }}>
      <Flex flex='1 1 50%' minW={0} align='center' justify='center' py={{ base: 0, md: 4 }}>
        {children}
      </Flex>
      <Flex
        display={{ base: 'none', lg: 'flex' }}
        flex='1 1 50%'
        minW={0}
        align='center'
        justify='center'
        px={{ lg: 6, xl: '44px' }}
        py={12}
        borderRadius='24px'
        border='1px solid'
        borderColor='portal.border'
        bg='portal.surface'
        bgImage='radial-gradient(130% 90% at 78% 108%, rgba(55, 97, 249, 0.13), transparent 56%)'
      >
        <Box w='full' maxW='520px' textAlign='center'>
          <Heading as='h2' fontFamily='portalHeading' fontSize='40px' fontWeight={600}>
            Partners Dashboard
          </Heading>
          <Text mt={3} fontSize='17px' color='portal.muted'>
            The DeFi stack to swap you&apos;ll ever need
          </Text>
          <Stack mt='38px' spacing={3}>
            {FEATURES.map(({ icon, label }) => (
              <Flex
                key={icon}
                align='center'
                gap={4}
                px='18px'
                py={4}
                borderRadius='16px'
                bg='portal.surface'
                border='1px solid'
                borderColor='portal.border'
              >
                <Flex
                  boxSize='44px'
                  align='center'
                  justify='center'
                  flexShrink={0}
                  borderRadius='12px'
                  bg='rgba(55, 97, 249, 0.12)'
                >
                  <DuotoneIcon name={icon} />
                </Flex>
                <Text fontSize='15.5px' fontWeight={600} textAlign='left'>
                  {label}
                </Text>
              </Flex>
            ))}
          </Stack>
        </Box>
      </Flex>
    </Flex>
  </Flex>
)
