import type { AssetId } from '@shapeshiftoss/caip'
import { useEffect, useRef } from 'react'

import { queueFindByAssetId } from '@/state/slices/marketDataSlice/marketDataSlice'
import { useAppDispatch } from '@/state/store'

export const MARKET_DATA_POLLING_INTERVAL_MS = 5 * 60 * 1000

// Assets are fetched once when they enter the portfolio, then refreshed together while the app is visible
export const usePortfolioMarketDataPolling = (assetIds: AssetId[]) => {
  const dispatch = useAppDispatch()
  const fetchedAssetIdsRef = useRef(new Set<AssetId>())
  const polledAssetIdsRef = useRef<AssetId[]>([])

  useEffect(() => {
    polledAssetIdsRef.current = assetIds

    assetIds.forEach(assetId => {
      if (fetchedAssetIdsRef.current.has(assetId)) return
      fetchedAssetIdsRef.current.add(assetId)
      queueFindByAssetId(dispatch, assetId)
    })
  }, [assetIds, dispatch])

  const hasAssetIds = assetIds.length > 0

  useEffect(() => {
    if (!hasAssetIds) return

    const interval = setInterval(() => {
      if (document.visibilityState !== 'visible') return
      polledAssetIdsRef.current.forEach(assetId => queueFindByAssetId(dispatch, assetId))
    }, MARKET_DATA_POLLING_INTERVAL_MS)

    return () => clearInterval(interval)
  }, [dispatch, hasAssetIds])
}
