import type { ChainId } from '@shapeshiftoss/caip'
import {
  arbitrumChainId,
  avalancheChainId,
  baseChainId,
  bscChainId,
  btcChainId,
  cronosChainId,
  ethChainId,
  fromChainId,
  gnosisChainId,
  hyperEvmChainId,
  katanaChainId,
  mantleChainId,
  monadChainId,
  optimismChainId,
  plasmaChainId,
  polygonChainId,
  robinhoodChainId,
  seiChainId,
  sonicChainId,
  tronChainId,
  unichainChainId,
} from '@shapeshiftoss/caip'

const SYMBIOSIS_TRON_CHAIN_ID = 728126428
const SYMBIOSIS_BTC_CHAIN_ID = 3652501241

const SYMBIOSIS_SUPPORTED_EVM_CHAIN_IDS: ChainId[] = [
  ethChainId,
  bscChainId,
  polygonChainId,
  avalancheChainId,
  arbitrumChainId,
  optimismChainId,
  baseChainId,
  gnosisChainId,
  mantleChainId,
  seiChainId,
  cronosChainId,
  sonicChainId,
  unichainChainId,
  hyperEvmChainId,
  katanaChainId,
  plasmaChainId,
  monadChainId,
  robinhoodChainId,
]

// Symbiosis uses the EVM chain reference as its chain id, and its own ids for Tron and Bitcoin
const SYMBIOSIS_CHAIN_ID_ENTRIES: [ChainId, number][] = [
  ...SYMBIOSIS_SUPPORTED_EVM_CHAIN_IDS.map((chainId): [ChainId, number] => [
    chainId,
    Number(fromChainId(chainId).chainReference),
  ]),
  [tronChainId, SYMBIOSIS_TRON_CHAIN_ID],
  [btcChainId, SYMBIOSIS_BTC_CHAIN_ID],
]

// Selling BTC is a deposit-address flow that Symbiosis charges no partner fee on
export const SYMBIOSIS_BUY_ONLY_CHAIN_IDS: ChainId[] = [btcChainId]

export const chainIdToSymbiosisChainId: Partial<Record<ChainId, number>> = Object.fromEntries(
  SYMBIOSIS_CHAIN_ID_ENTRIES,
)

export const symbiosisChainIdToChainId: Partial<Record<number, ChainId>> = Object.fromEntries(
  SYMBIOSIS_CHAIN_ID_ENTRIES.map(([chainId, symbiosisChainId]) => [symbiosisChainId, chainId]),
)

// Disabled liquidity providers: bridges we integrate directly, custodial Changelly, and intent routes that skip the partner fee
export const SYMBIOSIS_DISABLED_PROVIDERS =
  'chainflip-bridge,thorchain-bridge,changelly,intent-solver'

// Symbiosis identifies native BTC by this placeholder token address
export const SYMBIOSIS_BTC_TOKEN_ADDRESS = '0xc102C66D4a1e1865Ee962084626Cf4c27D5BFc74'

export const SYMBIOSIS_CROSSCHAIN_SWAP_KIND = 'crosschain-swap'
export const SYMBIOSIS_SRC_CHAIN_SWAP_LABEL = 'src-chain-swap'

// Labels on routes with a leg outside Symbiosis
export const SYMBIOSIS_PARTNER_SWAP_LABEL = 'partner-swap'
export const SYMBIOSIS_SEMI_CENTRALIZED_LABEL = 'semi-centralized'

// /v2/quote answers 'Slippage is too low' under 10 and 'too high' over 1000
export const SYMBIOSIS_MIN_SLIPPAGE_BPS = 10
export const SYMBIOSIS_MAX_SLIPPAGE_BPS = 1000

// Our registered partner address and the fixed fee rate Symbiosis has configured for it
export const SYMBIOSIS_PARTNER_ADDRESS = '0xF5AA59151bE6515C4Ca68A0282CF68B3eA4846fC'
export const SYMBIOSIS_PARTNER_FEE_BPS = '60'
export const SYMBIOSIS_PARTNER_FEE_DESCRIPTION = 'Partner fee'

export const DEFAULT_SYMBIOSIS_EVM_USER_ADDRESS = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
export const DEFAULT_SYMBIOSIS_TRON_USER_ADDRESS = 'TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7'

// metaRoute energy over 31 mainnet calls on 2026-10-05: up to 467,826 bridging the sell token, up to 578,456 with a source swap first
export const SYMBIOSIS_TRON_BRIDGE_ENERGY = '470000'
export const SYMBIOSIS_TRON_SOURCE_SWAP_ENERGY = '580000'

export const SYMBIOSIS_EXPLORER_URL = 'https://explorer.symbiosis.finance'
