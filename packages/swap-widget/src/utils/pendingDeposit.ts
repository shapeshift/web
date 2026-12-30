import type { QuoteResponse } from '../types'
import { shouldKeepTrackingDeposit } from './swapStatus'

const STORAGE_KEY = 'ssw:pendingDeposit'

export type PendingDeposit = {
  quote: QuoteResponse
  refundAddress: string
  receiveAddress: string
  // Whichever side drove the quote, so a re-quote after expiry asks for the same thing
  sellAmountBaseUnit: string | undefined
  buyAmountBaseUnit: string | undefined
  // Both set once the provider reports the deposit, so a reload rejoins settlement
  txHash: string | undefined
  depositObservedAt: number | undefined
  trackingResumedAt?: number
  // Saved so a reload shows the same links, rather than blanks until the next poll answers
  txLink?: string
  swapperTxLink?: string
}

const isRestorableAsset = (value: unknown): boolean => {
  const asset = value as { chainId?: unknown; precision?: unknown } | null
  return typeof asset?.chainId === 'string' && typeof asset.precision === 'number'
}

const isPendingDeposit = (value: unknown): value is PendingDeposit => {
  const candidate = value as PendingDeposit | null
  const quote = candidate?.quote

  return (
    !!quote?.depositAddress &&
    typeof quote.quoteId === 'string' &&
    typeof quote.expiresAt === 'number' &&
    typeof quote.sellAmountCryptoBaseUnit === 'string' &&
    typeof quote.buyAmountAfterFeesCryptoBaseUnit === 'string' &&
    isRestorableAsset(quote.sellAsset) &&
    isRestorableAsset(quote.buyAsset) &&
    typeof candidate?.refundAddress === 'string' &&
    typeof candidate.receiveAddress === 'string' &&
    // A funded deposit without its observation time has no settlement window to resume
    (!candidate.txHash || typeof candidate.depositObservedAt === 'number') &&
    (candidate.trackingResumedAt === undefined || typeof candidate.trackingResumedAt === 'number')
  )
}

export const clearPendingDeposit = (): void => {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing to clean up when storage is unavailable
  }
}

export const savePendingDeposit = (deposit: PendingDeposit): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(deposit))
  } catch {
    // Unavailable in some embeds - the deposit screen still works for this session
  }
}

export const loadPendingDeposit = (now: number): PendingDeposit | undefined => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return

    const parsed: unknown = JSON.parse(raw)

    const isRestorable =
      isPendingDeposit(parsed) &&
      shouldKeepTrackingDeposit({
        quoteDeadline: parsed.quote.expiresAt,
        depositObservedAt: parsed.depositObservedAt,
        trackingResumedAt: parsed.trackingResumedAt,
        now,
      })

    if (!isRestorable) {
      clearPendingDeposit()
      return
    }

    return parsed
  } catch {
    clearPendingDeposit()
  }
}
