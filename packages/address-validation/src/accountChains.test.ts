import { sha256 } from '@noble/hashes/sha2'
import { bech32, bech32m, createBase58check } from '@scure/base'
import {
  aptosChainId,
  baseChainId,
  cosmosChainId,
  ethChainId,
  mayachainChainId,
  nearChainId,
  solanaChainId,
  starknetChainId,
  suiChainId,
  thorchainChainId,
  tonChainId,
  tronChainId,
} from '@shapeshiftoss/caip'
import { describe, expect, it } from 'vitest'

import { isValidAddress, normalizeAddress, normalizeEvmAddress } from '.'

const base58check = createBase58check(sha256)

const bytes = (length: number, seed = 1) =>
  Uint8Array.from({ length }, (_, i) => (i * 31 + seed) & 0xff)

// Lists the mismatches, so a failure names the offending address
const expectAll = (chainId: string, addresses: string[], expected: boolean) => {
  expect(addresses.filter(address => isValidAddress(chainId, address) !== expected)).toEqual([])
}

describe('evm', () => {
  // EIP-55 spec vectors
  const CHECKSUMMED = [
    '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed',
    '0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359',
    '0xdbF03B407c01E7cD3CBea99509d93f8DDDC8C6FB',
    '0xD1220A0cf47c7B9Be7A2E6BA89F429762e7b9aDb',
  ]

  it('accepts checksummed and lowercase addresses on any evm chain', () => {
    // An EIP-55 vector whose checksum happens to be all uppercase
    const ALL_CAPS_CHECKSUM = '0x52908400098527886E0F7030069857D2E4169EE7'
    expectAll(
      ethChainId,
      [...CHECKSUMMED, ALL_CAPS_CHECKSUM, ALL_CAPS_CHECKSUM.toLowerCase()],
      true,
    )
    expectAll(baseChainId, CHECKSUMMED, true)
    expectAll('eip155:123456789', CHECKSUMMED, true)
  })

  it('rejects a bad checksum, including an all-uppercase address that is not its checksum', () => {
    expectAll(
      ethChainId,
      [
        ...CHECKSUMMED.map(address => address.replace(/[a-f]/, char => char.toUpperCase())),
        ...CHECKSUMMED.map(address => `0x${address.slice(2).toUpperCase()}`),
      ],
      false,
    )
  })

  it('rejects the wrong shape', () => {
    expectAll(
      ethChainId,
      [
        '',
        '0x123',
        '5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed',
        '0X5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed',
        '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed0',
        '0xZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZ',
        ` ${CHECKSUMMED[0]}`,
      ],
      false,
    )
  })

  it('rejects a chain id without a separator, even when it starts like eip155', () => {
    expectAll('eip1555', CHECKSUMMED, false)
    expectAll('eip155', CHECKSUMMED, false)
  })

  it('normalizes to the checksummed form', () => {
    for (const address of CHECKSUMMED) {
      expect(normalizeAddress(ethChainId, address.toLowerCase())).toBe(address)
      expect(normalizeAddress(ethChainId, address)).toBe(address)
    }
  })

  it('normalizes without a chain id, as normalizeAddress does on any evm chain', () => {
    for (const address of CHECKSUMMED) {
      expect(normalizeEvmAddress(address.toLowerCase())).toBe(address)
      expect(normalizeEvmAddress(address)).toBe(normalizeAddress(baseChainId, address))
    }
  })

  it('throws when normalizing an invalid address', () => {
    const badChecksum = CHECKSUMMED[0].replace(/[a-f]/, char => char.toUpperCase())
    for (const address of ['', '0x123', badChecksum]) {
      expect(() => normalizeEvmAddress(address)).toThrow()
    }
  })
})

