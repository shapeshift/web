import type { MinimumAmountDetails } from '../hooks/useSwapRates'
import type { Asset, AssetId } from '../types'
import { formatAmountForInput } from '../types'

export const GENERIC_ERROR_MESSAGE = 'Something went wrong'

export const parseMinimumAmountDetails = (
  details: unknown,
  fallbackAssetId: AssetId,
): MinimumAmountDetails | null => {
  if (!details || typeof details !== 'object') return null

  const minAmountCryptoBaseUnit =
    'minAmountCryptoBaseUnit' in details ? details.minAmountCryptoBaseUnit : undefined
  if (
    typeof minAmountCryptoBaseUnit !== 'string' ||
    !/^\d+$/.test(minAmountCryptoBaseUnit) ||
    BigInt(minAmountCryptoBaseUnit) <= 0n
  ) {
    return null
  }

  let assetId: AssetId = fallbackAssetId
  if ('assetId' in details && details.assetId !== undefined) {
    if (typeof details.assetId !== 'string' || details.assetId.length === 0) {
      return null
    }
    assetId = details.assetId
  }

  return {
    minAmountCryptoBaseUnit,
    assetId,
  }
}

export const formatMinimumAmount = (
  minimumAmountError: MinimumAmountDetails | null | undefined,
  sellAsset: Asset,
): string | undefined =>
  minimumAmountError && minimumAmountError.assetId === sellAsset.assetId
    ? `${formatAmountForInput(minimumAmountError.minAmountCryptoBaseUnit, sellAsset.precision)} ${
        sellAsset.symbol
      }`
    : undefined

export const getErrorMessage = (error: unknown, fallback = 'Unknown error'): string => {
  if (typeof error === 'string') return error
  if (error && typeof error === 'object') {
    const e = error as { shortMessage?: unknown; message?: unknown }
    if (typeof e.shortMessage === 'string' && e.shortMessage) return e.shortMessage
    if (typeof e.message === 'string' && e.message) return e.message
  }
  return fallback
}

export const isUserRejection = (message: string): boolean =>
  ['rejected', 'denied', 'cancelled', 'user refused'].some(term =>
    message.toLowerCase().includes(term),
  )
