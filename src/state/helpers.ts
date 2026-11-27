import type { AssetId } from '@shapeshiftoss/caip'
import { fromAssetId } from '@shapeshiftoss/caip'
import { SwapperName } from '@shapeshiftoss/swapper'
import { KnownChainIds } from '@shapeshiftoss/types'

import type { FeatureFlags } from './slices/preferencesSlice/preferencesSlice'

import { assertUnreachable } from '@/lib/utils'
import { isUtxoChainId } from '@/lib/utils/utxo'

export const isCrossAccountTradeSupported = (swapperName: SwapperName) => {
  switch (swapperName) {
    case SwapperName.Thorchain:
    case SwapperName.Chainflip:
    case SwapperName.Relay:
    case SwapperName.Mayachain:
    case SwapperName.ButterSwap:
    case SwapperName.Bebop:
    case SwapperName.NearIntents:
    case SwapperName.Stonfi:
    case SwapperName.Sunio:
    case SwapperName.Across:
    case SwapperName.Debridge:
    case SwapperName.BobGateway:
    case SwapperName.Symbiosis:
    case SwapperName.Fynd:
    case SwapperName.KyberSwap:
    case SwapperName.Rift:
      return true
    case SwapperName.Zrx:
    case SwapperName.CowSwap:
    case SwapperName.ArbitrumBridge:
    case SwapperName.Portals:
    case SwapperName.Test:
    case SwapperName.Avnu:
    case SwapperName.Cetus:
    case SwapperName.Panora:
      // Technically supported for Arbitrum Bridge, but we disable it for the sake of simplicity for now
      return false
    default:
      assertUnreachable(swapperName)
  }
}

export const getEnabledSwappers = (
  {
    ChainflipSwap,
    PortalsSwap,
    ThorSwap,
    ZrxSwap,
    FyndSwap,
    KyberSwap,
    ArbitrumBridge,
    Cowswap,
    RelaySwapper,
    MayaSwap,
    ButterSwap,
    BebopSwap,
    NearIntentsSwap,
    CetusSwap,
    SunioSwap,
    AvnuSwap,
    StonfiSwap,
    AcrossSwap,
    DebridgeSwap,
    BobGatewaySwap,
    SymbiosisSwap,
    PanoraSwap,
    RiftSwap,
  }: FeatureFlags,
  isCrossAccountTrade: boolean,
  walletName?: string,
  sellAssetId?: AssetId,
): Record<SwapperName, boolean> => {
  const isGridPlusUtxoSell =
    walletName === 'GridPlus' && sellAssetId && isUtxoChainId(fromAssetId(sellAssetId).chainId)

  const isLedgerTronSell =
    walletName === 'Ledger' &&
    sellAssetId &&
    fromAssetId(sellAssetId).chainId === KnownChainIds.TronMainnet

  return {
    [SwapperName.Thorchain]:
      ThorSwap &&
      (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.Thorchain)) &&
      !isGridPlusUtxoSell,
    [SwapperName.Zrx]:
      ZrxSwap && (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.Zrx)),
    [SwapperName.Fynd]:
      FyndSwap && (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.Fynd)),
    [SwapperName.KyberSwap]:
      KyberSwap && (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.KyberSwap)),
    [SwapperName.CowSwap]:
      Cowswap && (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.CowSwap)),
    [SwapperName.ArbitrumBridge]:
      ArbitrumBridge &&
      (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.ArbitrumBridge)),
    [SwapperName.Portals]:
      PortalsSwap && (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.Portals)),
    [SwapperName.Chainflip]:
      ChainflipSwap &&
      (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.Chainflip)),
    [SwapperName.Relay]:
      RelaySwapper &&
      (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.Relay)) &&
      !isGridPlusUtxoSell,
    [SwapperName.Mayachain]:
      MayaSwap && (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.Mayachain)),
    [SwapperName.ButterSwap]:
      ButterSwap && (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.ButterSwap)),
    [SwapperName.Bebop]:
      BebopSwap && (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.Bebop)),
    [SwapperName.NearIntents]:
      NearIntentsSwap &&
      (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.NearIntents)),
    [SwapperName.Cetus]:
      CetusSwap && (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.Cetus)),
    [SwapperName.Sunio]:
      SunioSwap &&
      (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.Sunio)) &&
      !isLedgerTronSell,
    [SwapperName.Avnu]:
      AvnuSwap && (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.Avnu)),
    [SwapperName.Stonfi]:
      StonfiSwap && (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.Stonfi)),
    [SwapperName.Across]:
      AcrossSwap &&
      (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.Across)) &&
      !isLedgerTronSell,
    [SwapperName.Debridge]:
      DebridgeSwap && (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.Debridge)),
    [SwapperName.BobGateway]:
      BobGatewaySwap &&
      (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.BobGateway)) &&
      !isLedgerTronSell,
    [SwapperName.Symbiosis]:
      SymbiosisSwap &&
      (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.Symbiosis)) &&
      !isLedgerTronSell,
    [SwapperName.Panora]:
      PanoraSwap && (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.Panora)),
    [SwapperName.Rift]:
      RiftSwap && (!isCrossAccountTrade || isCrossAccountTradeSupported(SwapperName.Rift)),
    [SwapperName.Test]: false,
  }
}
