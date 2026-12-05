import { Flex, HStack, Text } from '@chakra-ui/react'

import type { AffiliateConfig } from '../hooks/useAffiliateConfig'
import { bpsToPercent } from '../lib/format'

interface ConfigBarProps {
  config: AffiliateConfig
}

const Label = ({ children }: { children: React.ReactNode }): React.JSX.Element => (
  <Text fontSize='sm' fontWeight={500} color='fg.muted' textTransform='uppercase'>
    {children}
  </Text>
)

const Value = ({
  children,
  color = 'fg.bright',
}: {
  children: React.ReactNode
  color?: string
}): React.JSX.Element => (
  <Text fontSize='sm' fontWeight={600} color={color}>
    {children}
  </Text>
)

export const ConfigBar = ({ config }: ConfigBarProps): React.JSX.Element => (
  <Flex
    wrap='wrap'
    gap={{ base: 4, md: 6 }}
    px={{ base: 4, md: 5 }}
    py={4}
    bg='bg.surface'
    border='1px solid'
    borderColor='border.subtle'
    borderRadius='xl'
    mb={2}
  >
    <HStack spacing={2}>
      <Label>BPS</Label>
      <Value>
        {config.partnerBps} ({bpsToPercent(config.partnerBps)})
      </Value>
    </HStack>
    {config.partnerCode && (
      <HStack spacing={2}>
        <Label>Partner Code</Label>
        <Value>{config.partnerCode}</Value>
      </HStack>
    )}
    <HStack spacing={2}>
      <Label>Status</Label>
      <Value color={config.isActive ? 'success' : 'danger'}>
        {config.isActive ? 'Active' : 'Inactive'}
      </Value>
    </HStack>
    {config.partnerCode && (
      <Text w='full' fontSize='sm' color='fg.default'>
        On desktop, enter this code under Customize in the widget demo to track affiliate fees. When
        embedding the widget, pass it as the <Text as='code'>partnerCode</Text> prop.
      </Text>
    )}
  </Flex>
)
