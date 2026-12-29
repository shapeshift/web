import type { AvatarProps } from '@chakra-ui/react'
import { SwapperName } from '@shapeshiftoss/swapper'
import { useMemo } from 'react'

import ZrxIcon from './0x-icon.png'
import AcrossIcon from './across-icon.svg'
import ArbitrumBridgeIcon from './arbitrum-bridge-icon.png'
import AvnuIcon from './avnu-icon.jpg'
import BebopIcon from './bebop-icon.png'
import BobGatewayIcon from './bob-gateway-icon.png'
import ButterSwapIcon from './butterswap.png'
import CetusIcon from './cetus-icon.jpg'
import ChainflipIcon from './chainflip-icon.png'
import CowIcon from './cow-icon.png'
import DebridgeIcon from './debridge-icon.svg'
import FyndIcon from './fynd-icon.png'
import KyberSwapIcon from './kyberswap-icon.png'
import MayachainIcon from './maya_logo.png'
import NearIntentsIcon from './near-intents-icon.png'
import PanoraIcon from './panora-icon.png'
import PortalsIcon from './portals-icon.png'
import RelayIcon from './relay-icon.svg'
import RiftIcon from './rift-icon.png'
import StonfiIcon from './stonfi-icon.png'
import SunioIcon from './sunio-icon.png'
import SymbiosisIcon from './symbiosis-icon.png'
import THORChainIcon from './thorchain-icon.png'

import { LazyLoadAvatar } from '@/components/LazyLoadAvatar'
import { assertUnreachable } from '@/lib/utils'

export const SwapperIcon = ({
  swapperName,
  size = 'xs',
}: {
  swapperName: SwapperName
  size?: AvatarProps['size']
}) => {
  const icon = useMemo(() => {
    switch (swapperName) {
      case SwapperName.CowSwap:
        return CowIcon
      case SwapperName.Zrx:
        return ZrxIcon
      case SwapperName.Thorchain:
        return THORChainIcon
      case SwapperName.ArbitrumBridge:
        return ArbitrumBridgeIcon
      case SwapperName.Portals:
        return PortalsIcon
      case SwapperName.Chainflip:
        return ChainflipIcon
      case SwapperName.Relay:
        return RelayIcon
      case SwapperName.Mayachain:
        return MayachainIcon
      case SwapperName.ButterSwap:
        return ButterSwapIcon
      case SwapperName.Bebop:
        return BebopIcon
      case SwapperName.NearIntents:
        return NearIntentsIcon
      case SwapperName.Cetus:
        return CetusIcon
      case SwapperName.Sunio:
        return SunioIcon
      case SwapperName.Avnu:
        return AvnuIcon
      case SwapperName.Stonfi:
        return StonfiIcon
      case SwapperName.Across:
        return AcrossIcon
      case SwapperName.Debridge:
        return DebridgeIcon
      case SwapperName.Fynd:
        return FyndIcon
      case SwapperName.KyberSwap:
        return KyberSwapIcon
      case SwapperName.BobGateway:
        return BobGatewayIcon
      case SwapperName.Symbiosis:
        return SymbiosisIcon
      case SwapperName.Panora:
        return PanoraIcon
      case SwapperName.Rift:
        return RiftIcon
      case SwapperName.Test:
        return ''
      default:
        assertUnreachable(swapperName)
    }
  }, [swapperName])

  return <LazyLoadAvatar size={size} src={icon} />
}
