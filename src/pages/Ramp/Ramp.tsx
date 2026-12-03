import { useEffect } from 'react'
import { Navigate, Route, Routes, useParams } from 'react-router-dom'

import { FiatRampAction } from '@/components/Modals/FiatRamps/FiatRampsCommon'
import { useRampNavigation } from '@/components/MultiHopTrade/components/FiatRamps/hooks/useRampNavigation'
import { FiatRampRoutePaths } from '@/components/MultiHopTrade/components/FiatRamps/types'
import { useAssetService } from '@/hooks/useAssetService/useAssetService'
import { RampTab } from '@/pages/Trade/tabs/RampTab'

const LegacyRampRedirect = ({ action }: { action: FiatRampAction }) => {
  const { '*': assetIdPath } = useParams()
  const { navigateToRamp } = useRampNavigation()
  const { isPending: isAssetServicePending } = useAssetService()

  useEffect(() => {
    if (isAssetServicePending) return
    navigateToRamp({ action, assetId: assetIdPath || undefined, replace: true })
  }, [action, assetIdPath, isAssetServicePending, navigateToRamp])

  return null
}

const legacyBuyElement = <LegacyRampRedirect action={FiatRampAction.Buy} />
const legacySellElement = <LegacyRampRedirect action={FiatRampAction.Sell} />
const navigateElement = <Navigate to={FiatRampRoutePaths.Buy} replace />
const rampTabElement = <RampTab />

export const Ramp: React.FC = () => {
  return (
    <Routes>
      <Route path='buy/*' element={legacyBuyElement} />
      <Route path='sell/*' element={legacySellElement} />
      <Route path='trade/*' element={rampTabElement} />
      <Route index element={navigateElement} />
    </Routes>
  )
}
