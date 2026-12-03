import { ChevronDownIcon, ChevronUpIcon } from '@chakra-ui/icons'
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Box,
  Button,
  Card,
  HStack,
  Image,
  Link,
  VStack,
} from '@chakra-ui/react'
import type { ChainId } from '@shapeshiftoss/caip'
import { useCallback, useMemo, useState } from 'react'
import { useTranslate } from 'react-polyglot'
import { validateTypedData } from 'viem'

import { MiddleEllipsis } from '@/components/MiddleEllipsis/MiddleEllipsis'
import { RawText } from '@/components/Text'
import { StructuredMessage } from '@/plugins/walletConnectToDapps/components/WalletConnectSigningModal/StructuredMessage/StructuredMessage'
import type { EIP712TypedData } from '@/plugins/walletConnectToDapps/types'
import {
  getChainIdFromDomain,
  getTypedDataDomainChainStatus,
} from '@/plugins/walletConnectToDapps/utils'
import { convertEIP712ToStructuredFields } from '@/plugins/walletConnectToDapps/utils/eip712'
import { selectFeeAssetByChainId } from '@/state/slices/selectors'
import { useAppSelector } from '@/state/store'

type EIP712MessageDisplayProps = {
  message: string
  requestChainId: ChainId
}

const hoverSx = { bg: 'transparent' }
const alertIcon = <AlertIcon />

// domain.chainId comes from dApp JSON and may be an object, so avoid String() coercion on it
const formatChainId = (chainId: unknown): string =>
  typeof chainId === 'string' || typeof chainId === 'number' || typeof chainId === 'bigint'
    ? String(chainId)
    : JSON.stringify(chainId) ?? ''

const RawMessage: React.FC<{ message: string }> = ({ message }) => (
  <Card borderRadius='2xl' p={4}>
    <RawText fontFamily='monospace' fontSize='sm' wordBreak='break-all'>
      {message}
    </RawText>
  </Card>
)

export const EIP712MessageDisplay: React.FC<EIP712MessageDisplayProps> = ({
  message,
  requestChainId,
}) => {
  const translate = useTranslate()
  const [isMessageExpanded, setIsMessageExpanded] = useState(true)

  const parsedData = useMemo((): EIP712TypedData | null => {
    try {
      const parsed = JSON.parse(message)
      validateTypedData(parsed)
      return parsed as EIP712TypedData
    } catch {
      return null
    }
  }, [message])

  const domainChainStatus = useMemo(
    () => getTypedDataDomainChainStatus(parsedData, requestChainId),
    [parsedData, requestChainId],
  )

  // A domain without a chainId is valid EIP-712, so we still render it against the request chain
  const displayChainId = useMemo(
    () => getChainIdFromDomain(message) ?? requestChainId,
    [message, requestChainId],
  )

  const domainFeeAsset = useAppSelector(state => selectFeeAssetByChainId(state, displayChainId))

  const contractExplorerLink = useMemo(() => {
    if (!domainFeeAsset || !parsedData?.domain?.verifyingContract) return
    return `${domainFeeAsset.explorerAddressLink}${parsedData.domain.verifyingContract}`
  }, [parsedData?.domain?.verifyingContract, domainFeeAsset])

  const handleToggleExpanded = useCallback(() => {
    setIsMessageExpanded(!isMessageExpanded)
  }, [isMessageExpanded])

  if (!parsedData) return <RawMessage message={message} />

  // Never render a request we can't attribute to the request chain as empty: show the raw payload
  // next to the error. Signing is blocked for this case in approveEIP155Request.
  if (domainChainStatus.status === 'mismatch') {
    return (
      <VStack spacing={3} align='stretch'>
        <Alert status='error' variant='subtle' borderRadius='lg' fontSize='sm'>
          {alertIcon}
          <AlertDescription>
            {translate('plugins.walletConnectToDapps.modal.signMessage.domainChainMismatch', {
              chainId: formatChainId(domainChainStatus.domainChainId),
            })}
          </AlertDescription>
        </Alert>
        <RawMessage message={message} />
      </VStack>
    )
  }

  const { primaryType, domain, message: parsedMessage } = parsedData

  // Domain-only requests (primaryType EIP712Domain) can omit message, so show the domain instead
  const structuredFields = convertEIP712ToStructuredFields(
    primaryType === 'EIP712Domain'
      ? ((domain ?? {}) as EIP712TypedData['message'])
      : parsedMessage ?? {},
    primaryType,
  )

  return (
    <Card borderRadius='2xl' p={4}>
      <VStack spacing={3} align='stretch'>
        {domainChainStatus.status === 'missing' && (
          <Alert status='warning' variant='subtle' borderRadius='lg' fontSize='sm'>
            {alertIcon}
            <AlertDescription>
              {translate('plugins.walletConnectToDapps.modal.signMessage.domainChainMissing')}
            </AlertDescription>
          </Alert>
        )}
        {domain?.verifyingContract && (
          <HStack justify='space-between' align='center' py={1}>
            <RawText color='text.subtle' fontWeight='medium' fontSize='sm'>
              {translate('plugins.walletConnectToDapps.modal.signMessage.contract')}
            </RawText>
            <HStack spacing={2} align='center'>
              {contractExplorerLink ? (
                <Link color='text.link' href={contractExplorerLink} isExternal>
                  <RawText fontSize='sm' fontWeight='medium'>
                    {domain.name || <MiddleEllipsis value={domain.verifyingContract} />}
                  </RawText>
                </Link>
              ) : (
                <RawText fontSize='sm' fontWeight='medium'>
                  {domain.name || <MiddleEllipsis value={domain.verifyingContract} />}
                </RawText>
              )}
            </HStack>
          </HStack>
        )}

        {domainFeeAsset && (
          <HStack justify='space-between' align='center' py={1}>
            <RawText color='text.subtle' fontSize='sm'>
              {translate('common.network')}
            </RawText>
            <HStack spacing={2} align='center'>
              <RawText fontSize='sm' fontWeight='medium'>
                {domainFeeAsset.networkName}
              </RawText>
              <Image boxSize='20px' src={domainFeeAsset.networkIcon ?? domainFeeAsset.icon} />
            </HStack>
          </HStack>
        )}

        <Box borderTop='1px solid' borderColor='whiteAlpha.100' pt={4} mt={2}>
          <Button
            variant='ghost'
            size='sm'
            p={0}
            h='auto'
            fontWeight='medium'
            justifyContent='space-between'
            onClick={handleToggleExpanded}
            _hover={hoverSx}
            w='full'
            mb={3}
          >
            <RawText fontSize='sm' fontWeight='medium' color='text.subtle'>
              {translate('plugins.walletConnectToDapps.modal.signMessage.message')}
            </RawText>
            {isMessageExpanded ? <ChevronUpIcon /> : <ChevronDownIcon />}
          </Button>
          {isMessageExpanded && (
            <StructuredMessage fields={structuredFields} chainId={displayChainId} />
          )}
        </Box>
      </VStack>
    </Card>
  )
}
