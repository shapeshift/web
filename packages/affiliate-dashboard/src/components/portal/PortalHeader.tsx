import { Box, Flex, Icon, Text } from '@chakra-ui/react'

import { ShapeShiftLogo } from '../ShapeShiftLogo'
import { WalletButton } from '../WalletButton'

export const PortalHeader = (): React.JSX.Element => (
  <Flex
    as='header'
    position='relative'
    flexShrink={0}
    h='72px'
    px={6}
    align='center'
    justify='space-between'
    borderBottom='1px solid'
    borderColor='portal.border'
  >
    <ShapeShiftLogo height='38px' />
    <Flex align='center' gap={3}>
      <Flex
        display={{ base: 'none', md: 'flex' }}
        align='center'
        gap={2}
        h={10}
        px={3}
        borderRadius='10px'
        bg='portal.surface'
        border='1px solid'
        borderColor='portal.border'
      >
        <Icon viewBox='0 0 256 417' w='11px' h='18px'>
          <path fill='#C9D1F5' d='M0 212 128 0v288zm0 25 128 76v104z' />
          <path fill='#7C8DE8' d='M256 212 128 0v288zm0 25-128 76v104z' />
        </Icon>
        <Text fontSize='14px' fontWeight={500}>
          Ethereum Mainnet
        </Text>
      </Flex>
      <Box
        sx={{
          '& button': {
            h: 10,
            px: 4,
            borderRadius: '10px',
            fontSize: '14px',
            bg: 'portal.raised',
            color: 'white',
          },
        }}
      >
        <WalletButton />
      </Box>
    </Flex>
  </Flex>
)
