import type { AccountId, AssetId } from '@shapeshiftoss/caip'
import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

import { FiatRampRoutePaths } from '../types'

import { FiatRampAction } from '@/components/Modals/FiatRamps/FiatRampsCommon'
import { selectAssetById } from '@/state/slices/selectors'
import { tradeRampInput } from '@/state/slices/tradeRampInputSlice/tradeRampInputSlice'
import { store, useAppDispatch } from '@/state/store'

type NavigateToRampArgs = {
  action: FiatRampAction
  assetId?: AssetId
  accountId?: AccountId
  replace?: boolean
}

export const useRampNavigation = () => {
  const navigate = useNavigate()
  const dispatch = useAppDispatch()

  const navigateToRamp = useCallback(
    ({ action, assetId, accountId, replace }: NavigateToRampArgs) => {
      const asset = assetId ? selectAssetById(store.getState(), assetId) : undefined
      const isBuy = action === FiatRampAction.Buy

      if (asset) {
        dispatch(tradeRampInput.actions.setManualReceiveAddress(undefined))
        dispatch(
          isBuy
            ? tradeRampInput.actions.setBuyAsset(asset)
            : tradeRampInput.actions.setSellAsset(asset),
        )
        if (accountId) {
          dispatch(
            isBuy
              ? tradeRampInput.actions.setBuyAccountId(accountId)
              : tradeRampInput.actions.setSellAccountId(accountId),
          )
        }
      }

      navigate(isBuy ? FiatRampRoutePaths.Buy : FiatRampRoutePaths.Sell, { replace })
    },
    [dispatch, navigate],
  )

  return { navigateToRamp }
}
