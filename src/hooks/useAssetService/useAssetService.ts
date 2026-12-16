import type { AssetId } from '@shapeshiftoss/caip'
import { useQuery } from '@tanstack/react-query'

import { getAssetService, initAssetService } from '@/lib/asset-service'
import { assets } from '@/state/slices/assetsSlice/assetsSlice'
import { portfolio } from '@/state/slices/portfolioSlice/portfolioSlice'
import { preferences } from '@/state/slices/preferencesSlice/preferencesSlice'
import { store, useAppDispatch } from '@/state/store'

const ASSET_SERVICE_QUERY_KEY = ['assetService']

// The assets any account has a balance for, as of the last time the accounts were fetched
const getHeldAssetIds = (): AssetId[] =>
  Object.values(portfolio.selectors.selectAccountBalancesById(store.getState())).flatMap(
    balancesByAssetId => Object.keys(balancesByAssetId ?? {}),
  )

// Safe to call from anywhere - react-query dedupes on the key, so this initializes and loads once
export const useAssetService = () => {
  const dispatch = useAppDispatch()

  return useQuery({
    queryKey: ASSET_SERVICE_QUERY_KEY,
    queryFn: async () => {
      await initAssetService()
      const service = getAssetService()

      dispatch(
        assets.actions.setGeneratedAssets({
          byId: service.assetsById,
          ids: service.assetIds,
          relatedAssetIndex: service.relatedAssetIndex,
          version: service.version,
          watchedAssetIds: preferences.selectors.selectWatchedAssetIds(store.getState()),
          heldAssetIds: getHeldAssetIds(),
        }),
      )

      return true
    },
    staleTime: Infinity,
    gcTime: Infinity,
    // Refetching an errored load from a newly mounted observer would put the gate back on the splash screen in a loop
    retryOnMount: false,
  })
}
