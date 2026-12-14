import type { AssetId, ChainId } from '@shapeshiftoss/caip'
import { adapters, fromAssetId } from '@shapeshiftoss/caip'
import axios from 'axios'

import { FiatRampAction } from '../../FiatRampsCommon'
import type { CreateUrlProps } from '../../types'
import type { OnRamperGatewaysResponse } from './types'
import {
  findAssetIdByOnramperCrypto,
  findOnramperTokenIdByAssetId,
  onramperCurrenciesQueryOptions,
} from './utils'

import { getConfig } from '@/config'
import { queryClient } from '@/context/QueryClientProvider/queryClient'
import { bnOrZero } from '@/lib/bignumber/bignumber'

export const getOnRamperAssets = async (): Promise<AssetId[]> => {
  const data = await queryClient.fetchQuery(onramperCurrenciesQueryOptions)
  if (!data) return []
  return convertOnRamperDataToFiatRampAsset(data)
}

const convertOnRamperDataToFiatRampAsset = (response: OnRamperGatewaysResponse): AssetId[] => {
  return Array.from(
    new Set(
      response.message.crypto
        .map(currency => findAssetIdByOnramperCrypto(currency))
        .filter((assetId): assetId is AssetId => Boolean(assetId)),
    ),
  )
}

type OnramperSignRequest = {
  crypto: string
  fiat: string
  action: FiatRampAction
  amount?: string
  language: string
  theme: CreateUrlProps['options']['mode']
  redirectUrl?: string
  wallet?: { chainId: ChainId; address: string }
}

// Onramper rejects non-https redirects with redirect_unsafe at checkout
const isRedirectableAppUrl = (url: string): boolean => {
  const { protocol, hostname } = new URL(url)
  return (
    protocol === 'https:' &&
    (hostname === 'localhost' ||
      hostname === 'shapeshift.com' ||
      hostname.endsWith('.shapeshift.com'))
  )
}

const buildOnramperSignRequest = ({
  crypto,
  assetId,
  address,
  action,
  fiatCurrency,
  fiatAmount,
  amountCryptoPrecision,
  options,
}: CreateUrlProps & { crypto: string }): OnramperSignRequest => {
  const amount = bnOrZero(action === FiatRampAction.Sell ? amountCryptoPrecision : fiatAmount)

  return {
    crypto,
    fiat: fiatCurrency.toUpperCase(),
    action,
    language: options.language,
    theme: options.mode,
    ...(amount.gt(0) ? { amount: amount.toFixed() } : {}),
    ...(options.currentUrl && isRedirectableAppUrl(options.currentUrl)
      ? { redirectUrl: options.currentUrl }
      : {}),
    ...(action === FiatRampAction.Buy && address
      ? { wallet: { chainId: fromAssetId(assetId).chainId, address } }
      : {}),
  }
}

const assertOnramperWidgetUrl = (signedUrl: string): string => {
  const url = new URL(signedUrl)
  const widget = new URL(getConfig().VITE_ONRAMPER_WIDGET_URL)

  if (url.origin !== widget.origin || url.username || url.password || url.pathname !== '/') {
    throw new Error('Invalid checkout URL')
  }

  return url.href
}

const getOnramperCryptoId = async (assetId: AssetId): Promise<string | undefined> => {
  const mappedCryptoId = adapters.assetIdToOnRamperTokenList(assetId)?.[0]
  if (mappedCryptoId) return mappedCryptoId

  const currencies = await queryClient.fetchQuery(onramperCurrenciesQueryOptions)
  if (!currencies) throw new Error('Onramper currencies unavailable')

  return findOnramperTokenIdByAssetId(assetId, currencies)
}

export const createOnRamperUrl = async (props: CreateUrlProps): Promise<string> => {
  const crypto = await getOnramperCryptoId(props.assetId)
  if (!crypto) throw new Error('Asset not supported by Onramper')

  try {
    const { data } = await axios.post<{ url: string }>(
      `${getConfig().VITE_PROXY_API_BASE_URL}/api/v1/onramper/sign`,
      buildOnramperSignRequest({ ...props, crypto }),
      { timeout: 10_000 },
    )

    return assertOnramperWidgetUrl(data.url)
  } catch (error) {
    if (axios.isAxiosError<{ error?: string }>(error) && error.response?.data?.error) {
      throw new Error(error.response.data.error, { cause: error })
    }

    throw error
  }
}
