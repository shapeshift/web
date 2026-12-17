import { bn, mayachain } from '@shapeshiftoss/utils'

type MayanodePool = {
  balance_asset: string
  balance_cacao: string
}

const MAYANODE_BTC_POOL_URL = 'https://api.mayachain.shapeshift.com/lcd/mayachain/pool/BTC.BTC'
const MAYANODE_POOL_ASSET_PRECISION = 8

export const fetchMayanodeBtcPool = async (): Promise<MayanodePool> => {
  const response = await fetch(MAYANODE_BTC_POOL_URL, { signal: AbortSignal.timeout(5000) })
  if (!response.ok) throw new Error(`MAYANode pool request failed: ${response.status}`)
  return response.json()
}

export const getCacaoUsdPrice = (
  { balance_asset, balance_cacao }: MayanodePool,
  poolAssetUsdPrice: string,
) => {
  const cacao = bn(balance_cacao)
  if (!cacao.gt(0)) return undefined

  const price = bn(balance_asset)
    .times(poolAssetUsdPrice)
    .div(cacao)
    .shiftedBy(mayachain.precision - MAYANODE_POOL_ASSET_PRECISION)

  return price.gt(0) ? price.toFixed() : undefined
}
