import { Button, HStack, Image, VStack } from '@chakra-ui/react'
import type { AccountId } from '@shapeshiftoss/caip'
import { btcChainId, fromAccountId } from '@shapeshiftoss/caip'
import { useQuery } from '@tanstack/react-query'
import type { FC } from 'react'
import { useCallback, useMemo } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslate } from 'react-polyglot'

import { WalletConnectFooter } from '../WalletConnectFooter'
import { GasEstimateAlert } from './GasEstimateAlert'
import { GasSelectionMenu } from './GasSelectionMenu'

import { Amount } from '@/components/Amount/Amount'
import { MiddleEllipsis } from '@/components/MiddleEllipsis/MiddleEllipsis'
import { RawText } from '@/components/Text'
import { getChainAdapterManager } from '@/context/PluginProvider/chainAdapterSingleton'
import { bnOrZero } from '@/lib/bignumber/bignumber'
import { fromBaseUnit } from '@/lib/math'
import { useSimulateEvmTransaction } from '@/plugins/walletConnectToDapps/hooks/useSimulateEvmTransaction'
import type { CustomTransactionData, TransactionParams } from '@/plugins/walletConnectToDapps/types'
import {
  selectAssetById,
  selectFeeAssetByChainId,
  selectMarketDataByAssetIdUserCurrency,
  selectPortfolioCryptoBalanceByFilter,
  selectPortfolioUserCurrencyBalanceByFilter,
} from '@/state/slices/selectors'
import { useAppSelector } from '@/state/store'

const disabledProp = { opacity: 0.5, cursor: 'not-allowed', userSelect: 'none' }

type WalletConnectSigningWithSectionProps = {
  accountId: AccountId
}

const WalletConnectSigningWithSection: React.FC<WalletConnectSigningWithSectionProps> = ({
  accountId,
}) => {
  const translate = useTranslate()
  const userAddress = useMemo(() => fromAccountId(accountId).account, [accountId])
  const chainId = useMemo(() => fromAccountId(accountId).chainId, [accountId])
  const feeAssetId = useAppSelector(state => selectFeeAssetByChainId(state, chainId)?.assetId)
  const feeAsset = useAppSelector(state => selectAssetById(state, feeAssetId ?? ''))

  const feeAssetBalanceCryptoPrecision = useAppSelector(state =>
    selectPortfolioCryptoBalanceByFilter(state, { assetId: feeAssetId, accountId }),
  ).toPrecision()

  const feeAssetBalanceUserCurrency = useAppSelector(state =>
    selectPortfolioUserCurrencyBalanceByFilter(state, { assetId: feeAssetId, accountId }),
  )

  const isBtcWcAccount = chainId === btcChainId

  const { data: btcAddressBalance } = useQuery({
    queryKey: ['btcWcAddressBalance', userAddress],
    queryFn: async () => {
      const adapter = getChainAdapterManager().get(btcChainId)
      if (!adapter) return '0'
      const account = await adapter.getAccount(userAddress)
      return account.balance
    },
    enabled: isBtcWcAccount,
    staleTime: 30_000,
  })

  const btcMarketData = useAppSelector(state =>
    selectMarketDataByAssetIdUserCurrency(state, feeAssetId ?? ''),
  )

  const displayBalanceCryptoPrecision = useMemo(() => {
    if (!isBtcWcAccount) return feeAssetBalanceCryptoPrecision
    return fromBaseUnit(btcAddressBalance ?? '0', feeAsset?.precision ?? 8)
  }, [isBtcWcAccount, feeAssetBalanceCryptoPrecision, btcAddressBalance, feeAsset?.precision])

  const displayBalanceUserCurrency = useMemo(() => {
    if (!isBtcWcAccount) return feeAssetBalanceUserCurrency
    return bnOrZero(fromBaseUnit(btcAddressBalance ?? '0', feeAsset?.precision ?? 8))
      .times(bnOrZero(btcMarketData?.price))
      .toFixed(2)
  }, [
    isBtcWcAccount,
    feeAssetBalanceUserCurrency,
    btcAddressBalance,
    feeAsset?.precision,
    btcMarketData?.price,
  ])

  const networkIcon = useMemo(() => {
    return feeAsset?.networkIcon ?? feeAsset?.icon
  }, [feeAsset?.networkIcon, feeAsset?.icon])

  if (!feeAsset) return null

  return (
    <HStack justify='space-between' align='center' w='full'>
      <HStack spacing={2} align='center'>
        <Image boxSize='32px' src={networkIcon} borderRadius='full' />
        <VStack align='flex-start' spacing={0} justify='center'>
          <RawText fontSize='sm' color='text.subtle' lineHeight='1.2' mb={1}>
            {translate('plugins.walletConnectToDapps.modal.signingWith')}
          </RawText>
          <MiddleEllipsis value={userAddress} fontSize='sm' fontWeight='medium' lineHeight='1.2' />
        </VStack>
      </HStack>
      <VStack align='flex-end' spacing={0} justify='center'>
        <Amount.Fiat
          value={displayBalanceUserCurrency}
          fontSize='md'
          fontWeight='medium'
          lineHeight='1.2'
        />
        <Amount.Crypto
          value={displayBalanceCryptoPrecision}
          symbol={feeAsset.symbol}
          fontSize='sm'
          color='text.subtle'
          lineHeight='1.2'
        />
      </VStack>
    </HStack>
  )
}