describe('cosmos sdk', () => {
  const account = (prefix: string, length = 20) =>
    bech32.encode(prefix, bech32.toWords(bytes(length)))

  it('accepts key accounts, and 32-byte accounts on chains with contracts or interchain accounts', () => {
    expectAll(cosmosChainId, [account('cosmos'), account('cosmos', 32)], true)
    expectAll(thorchainChainId, [account('thor'), account('thor', 32)], true)
    expectAll(mayachainChainId, [account('maya')], true)
    expectAll(thorchainChainId, [account('thor').toUpperCase()], true)
  })

  it('rejects another chain’s prefix, validator addresses and other payload lengths', () => {
    expectAll(
      cosmosChainId,
      [account('thor'), account('cosmosvaloper'), account('cosmos', 21)],
      false,
    )
    expectAll(
      thorchainChainId,
      [account('cosmos'), account('thor', 33), account('thor', 19)],
      false,
    )
    expectAll(mayachainChainId, [account('thor'), account('maya', 32)], false)
  })

  it('rejects bech32m and bad checksums', () => {
    const address = account('cosmos')
    expectAll(
      cosmosChainId,
      [
        bech32m.encode('cosmos', bech32m.toWords(bytes(20))),
        address.slice(0, -1) + (address.endsWith('q') ? 'p' : 'q'),
      ],
      false,
    )
  })

  it('rejects unsupported cosmos chains', () => {
    expect(isValidAddress('cosmos:osmosis-1', account('osmo'))).toBe(false)
  })

  it('normalizes to lowercase', () => {
    const address = account('thor')
    expect(normalizeAddress(thorchainChainId, address.toUpperCase())).toBe(address)
  })
})

describe('solana', () => {
  it('accepts any 32-byte key, including off-curve addresses', () => {
    expectAll(
      solanaChainId,
      [
        '11111111111111111111111111111111',
        'So11111111111111111111111111111111111111112',
        'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
        'DYw8jCTfwHNRJhhmFcbXvVDTqWMEVFBX6ZKUmG5CNSKK',
      ],
      true,
    )
  })

  it('rejects other lengths and characters outside base58', () => {
    expectAll(
      solanaChainId,
      [
        '',
        'abc',
        '1111111111111111111111111111111',
        '111111111111111111111111111111111',
        '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
        '0x52908400098527886e0f7030069857d2e4169ee7',
        'So1111111111111111111111111111111111111111O',
      ],
      false,
    )
  })
})

describe('tron', () => {
  it('accepts base58 addresses', () => {
    expectAll(
      tronChainId,
      [
        'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
        base58check.encode(Uint8Array.from([0x41, ...bytes(20)])),
      ],
      true,
    )
  })

  it('rejects bad checksums, other versions, the hex form and other chains', () => {
    expectAll(
      tronChainId,
      [
        'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6u',
        base58check.encode(Uint8Array.from([0x00, ...bytes(20)])),
        base58check.encode(Uint8Array.from([0x41, ...bytes(21)])),
        '41a614f803b6fd780986a42c78ec9c7f77e6ded13c',
        '0xa614f803b6fd780986a42c78ec9c7f77e6ded13c',
      ],
      false,
    )
  })
})

describe('ton', () => {
  it('accepts bounceable, non-bounceable and raw mainnet addresses', () => {
    expectAll(
      tonChainId,
      [
        'EQBCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQmXi',
        'UQBCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQjgn',
        'EQD//////////////////////////////////////////0vo',
        'EQD__________________________________________0vo',
        `0:${'42'.repeat(32)}`,
        `-1:${'42'.repeat(32)}`,
      ],
      true,
    )
  })

  it('rejects testnet, unknown workchains, bad checksums and the wrong shape', () => {
    expectAll(
      tonChainId,
      [
        'kQBCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQt5o',
        'EQVCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQv8M',
        'EQBCQkJCQkACQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQmXi',
        `1:${'42'.repeat(32)}`,
        `0:${'42'.repeat(31)}`,
        '',
        'EQBCQkJC',
        '0x1234',
      ],
      false,
    )
  })
})

describe('sui', () => {
  it('accepts the long form', () => {
    expectAll(suiChainId, [`0x${'a'.repeat(64)}`, `0x${'A'.repeat(64)}`], true)
  })

  it('rejects short forms and missing prefixes', () => {
    expectAll(
      suiChainId,
      ['0x2', `0x${'a'.repeat(40)}`, 'a'.repeat(64), `0x${'a'.repeat(65)}`],
      false,
    )
  })

  it('normalizes to lowercase', () => {
    expect(normalizeAddress(suiChainId, `0x${'A'.repeat(64)}`)).toBe(`0x${'a'.repeat(64)}`)
  })
})

