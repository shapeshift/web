import './SwapWidget.css'

import { useAppKitAccount } from '@reown/appkit/react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { createApiClient } from '../api/client'
import { useBitcoinWallet } from '../contexts/BitcoinWalletContext'
import { useSolanaWallet } from '../contexts/SolanaWalletContext'
import type { SwapWalletContextValue } from '../contexts/SwapWalletContext'
import { SwapWalletProvider } from '../contexts/SwapWalletContext'
import { useCustomAddress } from '../hooks/useCustomAddress'
import { useDepositPolling } from '../hooks/useDepositPolling'
import { useEvmSigning } from '../hooks/useEvmSigning'
import { useSellFiatSync } from '../hooks/useSellFiatSync'
import { useStatusPolling } from '../hooks/useStatusPolling'
import { useSwapApproval } from '../hooks/useSwapApproval'
import { useSwapCallbacks } from '../hooks/useSwapCallbacks'
import { useSwapDisplayValues } from '../hooks/useSwapDisplayValues'
import { useSwapExecution } from '../hooks/useSwapExecution'
import { useSwapHandlers } from '../hooks/useSwapHandlers'
import { useSwapQuoting } from '../hooks/useSwapQuoting'
import { SwapMachineCtx } from '../machines/SwapMachineContext'
import type { Asset, SwapWidgetFilters, SwapWidgetProps } from '../types'
import {
  formatAmountForInput,
  getChainType,
  isWidgetExecutableEvmChainId,
  isWidgetExecutableSolanaChainId,
  isWidgetExecutableUtxoChainId,
} from '../types'
import { validateAddress } from '../utils/addressValidation'
import {
  clearPendingDeposit,
  loadPendingDeposit,
  savePendingDeposit,
} from '../utils/pendingDeposit'
import { resolveReceiveAddress } from '../utils/receiveAddress'
import { resolveSendAddress } from '../utils/sendAddress'
import { ApprovalStep } from './ApprovalStep'
import { DefaultAssets } from './DefaultAssets'
import { DepositStep } from './DepositStep'
import { ExecutionStep } from './ExecutionStep'
import { InputStep } from './InputStep'
import { PoweredBy } from './PoweredBy'
import { SettingsModal } from './SettingsModal'
import { StatusStep } from './StatusStep'
import { TokenSelectModal } from './TokenSelectModal'
import { AppKitWalletProvider, ConnectWalletButton } from './WalletProvider'

type SwapWidgetContentProps = {
  apiClient: ReturnType<typeof createApiClient>
  showPoweredBy: boolean
  showConnectButton: boolean
  isBuyAssetLocked: boolean
  isBuyAmountLocked: boolean
  isReceiveAddressLocked: boolean
  isPayment: boolean
  partnerCode?: string
  canRedirectToShapeshift: boolean
  onSwapSuccess?: (txHash: string) => void
  onSwapError?: (error: Error) => void
  sellFilters: SwapWidgetFilters
  buyFilters: SwapWidgetFilters
  allowedSwapperNames?: SwapWidgetProps['allowedSwapperNames']
  ratesRefetchInterval?: SwapWidgetProps['ratesRefetchInterval']
}

