import { AccountAddress } from '@aptos-labs/ts-sdk'
import { sha256 } from '@noble/hashes/sha2'
import { bech32, bech32m, createBase58check } from '@scure/base'
import {
  aptosChainId,
  bchChainId,
  btcChainId,
  dogeChainId,
  ethChainId,
  ltcChainId,
  solanaChainId,
  starknetChainId,
  tonChainId,
  tronChainId,
  zecChainId,
} from '@shapeshiftoss/caip'
import { PublicKey } from '@solana/web3.js'
import { Address } from '@ton/core'
import WAValidator from 'multicoin-address-validator'
import { validateAndParseAddress } from 'starknet'
import { TronWeb } from 'tronweb'
import { isAddress } from 'viem'
import { describe, expect, it } from 'vitest'

import { isValidAddress } from '.'

// Each test lists where we deliberately disagree with the validator chain-adapters used before

const base58check = createBase58check(sha256)

const bytes = (length: number, seed = 1) =>
  Uint8Array.from({ length }, (_, i) => (i * 31 + seed) & 0xff)

const accepts = (validate: () => unknown): boolean => {
  try {
    return validate() !== false
  } catch {
    return false
  }
}

const differences = (
  chainId: string,
  vectors: string[],
  sdkIsValid: (address: string) => boolean,
): string[] => vectors.filter(address => isValidAddress(chainId, address) !== sdkIsValid(address))

describe('parity with viem isAddress', () => {
  it('agrees', () => {
    const vectors = [
      '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed',
      '0x5AAeb6053F3E94C9b9A09f33669435E7Ef1BeAed',
      '0x52908400098527886e0f7030069857d2e4169ee7',
      '0x52908400098527886E0F7030069857D2E4169EE7',
      '0x5AAEB6053F3E94C9B9A09F33669435E7EF1BEAED',
      '0x123',
      '0X52908400098527886e0f7030069857d2e4169ee7',
    ]
    expect(differences(ethChainId, vectors, address => isAddress(address))).toEqual([])
  })
})

describe('parity with @solana/web3.js PublicKey', () => {
  it('agrees', () => {
    const vectors = [
      '11111111111111111111111111111111',
      'So11111111111111111111111111111111111111112',
      'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
      '1111111111111111111111111111111',
      '111111111111111111111111111111111',
      '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
      'So1111111111111111111111111111111111111111O',
      '',
    ]
    expect(differences(solanaChainId, vectors, a => accepts(() => new PublicKey(a)))).toEqual([])
  })
})

describe('parity with TronWeb.isAddress on base58 addresses', () => {
  it('agrees', () => {
    const vectors = [
      'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
      'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6u',
      base58check.encode(Uint8Array.from([0x41, ...bytes(20)])),
      base58check.encode(Uint8Array.from([0x00, ...bytes(20)])),
      base58check.encode(Uint8Array.from([0x41, ...bytes(21)])),
    ]
    expect(
      differences(tronChainId, vectors, a => a.startsWith('T') && TronWeb.isAddress(a)),
    ).toEqual([])
  })
})

describe('parity with @ton/core Address.parse', () => {
  it('agrees except on testnet-only flags and workchains other than 0 and -1', () => {
    const testnet = 'kQBCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQt5o'
    const workchain5 = 'EQVCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQv8M'
    const rawWorkchain1 = `1:${'42'.repeat(32)}`
    const vectors = [
      'EQBCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQmXi',
      'UQBCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQjgn',
      'EQD__________________________________________0vo',
      `0:${'42'.repeat(32)}`,
      `-1:${'42'.repeat(32)}`,
      'EQBCQkJCQkACQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQmXi',
      `0:${'42'.repeat(31)}`,
      testnet,
      workchain5,
      rawWorkchain1,
    ]
    expect(differences(tonChainId, vectors, a => accepts(() => Address.parse(a)))).toEqual([
      testnet,
      workchain5,
      rawWorkchain1,
    ])
  })
})

