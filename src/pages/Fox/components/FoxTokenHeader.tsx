import type { FlexProps, StackProps } from '@chakra-ui/react'
import { Button, Flex, SimpleGrid, Skeleton, Stack } from '@chakra-ui/react'
import { bnOrZero } from '@shapeshiftoss/utils'
import { useCallback, useEffect } from 'react'
import { FaCreditCard } from 'react-icons/fa'
import { useNavigate } from 'react-router-dom'

import { useFoxPageContext } from '../hooks/useFoxPageContext'

import { Amount } from '@/components/Amount/Amount'
import { SwapIcon } from '@/components/Icons/SwapIcon'
import { FiatRampAction } from '@/components/Modals/FiatRamps/FiatRampsCommon'
import { useRampNavigation } from '@/components/MultiHopTrade/components/FiatRamps/hooks/useRampNavigation'
import { TradeRoutePaths } from '@/components/MultiHopTrade/types'
import { Text } from '@/components/Text'
import { marketApi } from '@/state/slices/marketDataSlice/marketDataSlice'
import { selectAssetById, selectMarketDataByAssetIdUserCurrency } from '@/state/slices/selectors'
import { tradeInput } from '@/state/slices/tradeInputSlice/tradeInputSlice'
import { useAppDispatch, useAppSelector } from '@/state/store'

const swapIcon = <SwapIcon />
const faCreditCardIcon = <FaCreditCard />

const columnsProps = {
  base: 1,
  sm: 2,
  md: 4,
}
const stackProps: StackProps = {
  width: '100%',
  flexDir: 'column',
  flex: 1,
  spacing: 0,
}

const containerProps: FlexProps = {
  py: 4,
  alignItems: 'center',
  justifyContent: 'space-between',
  flexDir: {
    base: 'column',
    md: 'row',
  },
}

export const FoxTokenHeader = () => {
  const { assetId, assetAccountId } = useFoxPageContext()
  const appDispatch = useAppDispatch()

  const marketData = useAppSelector(state => selectMarketDataByAssetIdUserCurrency(state, assetId))
  const asset = useAppSelector(state => selectAssetById(state, assetId))
  const { navigateToRamp } = useRampNavigation()
  const navigate = useNavigate()

  const handleSwapClick = useCallback(() => {
    // Set the buy asset via dispatch to ensure trade context is properly initialized
    if (asset) {
      appDispatch(tradeInput.actions.setBuyAsset(asset))
    }
    navigate(TradeRoutePaths.Input)
  }, [appDispatch, asset, navigate])

  const handleBuyClick = useCallback(() => {
    navigateToRamp({
      action: FiatRampAction.Buy,
      assetId,
      accountId: assetAccountId,
    })
  }, [assetAccountId, assetId, navigateToRamp])

  useEffect(() => {
    appDispatch(marketApi.endpoints.findByAssetId.initiate(assetId))
  }, [marketData, assetId, appDispatch])

  return (
    <Flex {...containerProps}>
      <SimpleGrid my={4} columns={columnsProps} spacing='26px' width='100%'>
        <Stack {...stackProps}>
          <Text
            fontSize='md'
            color='text.subtle'
            fontWeight='medium'
            translation='plugins.foxPage.currentPrice'
            mb={1}
          />
          <Skeleton isLoaded={true}>
            <Amount.Price fontSize='2xl' value={marketData?.price ?? '0'} />
          </Skeleton>
        </Stack>

        <Stack {...stackProps}>
          <Text
            fontSize='md'
            color='text.subtle'
            fontWeight='medium'
            translation='foxPage.24hrPriceChange'
            mb={1}
          />
          <Skeleton isLoaded={true}>
            <Amount.Percent
              fontSize='2xl'
              value={bnOrZero(marketData?.changePercent24Hr)
                .div(100)
                .toFixed()}
              color={
                bnOrZero(marketData?.changePercent24Hr).isGreaterThan(0) ? 'green.500' : 'red.500'
              }
            />
          </Skeleton>
        </Stack>

        <Stack {...stackProps}>
          <Text
            fontSize='md'
            color='text.subtle'
            fontWeight='medium'
            translation='dashboard.portfolio.marketCap'
            mb={1}
          />
          <Skeleton isLoaded={true}>
            <Amount.Fiat fontSize='2xl' value={marketData?.marketCap ?? '0'} />
          </Skeleton>
        </Stack>

        <Stack {...stackProps}>
          <Text
            fontSize='md'
            color='text.subtle'
            fontWeight='medium'
            translation='assets.assetDetails.assetHeader.24HrVolume'
            mb={1}
          />
          <Skeleton isLoaded={true}>
            <Amount.Fiat fontSize='2xl' value={marketData?.volume ?? '0'} />
          </Skeleton>
        </Stack>
      </SimpleGrid>

      <Flex alignItems='center'>
        <Button
          data-testid='fox-buy-button'
          mx={2}
          variant='solid'
          leftIcon={faCreditCardIcon}
          onClick={handleBuyClick}
        >
          <Text translation='assets.assetCards.assetActions.buy' />
        </Button>

        <Button
          data-testid='fox-trade-button'
          mx={2}
          variant='solid'
          leftIcon={swapIcon}
          onClick={handleSwapClick}
        >
          <Text translation='common.trade' />
        </Button>
      </Flex>
    </Flex>
  )
}