const SwapWidgetContent = ({
  apiClient,
  showPoweredBy,
  showConnectButton,
  isBuyAssetLocked,
  isBuyAmountLocked,
  isReceiveAddressLocked,
  isPayment,
  partnerCode,
  canRedirectToShapeshift,
  onSwapSuccess,
  onSwapError,
  sellFilters,
  buyFilters,
  allowedSwapperNames,
  ratesRefetchInterval,
}: SwapWidgetContentProps) => {
  const state = SwapMachineCtx.useSelector(s => s)
  const actorRef = SwapMachineCtx.useActorRef()

  const isRequotingDeposit =
    state.matches('quoting') && state.context.isDepositFlow && !!state.context.quote

  // Slippage is read when a quote is requested, so it can only be changed where one still can be
  const canEditSettings =
    state.matches('idle') ||
    state.matches('input') ||
    state.matches('error') ||
    state.matches('deposit_expired')

  const [tokenModalType, setTokenModalType] = useState<'sell' | 'buy' | null>(null)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isCustomSlippage, setIsCustomSlippage] = useState(false)

  const displayValues = useSwapDisplayValues({
    apiClient,
    allowedSwapperNames,
    allowShapeshiftRedirect: canRedirectToShapeshift,
    ratesRefetchInterval,
  })
  const { rates, sellAssetBalance, refetchSellBalance, refetchBuyBalance } = displayValues

  const {
    handleSwapTokens,
    handleSellAssetSelect,
    handleBuyAssetSelect,
    handleSellAmountChange,
    handleBuyAmountChange,
    handleToggleSellFiat,
    handleSelectRate,
    handleSlippageChange,
    handleButtonClick,
  } = useSwapHandlers({ partnerCode, allowShapeshiftRedirect: canRedirectToShapeshift })

  const handleSettingsSlippageChange = useCallback(
    (slippage: string, isCustom: boolean) => {
      setIsCustomSlippage(isCustom)
      handleSlippageChange(slippage)
    },
    [handleSlippageChange],
  )

  useSwapQuoting({ apiClient, rates, sellAssetBalance })
  useSwapApproval()
  useSwapExecution()
  useStatusPolling({ apiClient })
  useDepositPolling({ apiClient })
  useSwapCallbacks({ onSwapSuccess, onSwapError, refetchSellBalance, refetchBuyBalance })
  useSellFiatSync(displayValues.sellAssetUsdPrice)

  const hasSavedDepositRef = useRef(false)
  useEffect(() => {
    const snap = actorRef.getSnapshot()
    const {
      quote,
      sendAddress,
      receiveAddress,
      isDepositFlow,
      txHash,
      depositObservedAt,
      trackingResumedAt,
    } = snap.context

    // The saved entry lives as long as tracking does, so a reload mid-settlement keeps the swap
    const isTrackingDeposit =
      isDepositFlow &&
      (snap.matches('awaiting_deposit') ||
        snap.matches('deposit_expired') ||
        snap.matches('polling_status'))

    if (isTrackingDeposit && quote?.depositAddress && sendAddress && receiveAddress) {
      savePendingDeposit({
        quote,
        refundAddress: sendAddress,
        receiveAddress,
        sellAmountBaseUnit: snap.context.sellAmountBaseUnit,
        buyAmountBaseUnit: snap.context.buyAmountBaseUnit,
        txHash: txHash ?? undefined,
        depositObservedAt: depositObservedAt ?? undefined,
        trackingResumedAt: trackingResumedAt ?? undefined,
        txLink: snap.context.txLink ?? undefined,
        swapperTxLink: snap.context.swapperTxLink ?? undefined,
      })
      hasSavedDepositRef.current = true
      return
    }

    // Never clear one we didn't save - it may be a deposit the restore is about to read
    if (hasSavedDepositRef.current) clearPendingDeposit()

    // A link can arrive without a transition, and the saved entry has to carry it
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the rest of the context is read from the snapshot
  }, [
    state.value,
    state.context.txLink,
    state.context.swapperTxLink,
    state.context.trackingResumedAt,
  ])

  return (
    <>
      <div className='ssw-header'>
        <span className='ssw-header-title'>Swap</span>
        <div className='ssw-header-actions'>
          {showConnectButton && <ConnectWalletButton />}
          {canEditSettings && (
            <button
              className='ssw-settings-btn'
              onClick={() => setIsSettingsOpen(true)}
              type='button'
              title='Settings'
            >
              <svg
                width='20'
                height='20'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='2'
              >
                <circle cx='12' cy='12' r='3' />
                <path d='M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z' />
              </svg>
            </button>
          )}
        </div>
      </div>

      <div className='ssw-step-container'>
        {(state.matches('idle') ||
          state.matches('input') ||
          (state.matches('quoting') && !isRequotingDeposit)) && (
          <InputStep
            displayValues={displayValues}
            onOpenTokenModal={setTokenModalType}
            onSellAmountChange={handleSellAmountChange}
            onBuyAmountChange={handleBuyAmountChange}
            onToggleSellFiat={handleToggleSellFiat}
            onSwapTokens={handleSwapTokens}
            onSelectRate={handleSelectRate}
            onButtonClick={handleButtonClick}
            isBuyAssetLocked={isBuyAssetLocked}
            isBuyAmountLocked={isBuyAmountLocked}
            isReceiveAddressLocked={isReceiveAddressLocked}
            allowShapeshiftRedirect={canRedirectToShapeshift}
          />
        )}

        {(state.matches('approval_needed') || state.matches('approving')) && <ApprovalStep />}

        {state.matches('executing') && <ExecutionStep />}

        {(state.matches('awaiting_deposit') ||
          state.matches('deposit_expired') ||
          isRequotingDeposit) && <DepositStep />}

        {(state.matches('polling_status') ||
          state.matches('complete') ||
          state.matches('error')) && <StatusStep isPayment={isPayment} />}
      </div>

      {showPoweredBy && <PoweredBy />}

      <TokenSelectModal
        isOpen={tokenModalType !== null}
        onClose={() => setTokenModalType(null)}
        onSelect={tokenModalType === 'sell' ? handleSellAssetSelect : handleBuyAssetSelect}
        disabledAssetIds={
          (tokenModalType === 'buy' ? buyFilters : sellFilters).disabledAssetIds ?? []
        }
        disabledChainIds={
          (tokenModalType === 'buy' ? buyFilters : sellFilters).disabledChainIds ?? []
        }
        allowedChainIds={(tokenModalType === 'buy' ? buyFilters : sellFilters).allowedChainIds}
        allowedAssetIds={(tokenModalType === 'buy' ? buyFilters : sellFilters).allowedAssetIds}
        allowShapeshiftRedirect={canRedirectToShapeshift}
      />

      {isSettingsOpen && (
        <SettingsModal
          isCustomSlippage={isCustomSlippage}
          onClose={() => setIsSettingsOpen(false)}
          onSlippageChange={handleSettingsSlippageChange}
        />
      )}
    </>
  )
}