describe('parity with starknet validateAndParseAddress', () => {
  it('agrees except on zero, decimal strings and hex without a prefix', () => {
    const exceptions = ['0x0', '12345', '4a1b2c3']
    const vectors = [
      '0x1',
      '0x04a1b2c3',
      `0x${'1'.repeat(63)}`,
      `0x${(2n ** 251n - 257n).toString(16)}`,
      `0x${(2n ** 251n - 256n).toString(16)}`,
      `0x${'f'.repeat(64)}`,
      ...exceptions,
    ]
    expect(
      differences(starknetChainId, vectors, a => accepts(() => validateAndParseAddress(a))),
    ).toEqual(exceptions)
  })
})

describe('parity with aptos AccountAddress.fromStringStrict, minus special addresses', () => {
  it('agrees', () => {
    const vectors = [
      `0x${'ab'.repeat(32)}`,
      `0x${'0'.repeat(62)}10`,
      `0x${'0'.repeat(63)}1`,
      '0x1',
      '0xa',
      '0x1234',
      'ab'.repeat(32),
    ]
    expect(
      differences(aptosChainId, vectors, a =>
        accepts(() => !AccountAddress.fromStringStrict(a).isSpecial()),
      ),
    ).toEqual([])
  })
})

// We reject anyone-can-spend segwit and bad CashAddr checksums, which multicoin accepts
describe('parity with multicoin-address-validator', () => {
  const segwit = (prefix: string, version: number, length: number) => {
    const codec = version === 0 ? bech32 : bech32m
    return codec.encode(prefix, [version, ...codec.toWords(bytes(length, version))])
  }

  const anyoneCanSpendSegwit = segwit('bc', 2, 40)
  // multicoin does not verify the CashAddr checksum
  const badChecksumCashAddr = 'bitcoincash:qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6q'

  const cases: [string, string, string[], string[]][] = [
    [
      btcChainId,
      'bitcoin',
      [
        '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
        '3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy',
        'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq',
        'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0',
        'BC1QW508D6QEJXTDG4Y5R3ZARVARY0C5XW7KV8F3T4',
        anyoneCanSpendSegwit,
        segwit('bc', 0, 21),
        'tb1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3q0sl5k7',
        'mipcBbFg9gMiCh81Kj8tqqdgoZub1ZJRfn',
        '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNb',
      ],
      [anyoneCanSpendSegwit],
    ],
    [
      ltcChainId,
      'litecoin',
      [
        'LaMT348PWRnrqeeWArpwQPbuanpXDZGEUz',
        'MQMcJhpWHYVeQArcZR3sBgyPZxxRtnH441',
        '3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy',
        'ltc1qg42tkwuuxefutzxezdkdel39gfstuap288mfea',
        segwit('ltc', 1, 32),
        '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
      ],
      [],
    ],
    [
      bchChainId,
      'bitcoincash',
      [
        '1BpEi6DfDAUFd7GtittLSdBeYJvcoaVggu',
        'bitcoincash:qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6a',
        'qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6a',
        'BITCOINCASH:QPM2QSZNHKS23Z7629MMS6S4CWEF74VCWVY22GDX6A',
        'bitcoincash:zr6m7j9njldwwzlg9v7v53unlr4jkmx6eycnjehshe',
        badChecksumCashAddr,
      ],
      [badChecksumCashAddr],
    ],
    [
      dogeChainId,
      'dogecoin',
      [
        'DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L',
        'A8c3xNz2mqsDLFwv5KL5fpH12QEwDaoTXo',
        '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
      ],
      [],
    ],
    [
      zecChainId,
      'zcash',
      [
        't1HycwCyBNC6kXG2Ug3rNdprwcMjUS4K6eZ',
        't3Vz22vK5z2LcKEdg16Yv4FFneEL1zg9ojd',
        '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
      ],
      [],
    ],
  ]

  it.each(cases)('%s (%s)', (chainId, label, vectors, expectedDifferences) => {
    expect(differences(chainId, vectors, a => WAValidator.validate(a, label))).toEqual(
      expectedDifferences,
    )
  })
})
