import { createTransaction, getDefaultVersions } from '@ledgerhq/hw-app-btc/lib/createTransaction'
import { getTrustedInput } from '@ledgerhq/hw-app-btc/lib/getTrustedInput'
import { serializeTransactionOutputs } from '@ledgerhq/hw-app-btc/lib/serializeTransaction'
import { splitTransaction } from '@ledgerhq/hw-app-btc/lib/splitTransaction'
import type { Transaction } from '@ledgerhq/hw-app-btc/lib/types'
import { createTransaction as createTransactionEsm } from '@ledgerhq/hw-app-btc/lib-es/createTransaction'
import { getTrustedInput as getTrustedInputEsm } from '@ledgerhq/hw-app-btc/lib-es/getTrustedInput'
import { splitTransaction as splitTransactionEsm } from '@ledgerhq/hw-app-btc/lib-es/splitTransaction'
import Transport from '@ledgerhq/hw-transport'
import * as core from '@shapeshiftoss/hdwallet-core'
import { createHash } from 'crypto'
import { describe, expect, it, vi } from 'vitest'

import { fixtures, shieldedOutputFixture } from './__fixtures__/zcashV6'
import { btcSignTx } from './bitcoin'
import type { LedgerTransport } from './transport'

const additionals = ['zcash', 'sapling']

describe.each([
  ['lib', splitTransaction],
  ['lib-es', splitTransactionEsm],
])('Zcash previous transactions (%s)', (_, split) => {
  it.each(fixtures)('parses $name and matches live explorer vout', fixture => {
    const tx = split(fixture.hex, true, true, additionals)
    expect(tx.version.readUInt32LE(0)).toBe(0x80000000 + fixture.version)
    expect(tx.nVersionGroupId?.readUInt32LE(0)).toBe(
      fixture.version === 6 ? 0xd884b698 : 0x26a7270a,
    )
    expect(tx.consensusBranchId?.toString('hex')).toBe(fixture.hex.slice(16, 24))
    expect(tx.locktime).toEqual(Buffer.from(fixture.hex.slice(24, 32), 'hex'))
    expect(tx.nExpiryHeight).toEqual(Buffer.from(fixture.hex.slice(32, 40), 'hex'))
    expect(
      tx.outputs?.map(({ amount, script }) => ({
        amount: amount.toString('hex'),
        script: script.toString('hex'),
      })),
    ).toEqual(
      fixture.vout.map(({ value, script }) => {
        const amount = Buffer.alloc(8)
        amount.writeBigUInt64LE(BigInt(value))
        return { amount: amount.toString('hex'), script }
      }),
    )
  })

  it('rejects a truncated Ironwood bundle', () => {
    expect(() => split(shieldedOutputFixture.hex.slice(0, -2), true, true, additionals)).toThrow()
  })

  it('rejects a negative Ironwood proof length', () => {
    const tx = Buffer.from(shieldedOutputFixture.hex, 'hex')
    const { ironwood } = split(
      shieldedOutputFixture.hex,
      true,
      true,
      additionals,
    ) as Transaction & {
      ironwood: NonNullable<Transaction['orchard']>
    }
    const authorizationSize = (ironwood.vActions.length + 1) * 64
    const proofLengthOffset =
      tx.length - authorizationSize - ironwood.proofs.length - ironwood.sizeProofs.length
    const negativeLength = Buffer.from('feffffffff', 'hex')
    const malformed = Buffer.concat([
      tx.subarray(0, proofLengthOffset),
      negativeLength,
      tx.subarray(proofLengthOffset + ironwood.sizeProofs.length),
    ])
    expect(() => split(malformed.toString('hex'), true, true, additionals)).toThrow(
      'Invalid Zcash proof length',
    )
  })

  it('rejects trailing bytes after a v5 bundle', () => {
    expect(() => split(`${fixtures[0].hex}00`, true, true, additionals)).toThrow(
      'Invalid Zcash bundle length',
    )
  })

  it('rejects unsupported v7 parents before parsing them as Bitcoin', () => {
    expect(() => split('0700008020a38787', true, true, additionals)).toThrow('v5 or v6')
  })

  it('preserves v5 parsing apart from the funding branch ID', () => {
    const { consensusBranchId, ...tx } = split(fixtures[0].hex, true, true, additionals)
    expect(consensusBranchId?.readUInt32LE(0)).toBe(0x77190ad9)
    expect(createHash('sha256').update(JSON.stringify(tx)).digest('hex')).toBe(
      'dffbfb67ca80fe499723ab84dcb9a6cf827fa447b8d97372660e1301623c680b',
    )
  })

  it('rejects a v6 version group ID from a different format', () => {
    const hex = fixtures[1].hex
    expect(() =>
      split(hex.slice(0, 8) + '0a27a726' + hex.slice(16), true, true, additionals),
    ).toThrow('unexpected Zcash v6 version group id')
  })
})

