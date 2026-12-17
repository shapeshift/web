import { ExternalLinkIcon } from '@chakra-ui/icons'
import {
  Avatar,
  Box,
  Button,
  Card,
  CardBody,
  Flex,
  Heading,
  HStack,
  Link,
  Text,
} from '@chakra-ui/react'
import { memo } from 'react'
import { useTranslate } from 'react-polyglot'

import { Display } from '@/components/Display'

type YieldProviderInfoProps = {
  providerId: string
  providerName: string
  providerLogoURI?: string
  providerWebsite?: string
  providerDescription?: string
}

export const YieldProviderInfo = memo(
  ({
    providerId,
    providerName,
    providerLogoURI,
    providerWebsite,
    providerDescription,
  }: YieldProviderInfoProps) => {
    const translate = useTranslate()

    const descriptionKey = `yieldXYZ.providerDescriptions.${providerId}`
    const translated = translate(descriptionKey)
    const description = translated !== descriptionKey ? translated : providerDescription

    if (!description) return null

    return (
      <Box data-testid={`yield-provider-info-${providerId}`}>
        <Display.Desktop>
          <Card>
            <CardBody>
              <Flex gap={6} align='flex-start'>
                <Flex flex={1} direction='column' gap={4}>
                  <HStack spacing={3}>
                    {providerLogoURI && (
                      <Avatar size='md' src={providerLogoURI} name={providerName} />
                    )}
                    <Heading as='h3' size='md'>
                      {translate('yieldXYZ.aboutProvider', { provider: providerName })}
                    </Heading>
                    {providerWebsite && (
                      <Link href={providerWebsite} isExternal ml='auto'>
                        <Button
                          variant='ghost'
                          size='sm'
                          rightIcon={<ExternalLinkIcon />}
                          color='text.subtle'
                          _hover={{ color: 'text.base' }}
                        >
                          {translate('yieldXYZ.visitWebsite')}
                        </Button>
                      </Link>
                    )}
                  </HStack>
                  <Text color='text.subtle' fontSize='sm' lineHeight='tall'>
                    {description}
                  </Text>
                </Flex>
              </Flex>
            </CardBody>
          </Card>
        </Display.Desktop>

        <Display.Mobile>
          <Box bg='background.surface.raised.base' borderRadius='xl' p={4} mt={4}>
            <HStack spacing={3} mb={3}>
              {providerLogoURI && <Avatar size='sm' src={providerLogoURI} name={providerName} />}
              <Heading as='h3' size='sm'>
                {translate('yieldXYZ.aboutProvider', { provider: providerName })}
              </Heading>
            </HStack>
            <Text color='text.subtle' fontSize='sm' lineHeight='tall'>
              {description}
            </Text>
            {providerWebsite && (
              <Link href={providerWebsite} isExternal mt={3} display='block'>
                <Button variant='outline' size='sm' width='full' rightIcon={<ExternalLinkIcon />}>
                  {translate('yieldXYZ.visitWebsite')}
                </Button>
              </Link>
            )}
          </Box>
        </Display.Mobile>
      </Box>
    )
  },
)
