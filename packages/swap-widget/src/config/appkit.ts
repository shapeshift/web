import type { AppKitNetwork } from '@reown/appkit/networks'
import {
  arbitrum,
  avalanche,
  base,
  bsc,
  gnosis,
  hyperEvm,
  katana,
  mainnet,
  mantle,
  megaeth,
  monad,
  optimism,
  plasma,
  polygon,
  robinhood,
} from '@reown/appkit/networks'
import { createAppKit, modal } from '@reown/appkit/react'
import { WagmiAdapter } from '@reown/appkit-adapter-wagmi'
import type { Config } from 'wagmi'

import type { SwapWidgetChainType } from '../chainTypes/types'
import { getChainIcon } from '../constants/chains'
import { arc, elysium } from '../constants/viemChains'
import { guardWalletInitiatedConnects } from './walletInitiatedConnect'

const EVM_NETWORKS: readonly AppKitNetwork[] = [
  mainnet,
  polygon,
  arbitrum,
  optimism,
  base,
  avalanche,
  bsc,
  gnosis,
  monad,
  megaeth,
  hyperEvm,
  plasma,
  katana,
  elysium,
  robinhood,
  arc,
  mantle,
]

// Reown has no artwork for some networks (Monad, MegaETH, ...) and renders a globe;
// supply our own icons, keyed by network id as AppKit expects.
const getChainImages = (networks: readonly AppKitNetwork[]): Record<number | string, string> =>
  Object.fromEntries(
    networks.flatMap(network => {
      // EVM entries are plain viem chains without a caipNetworkId
      const chainId = 'caipNetworkId' in network ? network.caipNetworkId : `eip155:${network.id}`
      const image = getChainIcon(chainId)
      return image ? [[network.id, image]] : []
    }),
  )

// AppKit keeps a module-level `modal` singleton, set by `createAppKit` whether
// it's called by this widget (self-init) or by the host app. Reading it lets the
// widget detect — and hook into — an AppKit the host already initialized, as long
// as `@reown/appkit*` is deduped to a single shared copy in the consumer's tree.
export const isAppKitInitialized = (): boolean => modal !== undefined

// AppKit is created once, possibly by the host, so only chain types it has an adapter for can sign
export const getAppKitChainTypes = (
  chainTypes: readonly SwapWidgetChainType[],
): SwapWidgetChainType[] =>
  chainTypes.filter(({ network }) => !!modal?.chainAdapters?.[network.chainNamespace])

// The active wagmi Config, read off the AppKit singleton's EVM adapter. Works in
// both modes — self-init (we registered the adapter via createAppKit) and
// host-owned (the host's adapter). Because the widget can pull the shared config
// from the singleton, it builds its own WagmiProvider from it — so a host only
// needs to call `createAppKit()`, with no WagmiProvider/QueryClient wrapping.
export const getActiveWagmiConfig = (): Config | undefined => {
  const evmAdapter = modal?.chainAdapters?.eip155 as WagmiAdapter | undefined
  return evmAdapter?.wagmiConfig
}

// AppKit returns to the network list after a switch; close once the new network has an account
const closeModalAfterNetworkSwitch = (appKit: ReturnType<typeof createAppKit>) => {
  let lastNetworkId = appKit.getState().selectedNetworkId

  return appKit.subscribeState(state => {
    const hasSwitched = state.selectedNetworkId !== lastNetworkId
    lastNetworkId = state.selectedNetworkId
    if (!hasSwitched || !state.open) return

    const namespace = state.activeChain
    if (namespace && appKit.getAddressByChainNamespace(namespace)) void appKit.close()
  })
}

export const initializeAppKit = (
  projectId: string,
  chainTypes: readonly SwapWidgetChainType[],
): void => {
  // Already initialized — either by a previous call here, or by the host app. In
  // the latter case we skip entirely and reuse the host's AppKit + wagmi config.
  if (modal) return

  const wagmiAdapter = new WagmiAdapter({
    networks: [...EVM_NETWORKS],
    projectId,
  })

  const networks: AppKitNetwork[] = [
    ...EVM_NETWORKS,
    ...chainTypes.map(chainType => chainType.network),
  ]

  const appKit = createAppKit({
    adapters: [wagmiAdapter, ...chainTypes.map(chainType => chainType.createAdapter())],
    projectId,
    networks: networks as [AppKitNetwork, ...AppKitNetwork[]],
    chainImages: getChainImages(networks),
    features: {
      send: false,
    },
  })

  closeModalAfterNetworkSwitch(appKit)
  guardWalletInitiatedConnects(wagmiAdapter.wagmiConfig)
}
