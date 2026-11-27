import { Divider, Flex, Skeleton, Stack, Tag } from '@chakra-ui/react'
import { bnOrZero } from '@shapeshiftoss/chain-adapters'
import type { AmountDisplayMeta, SwapSource } from '@shapeshiftoss/swapper'
import {
  MAYACHAIN_STREAM_SWAP_SOURCE,
  SwapperName,
  THORCHAIN_LONGTAIL_STREAMING_SWAP_SOURCE,
  THORCHAIN_STREAM_SWAP_SOURCE,
} from '@shapeshiftoss/swapper'
import {
  BigAmount,
  convertDecimalPercentageToBasisPoints,
  subtractBasisPointAmount,
} from '@shapeshiftoss/utils'
import { useCallback, useMemo } from 'react'
import { useTranslate } from 'react-polyglot'

import { Amount } from '@/components/Amount/Amount'
import { Row } from '@/components/Row/Row'
import { Text } from '@/components/Text'
import type { TextPropTypes } from '@/components/Text/Text'
import { getChainAdapterManager } from '@/context/PluginProvider/chainAdapterSingleton'
import { useLocaleFormatter } from '@/hooks/useLocaleFormatter/useLocaleFormatter'
import { selectUserSlippagePercentage } from '@/state/slices/tradeInputSlice/selectors'
import { useAppSelector } from '@/state/store'

type MaxSlippageProps = {
  swapSource?: SwapSource
  isLoading?: boolean
  amountCryptoPrecision: string
  slippagePercentageDecimal: string
  hasIntermediaryTransactionOutputs?: boolean
  intermediaryTransactionOutputs?: AmountDisplayMeta[]
  symbol: string
}

export const MaxSlippage: React.FC<MaxSlippageProps> = ({
  swapSource,
  isLoading,
  amountCryptoPrecision,
  slippagePercentageDecimal,
  hasIntermediaryTransactionOutputs,
  intermediaryTransactionOutputs,
  symbol,
}) => {
  const translate = useTranslate()
  const {
    number: { toCrypto },
  } = useLocaleFormatter()
  const isUnknownAutoSlippage = useMemo(
    () =>
      swapSource === THORCHAIN_STREAM_SWAP_SOURCE ||
      swapSource === THORCHAIN_LONGTAIL_STREAMING_SWAP_SOURCE ||
      swapSource === MAYACHAIN_STREAM_SWAP_SOURCE ||
      swapSource === SwapperName.Rift,
    [swapSource],
  )
  const userSlippagePercentage = useAppSelector(selectUserSlippagePercentage)
  const slippageAsPercentageString = bnOrZero(slippagePercentageDecimal).times(100).toString()
  const isAmountPositive = bnOrZero(amountCryptoPrecision).gt(0)

  const renderSlippageTag = useMemo(() => {
    if (
      !isUnknownAutoSlippage &&
      userSlippagePercentage !== undefined &&
      bnOrZero(slippageAsPercentageString).eq(userSlippagePercentage)
    ) {
      return (
        <Tag colorScheme='purple' size='sm'>
          {translate('trade.slippage.custom')}
        </Tag>
      )
    } else {
      return (
        <Tag colorScheme='blue' size='sm'>
          {translate('trade.slippage.auto')}
        </Tag>
      )
    }
  }, [isUnknownAutoSlippage, slippageAsPercentageString, translate, userSlippagePercentage])

  const amountAfterSlippage = useMemo(() => {
    const slippageBps = convertDecimalPercentageToBasisPoints(slippagePercentageDecimal)
    return isAmountPositive ? subtractBasisPointAmount(amountCryptoPrecision, slippageBps) : '0'
  }, [amountCryptoPrecision, isAmountPositive, slippagePercentageDecimal])

  const formattedCryptoAmount = useMemo(
    () => toCrypto(amountAfterSlippage, symbol),
    [amountAfterSlippage, symbol, toCrypto],
  )

  const minAmountAfterSlippageTranslation: TextPropTypes['translation'] = useMemo(
    () => ['trade.tooltip.slippageWithAmount', { amount: formattedCryptoAmount }],
    [formattedCryptoAmount],
  )

  const parseAmountDisplayMeta = useCallback((items: AmountDisplayMeta[]) => {
    return items
      .filter(({ amountCryptoBaseUnit }) => bnOrZero(amountCryptoBaseUnit).gt(0))
      .map(({ amountCryptoBaseUnit, asset }: AmountDisplayMeta) => ({
        symbol: asset.symbol,
        chainName: getChainAdapterManager().get(asset.chainId)?.getDisplayName(),
        amountCryptoPrecision: BigAmount.fromBaseUnit({
          value: amountCryptoBaseUnit,
          precision: asset.precision,
        }).toPrecision(),
      }))
  }, [])

  const intermediaryTransactionOutputsParsed = useMemo(
    () =>
      intermediaryTransactionOutputs
        ? parseAmountDisplayMeta(intermediaryTransactionOutputs)
        : undefined,
    [intermediaryTransactionOutputs, parseAmountDisplayMeta],
  )

  const divider = useMemo(() => <Divider borderColor='border.base' />, [])

  const tooltipBody = useCallback(() => {
    return (
      <Stack divider={divider}>
        <Row gap={4}>
          <Row.Label color='text.base'>
            <Text translation='trade.receiveAtLeast' />
          </Row.Label>
          <Row.Value whiteSpace='nowrap' color='text.base'>
            <Stack spacing={0} alignItems='flex-end'>
              <Skeleton isLoaded={!isLoading}>
                <Amount.Crypto
                  value={amountAfterSlippage}
                  symbol={symbol}
                  maximumFractionDigits={4}
                />
              </Skeleton>
              {isAmountPositive &&
                hasIntermediaryTransactionOutputs &&
                intermediaryTransactionOutputsParsed?.map(
                  ({ amountCryptoPrecision, symbol, chainName }) => (
                    <Skeleton isLoaded={!isLoading} key={`${symbol}_${chainName}`}>
                      <Amount.Crypto
                        value={amountCryptoPrecision}
                        symbol={symbol}
                        prefix={translate('trade.or')}
                        maximumFractionDigits={4}
                        suffix={
                          chainName
                            ? translate('trade.onChainName', {
                                chainName,
                              })
                            : undefined
                        }
                      />
                    </Skeleton>
                  ),
                )}
            </Stack>
          </Row.Value>
        </Row>
        <Text color='text.subtle' fontSize='sm' translation={minAmountAfterSlippageTranslation} />
      </Stack>
    )
  }, [
    amountAfterSlippage,
    divider,
    hasIntermediaryTransactionOutputs,
    intermediaryTransactionOutputsParsed,
    isAmountPositive,
    isLoading,
    minAmountAfterSlippageTranslation,
    symbol,
    translate,
  ])

  return (
    <Row Tooltipbody={!isUnknownAutoSlippage ? tooltipBody : undefined}>
      <Row.Label>{translate('trade.slippage.maxSlippage')}</Row.Label>
      <Row.Value>
        <Flex alignItems='center' gap={2}>
          {renderSlippageTag}
          {!isUnknownAutoSlippage && (
            <Amount.Percent value={bnOrZero(slippageAsPercentageString).div(100).toString()} />
          )}
        </Flex>
      </Row.Value>
    </Row>
  )
}
