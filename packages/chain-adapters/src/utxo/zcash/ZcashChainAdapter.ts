import type { AssetId } from '@shapeshiftoss/caip'
import { ASSET_REFERENCE, zecAssetId } from '@shapeshiftoss/caip'
import type { RootBip44Params } from '@shapeshiftoss/types'
import { KnownChainIds, UtxoAccountType } from '@shapeshiftoss/types'
import * as unchained from '@shapeshiftoss/unchained-client'
import { bech32m } from 'bech32'
import { encode } from 'bs58check'

import { ErrorHandler } from '../../error/ErrorHandler'
import type { UtxoBuildSendApiTxInput } from '../../types'
import { ChainAdapterDisplayName } from '../../types'
import type { ChainAdapterArgs as BaseChainAdapterArgs } from '../UtxoBaseAdapter'
import { UtxoBaseAdapter } from '../UtxoBaseAdapter'

const SUPPORTED_CHAIN_IDS = [KnownChainIds.ZcashMainnet]
const DEFAULT_CHAIN_ID = KnownChainIds.ZcashMainnet
const SUPPORTED_ACCOUNT_TYPES = [UtxoAccountType.P2pkh]

const MAINNET_P2PKH_VERSION_BYTES = [0x1c, 0xb8]

// https://zips.z.cash/zip-0320
const toTransparentAddress = (tex: string): string => {
  const { prefix, words } = bech32m.decode(tex)
  const hash = bech32m.fromWords(words)
  if (prefix !== 'tex' || hash.length !== 20) throw new Error('Invalid mainnet Zcash TEX address')

  return encode(Buffer.from([...MAINNET_P2PKH_VERSION_BYTES, ...hash]))
}

export interface ChainAdapterArgs extends BaseChainAdapterArgs {
  mayaMidgardUrl: string
}

export class ChainAdapter extends UtxoBaseAdapter<KnownChainIds.ZcashMainnet> {
  public static readonly defaultUtxoAccountType = UtxoAccountType.P2pkh
  public static readonly rootBip44Params: RootBip44Params = {
    purpose: 44,
    coinType: Number(ASSET_REFERENCE.Zcash),
    accountNumber: 0,
  }

  constructor(args: ChainAdapterArgs) {
    super({
      assetId: zecAssetId,
      chainId: DEFAULT_CHAIN_ID,
      rootBip44Params: ChainAdapter.rootBip44Params,
      defaultUtxoAccountType: ChainAdapter.defaultUtxoAccountType,
      parser: new unchained.zcash.TransactionParser({
        assetId: zecAssetId,
        chainId: args.chainId ?? DEFAULT_CHAIN_ID,
        midgardUrl: args.mayaMidgardUrl,
      }),
      supportedAccountTypes: SUPPORTED_ACCOUNT_TYPES,
      supportedChainIds: SUPPORTED_CHAIN_IDS,
      ...args,
    })
  }

  override async buildSendApiTransaction(
    input: UtxoBuildSendApiTxInput<KnownChainIds.ZcashMainnet>,
  ) {
    if (!/^tex/i.test(input.to)) return super.buildSendApiTransaction(input)

    try {
      return await super.buildSendApiTransaction({ ...input, to: toTransparentAddress(input.to) })
    } catch (err) {
      return ErrorHandler(err, { translation: 'chainAdapters.errors.buildTransaction' })
    }
  }

  getDisplayName() {
    return ChainAdapterDisplayName.Zcash
  }

  getName() {
    const enumIndex = Object.values(ChainAdapterDisplayName).indexOf(ChainAdapterDisplayName.Zcash)
    return Object.keys(ChainAdapterDisplayName)[enumIndex]
  }

  getType(): KnownChainIds.ZcashMainnet {
    return KnownChainIds.ZcashMainnet
  }

  getFeeAssetId(): AssetId {
    return this.assetId
  }
}