describe.each([
  ['lib', splitTransaction, getTrustedInput],
  ['lib-es', splitTransactionEsm, getTrustedInputEsm],
] as const)('Zcash funding output streaming (%s)', (_, split, getTrusted) => {
  it('splits output scripts that exceed one APDU', async () => {
    const previous = split(fixtures[0].hex, true, true, additionals)
    const script = Buffer.alloc(300, 0x51)
    previous.outputs![0].script = script
    const transport = new Transport()
    const exchange = vi
      .spyOn(transport, 'exchange')
      .mockResolvedValue(Buffer.concat([Buffer.alloc(56), Buffer.from('9000', 'hex')]))
    await getTrusted(transport, 0, previous, additionals)
    const payloads = exchange.mock.calls.map(([apdu]) => apdu.subarray(5))
    expect(Math.max(...payloads.map(payload => payload.length))).toBeLessThanOrEqual(255)
    const output = Buffer.concat([
      previous.outputs![0].amount,
      Buffer.from('fd2c01', 'hex'),
      script,
    ])
    expect(Buffer.concat(payloads).includes(output)).toBe(true)
  })
})

const fixture = shieldedOutputFixture
const expectedInput = Buffer.concat([
  Buffer.from(fixture.txid, 'hex').reverse(),
  Buffer.from('01000000', 'hex'),
  Buffer.alloc(8),
])
expectedInput.writeBigUInt64LE(BigInt(fixture.vout[1].value), 36)
// Device token: prefix, outpoint, amount and opaque MAC.
const token = Buffer.concat([Buffer.alloc(4), expectedInput, Buffer.alloc(8, 0xab)])

const mockTransport = (response = token) => {
  const transport = new Transport()
  const send = vi.spyOn(transport, 'send').mockImplementation(async (_cla, ins, _p1, _p2, data) => {
    if (ins === 0x42) {
      const final = Buffer.from('0000000004161c3600', 'hex')
      return Buffer.concat([
        data?.equals(final) ? response : Buffer.alloc(0),
        Buffer.from('9000', 'hex'),
      ])
    }
    if (ins === 0x40) {
      const publicKey = Buffer.from(
        '0479be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798' +
          '483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8',
        'hex',
      )
      return Buffer.concat([Buffer.from([65]), publicKey, Buffer.from([0]), Buffer.alloc(32)])
    }
    return Buffer.from('30009000', 'hex')
  })
  return { transport, send }
}

const createSpendingTransaction = async (
  create: typeof createTransaction,
  previous: Transaction,
  blockHeight = core.ZCASH_UPGRADE_ACTIVATION_HEIGHT,
  response = token,
  trusted = true,
) => {
  const { transport, send } = mockTransport(response)
  const tx = Object.assign(previous, { expectedZcashInput: expectedInput })
  const hex = await create(transport, {
    inputs: [[tx, 1, undefined, undefined]],
    associatedKeysets: ["44'/133'/0'/0/0"],
    outputScriptHex: '0101000000000000000151',
    additionals,
    expiryHeight: Buffer.alloc(4),
    useTrustedInputForSegwit: trusted,
    blockHeight,
  })
  return { hex, calls: send.mock.calls }
}

