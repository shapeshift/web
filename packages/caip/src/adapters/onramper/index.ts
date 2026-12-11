import entries from 'lodash/entries'

import type { AssetId } from '../../assetId/assetId'
import {
  aptosAssetId,
  arbitrumAssetId,
  arcAssetId,
  avalancheAssetId,
  baseAssetId,
  bchAssetId,
  bscAssetId,
  btcAssetId,
  celoAssetId,
  cosmosAssetId,
  cronosAssetId,
  dogeAssetId,
  ethAssetId,
  gnosisAssetId,
  hyperEvmAssetId,
  inkAssetId,
  ltcAssetId,
  mantleAssetId,
  monadAssetId,
  nearAssetId,
  optimismAssetId,
  polygonAssetId,
  robinhoodAssetId,
  solAssetId,
  sonicAssetId,
  starknetAssetId,
  suiAssetId,
  thorchainAssetId,
  tonAssetId,
  tronAssetId,
  usdcOnAptosAssetId,
  usdtOnTonAssetId,
  zecAssetId,
} from '../../constants'

type OnRamperTokenId = string

// Natives and tokens Onramper lists without a contract address; other tokens resolve from its supported list
const AssetIdToOnRamperIdMap: Record<AssetId, OnRamperTokenId[]> = {
  [bscAssetId]: ['bnb_bsc'],
  [dogeAssetId]: ['doge_dogecoin'],
  [ethAssetId]: ['eth'],
  [arbitrumAssetId]: ['eth_arbitrum'],
  [optimismAssetId]: ['eth_optimism'],
  [baseAssetId]: ['eth_base'],
  [ltcAssetId]: ['ltc_litecoin'],
  [polygonAssetId]: ['matic_polygon'],
  [thorchainAssetId]: ['rune_thorchain'],
  [avalancheAssetId]: ['avax_avaxc'],
  [btcAssetId]: ['btc'],
  [bchAssetId]: ['bch_bitcoincash'],
  [cosmosAssetId]: ['atom_cosmos'],
  [gnosisAssetId]: ['xdai_gnosis'],
  [solAssetId]: ['sol'],
  [zecAssetId]: ['zec_zcash'],
  [tronAssetId]: ['trx_tron'],
  [tonAssetId]: ['ton_ton'],
  [nearAssetId]: ['near_near'],
  [suiAssetId]: ['sui_sui'],
  [aptosAssetId]: ['apt_aptos'],
  [starknetAssetId]: ['strk_starknet'],
  [monadAssetId]: ['mon_monad'],
  [hyperEvmAssetId]: ['hype_hyperevm'],
  [mantleAssetId]: ['mnt_mantle'],
  [inkAssetId]: ['eth_ink'],
  [celoAssetId]: ['celo_celo'],
  [sonicAssetId]: ['sonic_sonic'],
  [arcAssetId]: ['usdc_arc'],
  [cronosAssetId]: ['cro_cronos'],
  [robinhoodAssetId]: ['eth_robinhood'],
  [usdtOnTonAssetId]: ['usdt_ton'],
  [usdcOnAptosAssetId]: ['usdc_aptos'],
}

// explodes and inverts the assetId => tokenId[] map by creating a 1to1 token => assetId mapping
const invertMap = () => {
  const invertedMap: Record<OnRamperTokenId, AssetId> = {}
  entries(AssetIdToOnRamperIdMap).flatMap(([assetId, idList]) =>
    idList.forEach(id => {
      invertedMap[id] = assetId
    }),
  )
  return invertedMap
}

const OnRamperIdToAssetIdMap = invertMap()

export const onRamperTokenIdToAssetId = (tokenId: OnRamperTokenId): AssetId | undefined =>
  OnRamperIdToAssetIdMap[tokenId]

export const assetIdToOnRamperTokenList = (assetId: AssetId): OnRamperTokenId[] | undefined =>
  AssetIdToOnRamperIdMap[assetId]
