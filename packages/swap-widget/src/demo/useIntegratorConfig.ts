import { useCallback, useMemo, useState } from 'react'

import type { BuyAmountProps, ReceiveAddressProps, SwapWidgetProps } from '../types'

export type IntegratorConfig = {
  sellAssetId: string
  buyAssetId: string
  isBuyAssetLocked: boolean
  buyAmountCryptoBaseUnit: string
  isBuyAmountLocked: boolean
  receiveAddress: string
  isReceiveAddressLocked: boolean
}

export const EMPTY_INTEGRATOR_CONFIG: IntegratorConfig = {
  sellAssetId: '',
  buyAssetId: '',
  isBuyAssetLocked: false,
  buyAmountCryptoBaseUnit: '',
  isBuyAmountLocked: false,
  receiveAddress: '',
  isReceiveAddressLocked: false,
}

type IntegratorProps = Pick<
  SwapWidgetProps,
  'defaultSellAsset' | 'defaultBuyAsset' | 'isBuyAssetLocked'
> &
  ReceiveAddressProps &
  BuyAmountProps

const toIntegratorProps = (config: IntegratorConfig): IntegratorProps => {
  const receiveAddress = config.receiveAddress.trim()
  const buyAmount = config.buyAmountCryptoBaseUnit.trim()

  // Each lock only exists alongside the value it locks, so the pairs are built together
  const receiveAddressProps: ReceiveAddressProps = receiveAddress
    ? {
        defaultReceiveAddress: receiveAddress,
        isReceiveAddressLocked: config.isReceiveAddressLocked,
      }
    : {}

  const buyAmountProps: BuyAmountProps = buyAmount
    ? { defaultBuyAmountCryptoBaseUnit: buyAmount, isBuyAmountLocked: config.isBuyAmountLocked }
    : {}

  return {
    defaultSellAsset: config.sellAssetId.trim() || undefined,
    defaultBuyAsset: config.buyAssetId.trim() || undefined,
    isBuyAssetLocked: config.isBuyAssetLocked,
    ...receiveAddressProps,
    ...buyAmountProps,
  }
}

export const useIntegratorConfig = () => {
  const [config, setConfig] = useState(EMPTY_INTEGRATOR_CONFIG)
  const [widgetKey, setWidgetKey] = useState(0)

  // Defaults only seed when the widget mounts, so every apply remounts it
  const applyConfig = useCallback((next: IntegratorConfig) => {
    setConfig(next)
    setWidgetKey(key => key + 1)
  }, [])

  const integratorProps = useMemo(() => toIntegratorProps(config), [config])

  return { config, applyConfig, integratorProps, widgetKey }
}

export type IntegratorConfigState = ReturnType<typeof useIntegratorConfig>
