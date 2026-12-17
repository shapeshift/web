import { mayachain } from '../assetData/baseAssets'
import { bn } from '../bignumber/bignumber'

export type MayanodePool = {
  balance_asset: string
  balance_cacao: string
}

const MAYANODE_POOL_ASSET_PRECISION = 8
const MAYANODE_REQUEST_TIMEOUT_MS = 5000

export const fetchMayanodeBtcPool = async (mayanodeUrl: string): Promise<MayanodePool> => {
  // AbortSignal.timeout is missing before Safari 16
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), MAYANODE_REQUEST_TIMEOUT_MS)
  try {
    const response = await fetch(`${mayanodeUrl}/mayachain/pool/BTC.BTC`, {
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`MAYANode pool request failed: ${response.status}`)
    return await response.json()
  } finally {
    clearTimeout(timeoutId)
  }
}

export const getCacaoUsdPrice = (
  { balance_asset, balance_cacao }: MayanodePool,
  poolAssetUsdPrice: string,
): string | undefined => {
  const cacao = bn(balance_cacao)
  if (!cacao.gt(0)) return

  const price = bn(balance_asset)
    .times(poolAssetUsdPrice)
    .div(cacao)
    .shiftedBy(mayachain.precision - MAYANODE_POOL_ASSET_PRECISION)

  return price.gt(0) ? price.toFixed() : undefined
}