type WalletConnectSigningFooterProps = {
  accountId: AccountId
  transaction?: TransactionParams
  onConfirm: (customTransactionData?: CustomTransactionData) => Promise<void> | void
  onReject: () => void
  isSubmitting: boolean
  formContext?: UseFormReturn<CustomTransactionData>
  isConfirmDisabled?: boolean
}

export const WalletConnectModalSigningFooter: FC<WalletConnectSigningFooterProps> = ({
  accountId,
  transaction,
  onConfirm,
  onReject,
  isSubmitting,
  formContext,
  isConfirmDisabled,
}) => {
  const chainId = useMemo(() => fromAccountId(accountId).chainId, [accountId])
  const translate = useTranslate()

  // Message requests have no form, but useWatch still needs a control to subscribe to
  const fallbackForm = useForm<CustomTransactionData>()
  const [speed, userGasLimit] = useWatch({
    control: (formContext ?? fallbackForm).control,
    name: ['speed', 'gasLimit'],
  })

  const { simulationQuery, gasLimit, isGasLimitLoading, gasEstimateError } =
    useSimulateEvmTransaction({
      transaction,
      chainId,
      speed,
      gasLimit: userGasLimit,
    })

  const isSimulationLoading = simulationQuery.isLoading
  const isGasLimitMissing = !!transaction && !gasLimit

  const handleSubmit = useCallback(() => {
    if (!formContext?.handleSubmit) return onConfirm()

    formContext.handleSubmit(formData => onConfirm({ ...formData, gasLimit }))()
  }, [formContext, gasLimit, onConfirm])

  return (
    <WalletConnectFooter>
      <VStack spacing={4} width='full'>
        <VStack px={2} spacing={4} width='full'>
          <WalletConnectSigningWithSection accountId={accountId} />
          {transaction && chainId && (
            <>
              <GasSelectionMenu transaction={transaction} chainId={chainId} />
              <GasEstimateAlert error={gasEstimateError} hasGasLimit={!!gasLimit} />
            </>
          )}
        </VStack>
        <HStack spacing={4} w='full'>
          <Button
            size='lg'
            flex={1}
            onClick={onReject}
            isDisabled={isSubmitting || isSimulationLoading}
            _disabled={disabledProp}
          >
            {translate('common.cancel')}
          </Button>
          <Button
            size='lg'
            flex={1}
            colorScheme='blue'
            type='submit'
            onClick={handleSubmit}
            isLoading={isSubmitting || isSimulationLoading || isGasLimitLoading}
            isDisabled={
              isConfirmDisabled ||
              isSubmitting ||
              isSimulationLoading ||
              isGasLimitLoading ||
              isGasLimitMissing
            }
            _disabled={disabledProp}
          >
            {translate('plugins.walletConnectToDapps.modal.signMessage.confirm')}
          </Button>
        </HStack>
      </VStack>
    </WalletConnectFooter>
  )
}
