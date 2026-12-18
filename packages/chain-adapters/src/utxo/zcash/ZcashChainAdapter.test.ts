import { script, Transaction } from '@shapeshiftoss/bitcoinjs-lib'
import { BTCInputScriptType, BTCOutputAddressType } from '@shapeshiftoss/hdwallet-core'
import { NativeHDWallet } from '@shapeshiftoss/hdwallet-native'
import { UtxoAccountType } from '@shapeshiftoss/types'
import { bech32, bech32m } from 'bech32'
import { describe, expect, it, vi } from 'vitest'

import { assertAddressNotSanctioned } from '../../utils/assertAddressNotSanctioned'
import type { ChainAdapterArgs } from './ZcashChainAdapter'
import { ChainAdapter } from './ZcashChainAdapter'

vi.mock('../../utils/assertAddressNotSanctioned', () => ({
  assertAddressNotSanctioned: vi.fn(),
}))

const vault = 'tex1q7q55q00lfyuqvea56ufzer4ud84frkeskgggx'
const t1 = 't1JZHcqnibJxTv35jNahwsq86VPwZ4fE567'
const memo = '=:e:0x1111111111111111111111111111111111111111'
const request = {
  to: vault,
  value: '461673',
  xpub: 'test-xpub',
  accountNumber: 0,
  skipToAddressValidation: true,
  chainSpecific: {
    accountType: UtxoAccountType.P2pkh,
    satoshiPerByte: '1',
    opReturnData: memo,
  },
}

const setup = () => {
  const getUtxos = vi.fn().mockResolvedValue([
    {
      txid: '01'.repeat(32),
      vout: 0,
      value: '500000',
      path: "m/44'/133'/0'/0/0",
      address: 't1VmmGiyjVNeCjxDZzg7vZmd99WyzVby9yC',
    },
  ])
  const http = {
    getUtxos,
    getAccount: vi.fn().mockResolvedValue({ pubkey: request.xpub, balance: '500000' }),
    getTransaction: vi.fn().mockResolvedValue({ hex: '00' }),
  }
  const adapter = new ChainAdapter({
    providers: { http, ws: {} } as unknown as ChainAdapterArgs['providers'],
    coinName: 'Zcash',
    thorMidgardUrl: '',
    mayaMidgardUrl: '',
  })
  return { adapter, getUtxos }
}

describe('Zcash ZIP 320 deposits', () => {
  it('builds the same THORChain deposit as a t1 payment, including change and memo', async () => {
    const { adapter } = setup()
    const deposit = await adapter.buildSendApiTransaction(request)
    expect(deposit).toEqual(await adapter.buildSendApiTransaction({ ...request, to: t1 }))
    expect(deposit.inputs[0].scriptType).toBe(BTCInputScriptType.SpendAddress)
    expect(deposit.outputs).toMatchObject([
      { addressType: BTCOutputAddressType.Spend, address: t1, amount: request.value },
      { addressType: BTCOutputAddressType.Change, isChange: true, amount: '18327' },
    ])
    expect(deposit.opReturnData).toBe(memo)
    expect(request.to).toBe(vault)
  })

  it('checks the canonical recipient when address screening is enabled', async () => {
    const { adapter } = setup()
    await adapter.buildSendApiTransaction({ ...request, skipToAddressValidation: false })
    expect(vi.mocked(assertAddressNotSanctioned).mock.calls.map(([address]) => address)).toContain(
      t1,
    )
  })

  it.each([memo, memo + ':0/1/0'])(
    'signs the vault script, change and memo %s in order with Native',
    async opReturnData => {
      const { adapter } = setup()
      const wallet = new NativeHDWallet({
        deviceId: 'tex-deposit-test',
        mnemonic: 'all all all all all all all all all all all all',
      })
      await wallet.initialize()
      const deposit = await adapter.buildSendApiTransaction({
        ...request,
        chainSpecific: { ...request.chainSpecific, opReturnData },
      })
      const signed = await wallet.btcSignTx(deposit)
      if (!signed) throw new Error('Missing signed deposit')
      const tx = Transaction.fromHex(signed.serializedTx)
      expect(tx.outs.map(output => output.value)).toEqual([461673n, 18327n, 0n])
      expect(Buffer.from(tx.outs[0].script).toString('hex')).toBe(
        '76a91407814a01effa49c0333da6b8916475e34f548ed988ac',
      )
      expect(tx.outs[2].script).toEqual(
        script.compile([script.OPS.OP_RETURN, Buffer.from(opReturnData)]),
      )
    },
  )

  it('restricts TEX spending to the supported transparent account type', async () => {
    const { adapter, getUtxos } = setup()
    const chainSpecific = { ...request.chainSpecific, accountType: UtxoAccountType.SegwitNative }
    await expect(adapter.buildSendApiTransaction({ ...request, chainSpecific })).rejects.toThrow(
      'transparent inputs',
    )
    expect(getUtxos).not.toHaveBeenCalled()
  })

  it.each([
    'tex1s2rt77ggv6q989lr49rkgzmh5slsksa9khdgte',
    'TEX1S2RT77GGV6Q989LR49RKGZMH5SLSKSA9KHDGTE',
  ])('converts the ZIP 320 reference vector %s', async to => {
    const { adapter } = setup()
    const tx = await adapter.buildSendApiTransaction({ ...request, to })
    expect(tx.outputs[0]).toMatchObject({ address: 't1VmmGiyjVNeCjxDZzg7vZmd99WyzVby9yC' })
  })

  const { words } = bech32m.decode(vault)
  it.each([
    ['mixed case', vault.replace('tex', 'Tex')],
    ['broken checksum', vault.slice(0, -1) + 'q'],
    ['Bech32 checksum', bech32.encode('tex', words)],
    ['testnet', bech32m.encode('textest', words)],
    ['invalid padding', bech32m.encode('tex', [...words, 1])],
    ['short hash', bech32m.encode('tex', bech32m.toWords(Buffer.alloc(19)))],
    ['long hash', bech32m.encode('tex', bech32m.toWords(Buffer.alloc(21)))],
  ])('rejects %s even when the swap skips recipient validation', async (_, to) => {
    const { adapter, getUtxos } = setup()
    await expect(adapter.buildSendApiTransaction({ ...request, to })).rejects.toThrow()
    expect(getUtxos).not.toHaveBeenCalled()
  })
})