describe('aptos', () => {
  it('accepts the long form, including the framework addresses', () => {
    expectAll(aptosChainId, [`0x${'ab'.repeat(32)}`, `0x${'0'.repeat(63)}1`], true)
  })

  it('rejects short forms and a missing prefix', () => {
    expectAll(aptosChainId, ['0x1', '0xa', '0x1234', 'ab'.repeat(32)], false)
  })

  it('normalizes to lowercase', () => {
    expect(normalizeAddress(aptosChainId, `0x${'AB'.repeat(32)}`)).toBe(`0x${'ab'.repeat(32)}`)
  })
})

describe('near', () => {
  it('accepts named, implicit and lowercase eth-implicit accounts', () => {
    expectAll(
      nearChainId,
      [
        'shapeshift.near',
        'a-b_c.sub.near',
        'aa',
        'f'.repeat(64),
        '0xd8da6bf26964af9d7eed9e03e53415d37aa96045',
      ],
      true,
    )
  })

  it('rejects uppercase, bad separators and lengths outside 2-64', () => {
    expectAll(
      nearChainId,
      [
        '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
        'Shapeshift.near',
        'a',
        'a'.repeat(65),
        '.near',
        'a..near',
        'shapeshift.',
        '-shapeshift.near',
        'shape shift.near',
      ],
      false,
    )
  })
})

describe('starknet', () => {
  const BOUND = 2n ** 251n - 256n

  it('accepts values below the contract address bound, with or without leading zeros', () => {
    expectAll(
      starknetChainId,
      ['0x1', '0x04a1b2c3', `0x${'1'.repeat(63)}`, `0x${(BOUND - 1n).toString(16)}`],
      true,
    )
  })

  it('rejects zero, the bound and above, decimals and missing prefixes', () => {
    expectAll(
      starknetChainId,
      [
        '0x0',
        `0x${'0'.repeat(64)}`,
        `0x${BOUND.toString(16)}`,
        `0x${'f'.repeat(64)}`,
        `0x${'1'.repeat(65)}`,
        '12345',
        '4a1b2c3',
        '0x',
      ],
      false,
    )
  })

  it('normalizes to 64 lowercase hex digits', () => {
    expect(normalizeAddress(starknetChainId, '0x04A1B2C3')).toBe(`0x${'4a1b2c3'.padStart(64, '0')}`)
  })
})

describe('unsupported input', () => {
  it('rejects unknown namespaces and non-string input', () => {
    expect(isValidAddress('polkadot:91b171bb158e2d3848fa23a9f1c25182', '1')).toBe(false)
    expect(isValidAddress(ethChainId, undefined as unknown as string)).toBe(false)
    expect(isValidAddress(undefined as unknown as string, '0x0')).toBe(false)
  })

  it('rejects testnet chain ids on single-network chains', () => {
    const cases: [string, string, string][] = [
      [
        solanaChainId,
        'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1',
        '11111111111111111111111111111111',
      ],
      [tronChainId, 'tron:0xcd8690dc', 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'],
      [tonChainId, 'ton:testnet', 'EQBCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQmXi'],
      [suiChainId, 'sui:4c78adac', `0x${'a'.repeat(64)}`],
      [nearChainId, 'near:testnet', 'shapeshift.near'],
      [starknetChainId, 'starknet:SN_SEPOLIA', '0x04a1b2c3'],
      [aptosChainId, 'aptos:2', `0x${'a'.repeat(64)}`],
    ]
    for (const [mainnet, testnet, address] of cases) {
      expect(isValidAddress(mainnet, address)).toBe(true)
      expect(isValidAddress(testnet, address)).toBe(false)
    }
  })

  it('leaves case-sensitive formats alone when normalizing', () => {
    const address = 'EQBCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQmXi'
    expect(normalizeAddress(tonChainId, address)).toBe(address)
    expect(normalizeAddress(nearChainId, 'shapeshift.near')).toBe('shapeshift.near')
  })
})
