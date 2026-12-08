import type { AssetId, ChainId } from '@shapeshiftoss/caip'
import { ASSET_NAMESPACE, toAssetId } from '@shapeshiftoss/caip'
import { PortalsSupportedChainIds } from '@shapeshiftoss/swapper'
import { skipToken, useQuery } from '@tanstack/react-query'

import { OrderDirection } from '@/components/OrderDropdown/types'
import { SortOptionsKeys } from '@/components/SortDropdown/types'
import { useAssetService } from '@/hooks/useAssetService/useAssetService'
import { PORTALS_NETWORK_TO_CHAIN_ID } from '@/lib/portals/constants'
import type { TokenInfo } from '@/lib/portals/types'
import { fetchPortalsPlatforms, fetchPortalsTokens, portalTokenToAsset } from '@/lib/portals/utils'
import type { UpsertAssetsPayload } from '@/state/slices/assetsSlice/assetsSlice'
import { assets as assetsSlice } from '@/state/slices/assetsSlice/assetsSlice'
import { marketApi } from '@/state/slices/marketDataSlice/marketDataSlice'
import { selectAssets, selectFeeAssetById } from '@/state/slices/selectors'
import { store, useAppDispatch } from '@/state/store'

export type PortalsAssets = {
  byId: Record<AssetId, TokenInfo>
  ids: AssetId[]
  chainIds: ChainId[]
}

export const DEFAULT_PORTALS_ASSETS_LIMIT = 10

export const usePortalsAssetsQuery = ({
  enabled,
  chainIds,
  sortBy,
  orderBy,
  minApy,
  maxApy,
  tags,
  limit = DEFAULT_PORTALS_ASSETS_LIMIT,
}: {
  enabled: boolean
  chainIds: ChainId[] | undefined
  sortBy?: SortOptionsKeys
  orderBy?: OrderDirection
  minApy?: string
  maxApy?: string
  tags?: string[]
  limit?: number
}) => {
  const dispatch = useAppDispatch()
  const { isSuccess: isAssetServiceReady } = useAssetService()

  const { data: portalsPlatformsData } = useQuery({
    queryKey: ['portalsPlatforms'],
    queryFn: enabled ? () => fetchPortalsPlatforms() : skipToken,
    // This should effectively be considered static as far as the lifecycle of the app/our usage is concerned
    staleTime: Infinity,
  })

  const portalsChainIds = chainIds?.length ? chainIds : PortalsSupportedChainIds

  return useQuery({
    queryKey: [
      'portalsAssets',
      { chainIds: portalsChainIds, orderBy, sortBy, minApy, maxApy, tags, limit },
    ],
    queryFn:
      enabled && isAssetServiceReady && portalsPlatformsData
        ? async () => {
            const tokens = await fetchPortalsTokens({
              totalLimit: limit,
              chainIds: portalsChainIds,
              sortBy: sortBy === SortOptionsKeys.Volume ? 'volumeUsd1d' : 'apy',
              minApy,
              maxApy,
              sortDirection:
                orderBy === OrderDirection.Ascending && sortBy !== SortOptionsKeys.MarketCap
                  ? 'asc'
                  : 'desc',
              tags,
            })

            const state = store.getState()
            const assets = selectAssets(state)
            const portalsAssets: PortalsAssets = { byId: {}, ids: [], chainIds: [] }
            const newAssets: UpsertAssetsPayload = { byId: {}, ids: [] }

            for (const token of tokens) {
              const chainId = PORTALS_NETWORK_TO_CHAIN_ID[token.network]
              if (!chainId) continue

              const assetId = toAssetId({
                chainId,
                assetNamespace: ASSET_NAMESPACE.erc20,
                assetReference: token.address,
              })
              if (portalsAssets.byId[assetId]) continue

              const feeAsset = selectFeeAssetById(state, assetId)
              if (!feeAsset) continue

              const asset = portalTokenToAsset({
                token,
                portalsPlatforms: portalsPlatformsData,
                nativeAsset: feeAsset,
                chainId,
              })

              if (!asset) continue
              if (!token.liquidity) continue

              if (!assets[assetId]) {
                newAssets.byId[assetId] = asset
                newAssets.ids.push(assetId)
              }

              if (!portalsAssets.chainIds.includes(chainId)) portalsAssets.chainIds.push(chainId)

              portalsAssets.byId[assetId] = token
              portalsAssets.ids.push(assetId)
            }

            // upsert fetched assets that don't exist in generatedAssetData.json
            if (newAssets.ids.length) dispatch(assetsSlice.actions.upsertAssets(newAssets))

            // and fetch their market-data since it may or may not be missing
            portalsAssets.ids.forEach(assetId => {
              dispatch(marketApi.endpoints.findByAssetId.initiate(assetId))
            })

            return portalsAssets
          }
        : skipToken,
    gcTime: 60 * 1000 * 5,
    staleTime: 60 * 1000 * 5,
  })
}
