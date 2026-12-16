import { createQueryKeys } from '@lukemorales/query-key-factory'
import type { AssetId, ChainId } from '@shapeshiftoss/caip'
import { fromAssetId, solanaChainId, tronChainId } from '@shapeshiftoss/caip'
import { evmChainIds } from '@shapeshiftoss/chain-adapters'
import type { EvmChainId } from '@shapeshiftoss/types'
import { getNativeErc20Address } from '@shapeshiftoss/utils'
import type { Result } from '@sniptt/monads'
import { Err, Ok } from '@sniptt/monads'

import { GetAllowanceErr } from '../types'

import type { PartialFields } from '@/lib/types'
import { assertGetChainAdapter, assertGetTronChainAdapter } from '@/lib/utils'
import type { GetFeesWithWalletEip1559SupportArgs } from '@/lib/utils/evm'
import { getErc20Allowance } from '@/lib/utils/evm'
import { assertGetSolanaChainAdapter } from '@/lib/utils/solana'
import { getTrc20Allowance } from '@/lib/utils/tron'

export const common = createQueryKeys('common', {
  allowanceCryptoBaseUnit: (
    assetId: AssetId | undefined,
    spender: string | undefined,
    from: string | undefined,
  ) => ({
    queryKey: ['allowanceCryptoBaseUnit', assetId, spender, from],
    queryFn: async (): Promise<Result<string, GetAllowanceErr>> => {
      if (!assetId) throw new Error('assetId is required')
      if (!spender) throw new Error('spender is required')
      if (!from) throw new Error('from address is required')

      const { chainId, assetReference } = fromAssetId(assetId)

      // Asserts and makes the query error (i.e isError) if this errors - *not* a monadic error
      const adapter = assertGetChainAdapter(chainId)

      const nativeErc20Address = getNativeErc20Address(assetId)

      // No approval needed for selling a fee asset, unless it's also an ERC20
      if (assetId === adapter.getFeeAssetId() && !nativeErc20Address) {
        return Err(GetAllowanceErr.IsFeeAsset)
      }

      // Handle TRON chain
      if (chainId === tronChainId) {
        const allowanceOnChainCryptoBaseUnit = await getTrc20Allowance({
          address: assetReference,
          spender,
          from,
          chainId,
        })

        return Ok(allowanceOnChainCryptoBaseUnit)
      }

      // Handle EVM chains
      if (!evmChainIds.includes(chainId as EvmChainId)) {
        return Err(GetAllowanceErr.NotEVMChain)
      }

      const allowanceOnChainCryptoBaseUnit = await getErc20Allowance({
        address: nativeErc20Address ?? assetReference,
        spender,
        from,
        chainId,
      })

      return Ok(allowanceOnChainCryptoBaseUnit)
    },
  }),
  evmFees: ({
    data,
    to,
    value,
    chainId,
    from,
  }: PartialFields<
    Omit<GetFeesWithWalletEip1559SupportArgs, 'wallet' | 'adapter'>,
    'data' | 'to' | 'from'
  > & {
    chainId: ChainId | undefined
  }) => ({
    queryKey: ['evmFees', to, chainId, data, value, from],
  }),
  tronFees: ({
    chainId,
    to,
    from,
    value,
    data,
  }: {
    chainId: ChainId | undefined
    to: string | undefined
    from: string | undefined
    value: string
    data: string | undefined
  }) => ({
    queryKey: ['tronFees', chainId, to, from, value, data],
    queryFn: async () => {
      if (!chainId || !to || !from || !data) throw new Error('Missing tron fee parameters')

      const { fast } = await assertGetTronChainAdapter(chainId).getFeeData({
        to,
        value,
        sendMax: false,
        chainSpecific: { from, data },
      })

      return { networkFeeCryptoBaseUnit: fast.txFee }
    },
  }),
  solanaRentExemptionLamports: (dataLength: number) => ({
    queryKey: ['solanaRentExemptionLamports', dataLength],
    queryFn: () => assertGetSolanaChainAdapter(solanaChainId).getRentExemptionLamports(dataLength),
  }),
  hdwalletNativeVaultsList: () => ({
    queryKey: ['hdwalletNativeVaultsList'],
    queryFn: async () => {
      const Vault = await import('@shapeshiftoss/hdwallet-native-vault').then(m => m.Vault)

      const storedWallets = await Vault.list().then(vaultIds =>
        Promise.all(
          vaultIds.map(async id => {
            const meta = await Vault.meta(id)
            const name = String(meta?.get('name') ?? id)
            return { id, name }
          }),
        ),
      )

      return storedWallets
    },
  }),
})