describe('Zcash spending transaction version guards', () => {
  it.each([
    {
      flags: ['zcash', 'sapling'],
      expiryHeight: Buffer.alloc(4),
      version: 0x80000005,
    },
    { flags: ['sapling'], expiryHeight: Buffer.alloc(4), version: 0x80000004 },
    { flags: ['zcash', 'sapling'], expiryHeight: undefined, version: 1 },
  ])(
    'selects $version with $flags and expiry $expiryHeight',
    ({ flags, expiryHeight, version }) => {
      expect(
        getDefaultVersions({
          isZcash: flags.includes('zcash'),
          sapling: flags.includes('sapling'),
          isDecred: false,
          expiryHeight,
        }).defaultVersion.readUInt32LE(0),
      ).toBe(version)
    },
  )
})

describe.each([
  ['lib', splitTransaction, createTransaction],
  ['lib-es', splitTransactionEsm, createTransactionEsm],
] as const)('Ledger Zcash trusted inputs (%s)', (_, split, create) => {
  it.each([
    [3543405, '050000800a27a726d90a1977'],
    [core.ZCASH_UPGRADE_ACTIVATION_HEIGHT, '050000800a27a7269230e142'],
  ] as const)('streams and serializes the v5 spending header at %i', async (height, header) => {
    const previous = split(fixture.hex, true, true, additionals)
    const { hex, calls } = await createSpendingTransaction(create, previous, height)
    const bytes = Buffer.from(hex, 'hex')
    expect(bytes.readUInt32LE(0)).toBe(0x80000005)
    expect(bytes.readUInt32LE(4)).toBe(0x26a7270a)
    expect(hex.slice(0, 24)).toBe(header)
    expect(bytes.subarray(12, 20)).toEqual(Buffer.alloc(8))
    const headers = calls.filter(([, ins, p1]) => ins === 0x44 && p1 === 0)
    expect(headers).toHaveLength(2)
    headers.forEach(([, , , , data]) => {
      expect(data?.subarray(0, 12).toString('hex')).toBe(header)
    })
    const funding = calls.filter(([, ins]) => ins === 0x42).map(call => call[4]?.toString('hex'))
    expect(funding[0]).toBe('000000010600008098b684d8d90a197700')
    expect(funding).toContain('00000002') // Two Ironwood actions
    expect(funding.at(-1)).toBe('0000000004161c3600')
    expect(bytes.subarray(21, 57)).toEqual(expectedInput.subarray(0, 36))
    const expectedPacket = Buffer.concat([
      Buffer.from([1, token.length]),
      token,
      Buffer.from([fixture.vout[1].script.length / 2]),
    ])
    const inputPackets = calls.filter(
      ([, ins, p1, , data]) => ins === 0x44 && p1 === 0x80 && data?.equals(expectedPacket),
    )
    expect(inputPackets).toHaveLength(2)
    const expectedScript = Buffer.concat([
      Buffer.from(fixture.vout[1].script, 'hex'),
      Buffer.from('ffffffff', 'hex'),
    ])
    const scriptPackets = calls.filter(
      ([, ins, p1, , data]) => ins === 0x44 && p1 === 0x80 && data?.equals(expectedScript),
    )
    expect(scriptPackets).toHaveLength(2)
    expect(previous.consensusBranchId?.readUInt32LE(0)).toBe(0x77190ad9)
  })

  it.each([4, 36, 40])('rejects a device mismatch at token offset %i', async offset => {
    const previous = split(fixture.hex, true, true, additionals)
    const wrong = Buffer.from(token)
    wrong[offset] ^= 1
    await expect(createSpendingTransaction(create, previous, undefined, wrong)).rejects.toThrow(
      'does not match the selected UTXO',
    )
  })

  it('rejects truncated tokens', async () => {
    const previous = split(fixture.hex, true, true, additionals)
    await expect(
      createSpendingTransaction(create, previous, undefined, token.subarray(0, 48)),
    ).rejects.toThrow('does not match the selected UTXO')
  })

  it('signs from host-built inputs without streaming the parent when trusted inputs are off', async () => {
    const previous = split(fixture.hex, true, true, additionals)
    const { hex, calls } = await createSpendingTransaction(
      create,
      previous,
      undefined,
      undefined,
      false,
    )
    expect(calls.some(([, ins]) => ins === 0x42)).toBe(false)
    expect(Buffer.from(hex, 'hex').subarray(21, 57)).toEqual(expectedInput.subarray(0, 36))
    const expectedPacket = Buffer.concat([
      Buffer.from([2]),
      expectedInput,
      Buffer.from([fixture.vout[1].script.length / 2]),
    ])
    const inputPackets = calls.filter(
      ([, ins, p1, , data]) => ins === 0x44 && p1 === 0x80 && data?.equals(expectedPacket),
    )
    expect(inputPackets).toHaveLength(2)
  })

  it.each([true, false])(
    'rejects an input without an expected outpoint (trusted %s)',
    async trusted => {
      const { transport } = mockTransport()
      await expect(
        create(transport, {
          inputs: [[split(fixture.hex, true, true, additionals), 1, undefined, undefined]],
          associatedKeysets: ["44'/133'/0'/0/0"],
          outputScriptHex: '0101000000000000000151',
          additionals,
          expiryHeight: Buffer.alloc(4),
          useTrustedInputForSegwit: trusted,
          blockHeight: core.ZCASH_UPGRADE_ACTIVATION_HEIGHT,
        }),
      ).rejects.toThrow('missing its expected outpoint and amount')
    },
  )
})