type SwapWidgetCoreProps = {
  defaultSellAsset: Asset
  defaultBuyAsset: Asset
  defaultSlippage: string
  apiClient: ReturnType<typeof createApiClient>
  showPoweredBy: boolean
  showConnectButton: boolean
  isBuyAssetLocked: boolean
  defaultReceiveAddress?: string
  isReceiveAddressLocked: boolean
  defaultBuyAmountCryptoBaseUnit?: string
  isBuyAmountLocked: boolean
  partnerCode?: string
  allowShapeshiftRedirect: boolean
  onSwapSuccess?: (txHash: string) => void
  onSwapError?: (error: Error) => void
  sellFilters: SwapWidgetFilters
  buyFilters: SwapWidgetFilters
  allowedSwapperNames?: SwapWidgetProps['allowedSwapperNames']
  ratesRefetchInterval?: SwapWidgetProps['ratesRefetchInterval']
}

const SwapWidgetCore = ({
  defaultSellAsset,
  defaultBuyAsset,
  defaultSlippage,
  apiClient,
  showPoweredBy,
  showConnectButton,
  isBuyAssetLocked,
  defaultReceiveAddress,
  isReceiveAddressLocked,
  defaultBuyAmountCryptoBaseUnit,
  isBuyAmountLocked,
  partnerCode,
  allowShapeshiftRedirect,
  onSwapSuccess,
  onSwapError,
  sellFilters,
  buyFilters,
  allowedSwapperNames,
  ratesRefetchInterval,
}: SwapWidgetCoreProps) => {
  const actorRef = SwapMachineCtx.useActorRef()

  const evm = useEvmSigning()
  const bitcoin = useBitcoinWallet()
  const solana = useSolanaWallet()

  const sellChainId = SwapMachineCtx.useSelector(s => s.context.sellAsset.chainId)
  const buyChainId = SwapMachineCtx.useSelector(s => s.context.buyAsset.chainId)

  const canSignSellChain =
    isWidgetExecutableEvmChainId(sellChainId) ||
    (!!bitcoin && isWidgetExecutableUtxoChainId(sellChainId)) ||
    (!!solana && isWidgetExecutableSolanaChainId(sellChainId))

  const [customReceiveAddress, setCustomReceiveAddress] = useCustomAddress(buyChainId)
  const [customRefundAddress, setCustomRefundAddress] = useCustomAddress(sellChainId)

  const sellChainType = getChainType(sellChainId)
  const buyChainType = getChainType(buyChainId)

  const { status: evmStatus } = useAppKitAccount({ namespace: 'eip155' })
  const { status: utxoStatus } = useAppKitAccount({ namespace: 'bip122' })
  const { status: solanaStatus } = useAppKitAccount({ namespace: 'solana' })

  const isReceiveAddressResolving = useMemo(() => {
    const status = (() => {
      if (buyChainType === 'evm') return evmStatus
      if (buyChainType === 'utxo') return utxoStatus
      if (buyChainType === 'solana') return solanaStatus
    })()
    return status === 'connecting' || status === 'reconnecting'
  }, [buyChainType, evmStatus, utxoStatus, solanaStatus])

  const addressForChain = useCallback(
    (chainType: ReturnType<typeof getChainType>, chainId: string): string | undefined => {
      const address = (() => {
        if (chainType === 'evm') return evm.address
        if (chainType === 'utxo' && isWidgetExecutableUtxoChainId(chainId)) return bitcoin?.address
        if (chainType === 'solana') return solana?.address
        return undefined
      })()

      return address && validateAddress(address, chainId).valid ? address : undefined
    },
    [evm.address, bitcoin?.address, solana?.address],
  )

  const walletSendAddress = useMemo(
    () => addressForChain(sellChainType, sellChainId),
    [addressForChain, sellChainType, sellChainId],
  )

  const sendAddress = useMemo(
    () =>
      resolveSendAddress({
        customAddress: customRefundAddress,
        walletAddress: walletSendAddress,
        sellChainId,
      }),
    [customRefundAddress, walletSendAddress, sellChainId],
  )

  const walletReceiveAddress = useMemo(
    () => addressForChain(buyChainType, buyChainId),
    [addressForChain, buyChainType, buyChainId],
  )

  const receiveAddress = useMemo(
    () =>
      resolveReceiveAddress({
        isLocked: isReceiveAddressLocked,
        defaultAddress: defaultReceiveAddress,
        defaultAddressChainId: defaultBuyAsset.chainId,
        customAddress: customReceiveAddress,
        walletAddress: walletReceiveAddress,
        buyChainId,
      }),
    [
      isReceiveAddressLocked,
      defaultReceiveAddress,
      defaultBuyAsset.chainId,
      customReceiveAddress,
      walletReceiveAddress,
      buyChainId,
    ],
  )

  // Unlike the initial sync below, a locked amount keeps tracking its prop
  useEffect(() => {
    if (!isBuyAmountLocked) return

    actorRef.send({
      type: 'SET_BUY_AMOUNT',
      amount: defaultBuyAmountCryptoBaseUnit
        ? formatAmountForInput(defaultBuyAmountCryptoBaseUnit, defaultBuyAsset.precision)
        : '',
      amountBaseUnit: defaultBuyAmountCryptoBaseUnit,
    })
  }, [isBuyAmountLocked, defaultBuyAmountCryptoBaseUnit, defaultBuyAsset.precision, actorRef])

  const initialSyncRef = useRef(false)
  useLayoutEffect(() => {
    if (initialSyncRef.current) return
    initialSyncRef.current = true
    actorRef.send({ type: 'SET_SELL_ASSET', asset: defaultSellAsset })
    actorRef.send({ type: 'SET_BUY_ASSET', asset: defaultBuyAsset })
    actorRef.send({ type: 'SET_SLIPPAGE', slippage: defaultSlippage })
    if (defaultReceiveAddress) {
      setCustomReceiveAddress(defaultReceiveAddress, defaultBuyAsset.chainId)
    }
    actorRef.send({
      type: 'SET_BUY_AMOUNT',
      amount: defaultBuyAmountCryptoBaseUnit
        ? formatAmountForInput(defaultBuyAmountCryptoBaseUnit, defaultBuyAsset.precision)
        : '',
      amountBaseUnit: defaultBuyAmountCryptoBaseUnit,
    })

    // After the defaults above, which would otherwise overwrite the quote's assets and amounts
    const pending = loadPendingDeposit(Date.now())
    if (pending) {
      actorRef.send({
        type: 'RESTORE_DEPOSIT',
        quote: pending.quote,
        sendAddress: pending.refundAddress,
        receiveAddress: pending.receiveAddress,
        sellAmountBaseUnit: pending.sellAmountBaseUnit,
        buyAmountBaseUnit: pending.buyAmountBaseUnit,
        txHash: pending.txHash,
        depositObservedAt: pending.depositObservedAt,
        trackingResumedAt: pending.trackingResumedAt,
        txLink: pending.txLink,
        swapperTxLink: pending.swapperTxLink,
      })
      setCustomRefundAddress(pending.refundAddress, pending.quote.sellAsset.chainId)
      setCustomReceiveAddress(pending.receiveAddress, pending.quote.buyAsset.chainId)
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps -- defaults are initial-only, ref guard ensures single execution
  }, [actorRef])

  useEffect(() => {
    actorRef.send({ type: 'SET_SEND_ADDRESS', address: sendAddress })
  }, [sendAddress, actorRef])

  useEffect(() => {
    actorRef.send({ type: 'SET_RECEIVE_ADDRESS', address: receiveAddress })
  }, [receiveAddress, actorRef])

  const walletValue: SwapWalletContextValue = useMemo(
    () => ({
      sendAddress,
      walletSendAddress,
      setCustomRefundAddress,
      receiveAddress,
      isReceiveAddressResolving,
      isReceiveAddressBlocked: isReceiveAddressLocked && !receiveAddress,
      customReceiveAddress,
      setCustomReceiveAddress,
      evm,
      bitcoin,
      solana,
      canSignSellChain,
    }),
    [
      sendAddress,
      walletSendAddress,
      receiveAddress,
      isReceiveAddressResolving,
      isReceiveAddressLocked,
      customReceiveAddress,
      setCustomReceiveAddress,
      setCustomRefundAddress,
      evm,
      bitcoin,
      solana,
      canSignSellChain,
    ],
  )

  const hasLockedBuyAmount = isBuyAmountLocked && !!defaultBuyAmountCryptoBaseUnit
  const isPayment = hasLockedBuyAmount && isReceiveAddressLocked && !!defaultReceiveAddress

  // The redirect carries neither the address nor the buy amount, so locking either rules it out
  const canRedirectToShapeshift =
    allowShapeshiftRedirect && !hasLockedBuyAmount && !isReceiveAddressLocked

  return (
    <SwapWalletProvider value={walletValue}>
      <SwapWidgetContent
        apiClient={apiClient}
        showPoweredBy={showPoweredBy}
        showConnectButton={showConnectButton}
        isBuyAssetLocked={isBuyAssetLocked || hasLockedBuyAmount}
        isBuyAmountLocked={isBuyAmountLocked}
        isReceiveAddressLocked={isReceiveAddressLocked}
        isPayment={isPayment}
        partnerCode={partnerCode}
        canRedirectToShapeshift={canRedirectToShapeshift}
        onSwapSuccess={onSwapSuccess}
        onSwapError={onSwapError}
        sellFilters={sellFilters}
        buyFilters={buyFilters}
        allowedSwapperNames={allowedSwapperNames}
        ratesRefetchInterval={ratesRefetchInterval}
      />
    </SwapWalletProvider>
  )
}

export const SwapWidget = (props: SwapWidgetProps) => {
  const apiClient = useMemo(
    () =>
      createApiClient({
        baseUrl: props.apiBaseUrl,
        partnerCode: props.partnerCode,
      }),
    [props.apiBaseUrl, props.partnerCode],
  )

  return (
    <AppKitWalletProvider projectId={props.walletConnectProjectId} chainTypes={props.chainTypes}>
      <DefaultAssets
        theme={props.theme}
        showPoweredBy={props.showPoweredBy ?? true}
        sellAsset={props.defaultSellAsset}
        buyAsset={props.defaultBuyAsset}
      >
        {(defaultSellAsset, defaultBuyAsset) => (
          <SwapMachineCtx.Provider>
            <SwapWidgetCore
              defaultSellAsset={defaultSellAsset}
              defaultBuyAsset={defaultBuyAsset}
              defaultSlippage={props.defaultSlippage ?? '0.5'}
              apiClient={apiClient}
              showPoweredBy={props.showPoweredBy ?? true}
              showConnectButton={props.showConnectButton ?? true}
              isBuyAssetLocked={props.isBuyAssetLocked ?? false}
              defaultReceiveAddress={props.defaultReceiveAddress}
              isReceiveAddressLocked={props.isReceiveAddressLocked ?? false}
              defaultBuyAmountCryptoBaseUnit={props.defaultBuyAmountCryptoBaseUnit}
              isBuyAmountLocked={props.isBuyAmountLocked ?? false}
              partnerCode={props.partnerCode}
              allowShapeshiftRedirect={props.allowShapeshiftRedirect ?? true}
              onSwapSuccess={props.onSwapSuccess}
              onSwapError={props.onSwapError}
              sellFilters={props.sellFilters ?? {}}
              buyFilters={props.buyFilters ?? {}}
              allowedSwapperNames={props.allowedSwapperNames}
              ratesRefetchInterval={props.ratesRefetchInterval}
            />
          </SwapMachineCtx.Provider>
        )}
      </DefaultAssets>
    </AppKitWalletProvider>
  )
}