it.each([
  [undefined, true],
  ['3.12.0', true],
  ['2.4.2', false],
])(
  'builds each input in the Ledger wallet adapter for app %s (trusted inputs %s)',
  async (appVersion, trusted) => {
    const wallet = { btcSupportsSecureTransfer: async () => false } as core.BTCWallet
    const call = vi.fn(async (_coin, method, ...args) => {
      if (method === 'splitTransaction') {
        return {
          success: true,
          payload: splitTransaction(...(args as Parameters<typeof splitTransaction>)),
        }
      }
      if (method === 'serializeTransactionOutputs') {
        return { success: true, payload: serializeTransactionOutputs(args[0]) }
      }
      if (method !== 'createPaymentTransaction') throw new Error('Unexpected Ledger method')
      const [request] = args
      expect(request.useTrustedInputForSegwit).toBe(trusted)
      expect(request.blockHeight).toBe(core.ZCASH_UPGRADE_ACTIVATION_HEIGHT)
      expect(request.inputs).toHaveLength(2)
      expect(request.inputs[0][0].expectedZcashInput).toEqual(expectedInput)
      expect(request.inputs[1][0].expectedZcashInput.readUInt32LE(32)).toBe(0)
      expect(request.inputs[1][0].expectedZcashInput.readBigUInt64LE(36)).toBe(
        BigInt(fixture.vout[0].value),
      )
      return { success: true, payload: 'signed' }
    })
    const inputs = [1, 0].map(vout => ({
      txid: fixture.txid,
      hex: fixture.hex,
      vout,
      amount: fixture.vout[vout].value,
      addressNList: core.bip32ToAddressNList("m/44'/133'/0'/0/0"),
      scriptType: core.BTCInputScriptType.SpendAddress,
    }))
    const signed = await btcSignTx(
      wallet,
      { call } as unknown as LedgerTransport,
      {
        coin: 'Zcash',
        inputs,
        outputs: [
          {
            address: 't1dnLP9idTyuJmxP7E6MsBf3SxgB6gPnXM7',
            amount: '100000',
            addressType: core.BTCOutputAddressType.Spend,
          },
        ],
      },
      appVersion,
    )
    expect(signed.serializedTx).toBe('signed')
  },
)
