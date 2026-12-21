import { sha256 } from '@noble/hashes/sha2'
import { bech32, bech32m, createBase58check } from '@scure/base'
import { bchChainId, btcChainId, dogeChainId, ltcChainId, zecChainId } from '@shapeshiftoss/caip'
import { describe, expect, it } from 'vitest'

import { isValidAddress, isValidXpub, normalizeAddress } from '.'

const base58check = createBase58check(sha256)

const bytes = (length: number, seed = 1) =>
  Uint8Array.from({ length }, (_, i) => (i * 31 + seed) & 0xff)

const legacy = (version: number[], hashLength = 20) =>
  base58check.encode(Uint8Array.from([...version, ...bytes(hashLength)]))

const segwitWithCodec = (
  prefix: string,
  codec: typeof bech32,
  version: number,
  programLength: number,
) => codec.encode(prefix, [version, ...codec.toWords(bytes(programLength, version))])

const segwit = (prefix: string, version: number, programLength: number) =>
  segwitWithCodec(prefix, version === 0 ? bech32 : bech32m, version, programLength)

// Flip one character to break the checksum while keeping the charset valid
const corrupt = (address: string) => {
  const i = address.length - 2
  return address.slice(0, i) + (address[i] === 'q' ? 'p' : 'q') + address.slice(i + 1)
}

// BIP-32 test vector 1, m/0H, re-encoded with other extended key versions
const XPUB =
  'xpub68Gmy5EdvgibQVfPdqkBBCHxA5htiqg55crXYuXoQRKfDBFA1WEjWgP6LHhwBZeNK1VTsfTFUHCdrfp1bgwQ9xv5ski8PX9rL2dZXvgGDnw'
const withXpubVersion = (version: number[], xpub = XPUB) =>
  base58check.encode(Uint8Array.from([...version, ...base58check.decode(xpub).slice(4)]))

// BIP-32 test vector 1, m
const MASTER_XPUB =
  'xpub661MyMwAqRbcFtXgS5sYJABqqG9YLmC4Q1Rdap9gSE8NqtwybGhePY2gZ29ESFjqJoCu1Rupje8YtGqsefD265TMg7usUDFdp6W1EGMcet8'

// Edits the body after the version (depth, fingerprint, child number, chain code, key) and re-encodes
const withBody = (xpub: string, edit: (body: Uint8Array) => void) => {
  const payload = base58check.decode(xpub)
  edit(payload.subarray(4))
  return base58check.encode(payload)
}

const INHERITED_NAMES = ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf']

// Lists the mismatches, so a failure names the offending address
const expectAll = (chainId: string, addresses: string[], expected: boolean) => {
  expect(addresses.filter(address => isValidAddress(chainId, address) !== expected)).toEqual([])
}

describe('bitcoin', () => {
  it('accepts legacy, segwit and taproot addresses', () => {
    expectAll(
      btcChainId,
      [
        '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
        '3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy',
        'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq',
        'BC1QW508D6QEJXTDG4Y5R3ZARVARY0C5XW7KV8F3T4',
        'bc1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3qccfmv3',
        'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0',
        segwit('bc', 0, 20),
        segwit('bc', 0, 32),
        segwit('bc', 1, 32),
      ],
      true,
    )
  })

  it('rejects valid witness programs that are anyone-can-spend (BIP-350 vectors)', () => {
    expectAll(
      btcChainId,
      [
        'bc1pw508d6qejxtdg4y5r3zarvary0c5xw7kw508d6qejxtdg4y5r3zarvary0c5xw7kt5nd6y',
        'BC1SW50QGDZ25J',
        'bc1zw508d6qejxtdg4y5r3zarvaryvaxxpcs',
        segwit('bc', 1, 20),
        segwit('bc', 2, 32),
        segwit('bc', 16, 2),
      ],
      false,
    )
  })

  it('rejects invalid segwit encodings (BIP-173 and BIP-350 vectors)', () => {
    expectAll(
      btcChainId,
      [
        'tc1qw508d6qejxtdg4y5r3zarvary0c5xw7kg3g4ty',
        'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t5',
        'BC13W508D6QEJXTDG4Y5R3ZARVARY0C5XW7KN40WF2',
        'bc1rw5uspcuh',
        'bc10w508d6qejxtdg4y5r3zarvary0c5xw7kw508d6qejxtdg4y5r3zarvary0c5xw7kw5rljs90',
        'BC1QR508D6QEJXTDG4Y5R3ZARVARYV98GJ9P',
        'bc1zw508d6qejxtdg4y5r3zarvaryvqyzf3du',
        'bc1gmk9yu',
        'tc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vq5zuyut',
        'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqh2y7hd',
        'BC1S0XLXVLHEMJA6C4DQV22UAPCTQUPFHLXM9H8Z3K2E72Q4K9HCZ7VQ54WELL',
        'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kemeawh',
        'bc1p38j9r5y49hruaue7wxjce0updqjuyyx0kh56v8s25huc6995vvpql3jow4',
        'BC130XLXVLHEMJA6C4DQV22UAPCTQUPFHLXM9H8Z3K2E72Q4K9HCZ7VQ7ZWS8R',
        'bc1pw5dgrnzv',
        'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7v8n0nx0muaewav253zgeav',
        'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7v07qwwzcrf',
        'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5Mdq',
      ],
      false,
    )
  })

  it('rejects bad witness program lengths and checksum variants', () => {
    expectAll(
      btcChainId,
      [
        segwit('bc', 0, 21),
        segwit('bc', 0, 33),
        segwit('bc', 1, 1),
        segwit('bc', 1, 41),
        segwitWithCodec('bc', bech32m, 0, 20),
        segwitWithCodec('bc', bech32, 1, 32),
        bech32m.encode('bc', [17, ...bech32m.toWords(bytes(32))]),
        corrupt('bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq'),
      ],
      false,
    )
  })

  it('rejects bad base58 checksums, versions and payload lengths', () => {
    expectAll(
      btcChainId,
      [
        '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNb',
        'DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L',
        legacy([0x30]),
        legacy([0x1e]),
        legacy([0x00], 19),
        legacy([0x00], 21),
        legacy([0x05], 32),
      ],
      false,
    )
  })

  it('rejects testnet and regtest addresses', () => {
    expectAll(
      btcChainId,
      [
        'mipcBbFg9gMiCh81Kj8tqqdgoZub1ZJRfn',
        '2MzQwSSnBHWHqSAqtTVQ6v47XtaisrJa1Vc',
        'tb1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3q0sl5k7',
        segwit('bcrt', 0, 20),
      ],
      false,
    )
  })

  it('rejects other chains, empty and inherited property names', () => {
    expectAll(btcChainId, ['', ' ', segwit('ltc', 0, 20), ...INHERITED_NAMES], false)
  })

  it('rejects chain ids with an unknown or inherited reference, or no separator', () => {
    const chainIds = [...INHERITED_NAMES.map(name => `bip122:${name}`), 'bip122', 'bip1222']
    for (const chainId of chainIds) {
      expect(isValidAddress(chainId, '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa')).toBe(false)
      expect(isValidXpub(chainId, XPUB)).toBe(false)
    }
  })

  it('rejects input too long to decode', () => {
    expectAll(btcChainId, ['1'.repeat(113), `bc1${'q'.repeat(100000)}`], false)
  })
})

describe('litecoin', () => {
  it('accepts legacy, P2SH, segwit and taproot addresses', () => {
    expectAll(
      ltcChainId,
      [
        'LaMT348PWRnrqeeWArpwQPbuanpXDZGEUz',
        'MQMcJhpWHYVeQArcZR3sBgyPZxxRtnH441',
        'ltc1qg42tkwuuxefutzxezdkdel39gfstuap288mfea',
        segwit('ltc', 0, 32),
        segwit('ltc', 1, 32),
      ],
      true,
    )
  })

  it('rejects other chains, bad checksums and testnet', () => {
    expectAll(
      ltcChainId,
      [
        '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
        // pre-2018 P2SH shared with bitcoin, which our litecoin wallets cannot pay
        '3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy',
        segwit('bc', 0, 20),
        corrupt(segwit('ltc', 0, 20)),
        segwit('ltc', 0, 21),
        segwitWithCodec('ltc', bech32m, 0, 20),
        segwit('tltc', 0, 20),
        legacy([0x6f]),
      ],
      false,
    )
  })
})

describe('bitcoin cash', () => {
  it('accepts legacy and lowercase CashAddr, prefixed or not', () => {
    expectAll(
      bchChainId,
      [
        '1BpEi6DfDAUFd7GtittLSdBeYJvcoaVggu',
        '3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy',
        'bitcoincash:qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6a',
        'bitcoincash:ppm2qsznhks23z7629mms6s4cwef74vcwvn0h829pq',
        'qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6a',
        // CashAddr spec vector
        'bitcoincash:qr6m7j9njldwwzlg9v7v53unlr4jkmx6eylep8ekg2',
      ],
      true,
    )
  })

  it('rejects bad checksums, upper and mixed case, other prefixes and testnet', () => {
    expectAll(
      bchChainId,
      [
        'bitcoincash:qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6q',
        'bitcoincash:Qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6a',
        'BITCOINCASH:QPM2QSZNHKS23Z7629MMS6S4CWEF74VCWVY22GDX6A',
        'QPM2QSZNHKS23Z7629MMS6S4CWEF74VCWVY22GDX6A',
        'foo:qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6a',
        'bchtest:qpm2qsznhks23z7629mms6s4cwef74vcwvqcw003ap',
        'bitcoincash:constructor',
        `bitcoincash:${'q'.repeat(200)}`,
        'LaMT348PWRnrqeeWArpwQPbuanpXDZGEUz',
      ],
      false,
    )
  })

  it('rejects token-aware and non-20-byte CashAddr types our wallets cannot pay', () => {
    expectAll(
      bchChainId,
      [
        // CashAddr spec vectors: token-aware P2PKH, 24-byte and 32-byte hashes
        'bitcoincash:zr6m7j9njldwwzlg9v7v53unlr4jkmx6eycnjehshe',
        'bitcoincash:q9adhakpwzztepkpwp5z0dq62m6u5v5xtyj7j3h2ws4mr9g0',
        'bitcoincash:qvch8mmxy0rtfrlarg7ucrxxfzds5pamg73h7370aa87d80gyhqxq5nlegake',
      ],
      false,
    )
  })
})

describe('dogecoin', () => {
  it('accepts P2PKH and P2SH addresses', () => {
    expectAll(
      dogeChainId,
      ['DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L', 'A8c3xNz2mqsDLFwv5KL5fpH12QEwDaoTXo'],
      true,
    )
  })

  it('rejects other chains, bad checksums and payload lengths', () => {
    expectAll(
      dogeChainId,
      [
        'DH5yaieqoZN36fDVciNyRueRGvGLR3mr7M',
        '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
        segwit('bc', 0, 20),
        legacy([0x1e], 19),
        legacy([0x71]),
      ],
      false,
    )
  })
})

describe('zcash', () => {
  const TEX = 'tex1q7q55q00lfyuqvea56ufzer4ud84frkeskgggx'

  it('accepts transparent addresses', () => {
    expectAll(
      zecChainId,
      ['t1HycwCyBNC6kXG2Ug3rNdprwcMjUS4K6eZ', 't3Vz22vK5z2LcKEdg16Yv4FFneEL1zg9ojd'],
      true,
    )
  })

  it('accepts ZIP 320 TEX addresses', () => {
    expectAll(zecChainId, [TEX, TEX.toUpperCase()], true)
  })

  it('normalizes TEX addresses to the t1 address of the same hash', () => {
    for (const address of [TEX, TEX.toUpperCase()]) {
      expect(normalizeAddress(zecChainId, address)).toBe('t1JZHcqnibJxTv35jNahwsq86VPwZ4fE567')
    }
  })

  it('rejects TEX addresses with the wrong prefix, length, checksum or padding', () => {
    const { words } = bech32m.decode(TEX)
    expectAll(
      zecChainId,
      [
        TEX.replace('tex', 'Tex'),
        corrupt(TEX),
        bech32.encode('tex', words),
        bech32m.encode('textest', words),
        bech32m.encode('tex', [...words, 1]),
        bech32m.encode('tex', bech32m.toWords(bytes(19))),
        bech32m.encode('tex', bech32m.toWords(bytes(21))),
      ],
      false,
    )
  })

  it('rejects shielded and unified addresses our wallets cannot pay', () => {
    expectAll(
      zecChainId,
      [
        bech32.encode('zs', bech32.toWords(bytes(43)), 1023),
        bech32m.encode('u', bech32m.toWords(bytes(107)), 1023),
      ],
      false,
    )
  })

  it('rejects other chains, bad checksums, testnet and payload lengths', () => {
    expectAll(
      zecChainId,
      [
        't1HycwCyBNC6kXG2Ug3rNdprwcMjUS4K6eY',
        '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
        legacy([0x1d, 0x25]),
        legacy([0x1c, 0xb8], 19),
      ],
      false,
    )
  })
})

describe('isValidXpub', () => {
  // SLIP-132 test vectors: "abandon ×11 about", m/49'/0'/0' and m/84'/0'/0'
  const BTC_YPUB =
    'ypub6Ww3ibxVfGzLrAH1PNcjyAWenMTbbAosGNB6VvmSEgytSER9azLDWCxoJwW7Ke7icmizBMXrzBx9979FfaHxHcrArf3zbeJJJUZPf663zsP'
  const BTC_ZPUB =
    'zpub6rFR7y4Q2AijBEqTUquhVz398htDFrtymD9xYYfG1m4wAcvPhXNfE3EfH1r1ADqtfSdVCToUG868RvUUkgDKf31mGDtKsAYz2oz2AGutZYs'
  // Trezor test seed "all ×12", account 0, from blockbook's tests/openapi/fixtures
  const LTC_LTUB =
    'Ltub2Y8PyEMWQVgiX4L4gVzU8PakBTQ2WBxFdS6tJARQeasUUfXmBut2jGShnQyD3jgyBf7mmvs5jPNgmgXad5J6M8a8FiZK78dbT21fYtTAC9a'
  const LTC_MTUB =
    'Mtub2syZtptY6mWCxNgC59ji2ELzxifydR33xbfT5w1AcQKfEd1BrsnzraY9asxRJcQbUYuFPHGfa8opGaXQQiGEPXKDcDEjUPFXTzS1gQMYtnX'
  const LTC_ZPUB =
    'zpub6qhzAgn63nQAJZiY829GUUb1eXFDqpLbeShTdAbTEKyZa8n2VbkLwbRhq9xqPyj5Yet5TBdbCZDgiw53NQ2qwib4mygybFq66i7ZcXUcwgU'
  const DOGE_DGUB =
    'dgub8sbe5Mi8LA4dXB9zPfLZW8armvaRkaqT37y6xfT1QA12ErATDf8iGEG8y7kamAnjLuEk9AMpTMMp6EK9Vjp2HHx91xdDEmWYpmD49fpoUYF'

  // Lists the mismatches, so a failure names the offending key
  const expectXpubs = (chainId: string, xpubs: string[], expected: boolean) => {
    expect(xpubs.filter(xpub => isValidXpub(chainId, xpub) !== expected)).toEqual([])
  }

  it('accepts each chain’s mainnet extended public keys', () => {
    expectXpubs(btcChainId, [XPUB, BTC_YPUB, BTC_ZPUB], true)
    expectXpubs(bchChainId, [XPUB], true)
    expectXpubs(ltcChainId, [XPUB, LTC_ZPUB, LTC_LTUB, LTC_MTUB], true)
    expectXpubs(dogeChainId, [XPUB, DOGE_DGUB], true)
    expectXpubs(zecChainId, [XPUB], true)
  })

  it('rejects versions that belong to another chain or another script type', () => {
    expectXpubs(btcChainId, [LTC_LTUB, LTC_MTUB, DOGE_DGUB], false)
    expectXpubs(bchChainId, [BTC_YPUB, BTC_ZPUB, LTC_LTUB, LTC_MTUB, DOGE_DGUB], false)
    expectXpubs(ltcChainId, [BTC_YPUB, DOGE_DGUB], false)
    expectXpubs(dogeChainId, [BTC_YPUB, BTC_ZPUB, LTC_LTUB, LTC_MTUB], false)
    expectXpubs(zecChainId, [BTC_YPUB, BTC_ZPUB, LTC_LTUB, LTC_MTUB, DOGE_DGUB], false)
  })

  it('rejects a litecoin ypub, which blockbook derives as legacy addresses since litecoin uses Mtub', () => {
    const ltcYpub = withXpubVersion([0x04, 0x9d, 0x7c, 0xb2], LTC_MTUB)
    expect(isValidXpub(ltcChainId, ltcYpub)).toBe(false)
    expect(isValidXpub(btcChainId, ltcYpub)).toBe(true)
  })

  it('rejects multisig Ypub and Zpub, which a single cosigner key cannot derive addresses from', () => {
    for (const version of [
      [0x02, 0x95, 0xb4, 0x3f],
      [0x02, 0xaa, 0x7e, 0xd3],
    ]) {
      expect(isValidXpub(btcChainId, withXpubVersion(version))).toBe(false)
      expect(isValidXpub(ltcChainId, withXpubVersion(version))).toBe(false)
    }
  })

  it('rejects private keys, testnet keys, corrupted and truncated keys', () => {
    const XPRV =
      'xprv9uHRZZhk6KAJC1avXpDAp4MDc3sQKNxDiPvvkX8Br5ngLNv1TxvUxt4cV1rGL5hj6KCesnDYUhd7oWgT11eZG7XnxHrnYeSvkzY7d2bhkJ7'
    expect(isValidXpub(btcChainId, XPRV)).toBe(false)
    expect(isValidXpub(btcChainId, withXpubVersion([0x04, 0x35, 0x87, 0xcf]))).toBe(false)
    expect(isValidXpub(btcChainId, `${XPUB.slice(0, -1)}x`)).toBe(false)
    expect(isValidXpub(btcChainId, legacy([0x04, 0x88, 0xb2, 0x1e], 70))).toBe(false)
  })

  it('rejects a key whose body is not a compressed public key', () => {
    const body = base58check.decode(XPUB).slice(4)
    body[41] = 0x04
    expect(
      isValidXpub(
        btcChainId,
        base58check.encode(Uint8Array.from([0x04, 0x88, 0xb2, 0x1e, ...body])),
      ),
    ).toBe(false)
  })

  it('accepts a master key (BIP-32 test vector 1, m)', () => {
    expect(isValidXpub(btcChainId, MASTER_XPUB)).toBe(true)
  })

  it('rejects master keys with a parent fingerprint or child number (BIP-32)', () => {
    const fromDerived = withBody(XPUB, body => (body[0] = 0))
    const masterWithIndex = withBody(MASTER_XPUB, body => (body[8] = 1))
    const masterWithParent = withBody(MASTER_XPUB, body => (body[1] = 1))
    for (const xpub of [fromDerived, masterWithIndex, masterWithParent]) {
      expect(isValidXpub(btcChainId, xpub)).toBe(false)
    }
  })

  it('rejects a key that is not on the secp256k1 curve (BIP-32)', () => {
    const notOnCurve = withBody(XPUB, body => body.set([0x02, ...new Array(31).fill(0), 0x07], 41))
    const xAboveField = withBody(XPUB, body => body.set([0x02, ...new Array(32).fill(0xff)], 41))
    expect(isValidXpub(btcChainId, notOnCurve)).toBe(false)
    expect(isValidXpub(btcChainId, xAboveField)).toBe(false)
  })

  it('rejects addresses, and every non-utxo chain', () => {
    expect(isValidXpub(btcChainId, '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa')).toBe(false)
    expect(isValidXpub('eip155:1', XPUB)).toBe(false)
  })

  it('rejects non-string input', () => {
    expect(isValidXpub(btcChainId, undefined as unknown as string)).toBe(false)
    expect(isValidXpub(undefined as unknown as string, XPUB)).toBe(false)
  })

  it('is not an address', () => {
    expect(isValidAddress(btcChainId, XPUB)).toBe(false)
  })
})

describe('normalizeAddress', () => {
  it('lowercases segwit addresses', () => {
    expect(normalizeAddress(btcChainId, 'BC1QW508D6QEJXTDG4Y5R3ZARVARY0C5XW7KV8F3T4')).toBe(
      'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
    )
  })

  it('prefixes CashAddr', () => {
    const canonical = 'bitcoincash:qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6a'
    expect(normalizeAddress(bchChainId, 'qpm2qsznhks23z7629mms6s4cwef74vcwvy22gdx6a')).toBe(
      canonical,
    )
    expect(normalizeAddress(bchChainId, canonical)).toBe(canonical)
  })

  it('leaves base58 addresses alone', () => {
    expect(normalizeAddress(bchChainId, '1BpEi6DfDAUFd7GtittLSdBeYJvcoaVggu')).toBe(
      '1BpEi6DfDAUFd7GtittLSdBeYJvcoaVggu',
    )
    expect(normalizeAddress(ltcChainId, 'LaMT348PWRnrqeeWArpwQPbuanpXDZGEUz')).toBe(
      'LaMT348PWRnrqeeWArpwQPbuanpXDZGEUz',
    )
  })

  it('throws on an invalid address', () => {
    expect(() => normalizeAddress(btcChainId, 'bc1qinvalid')).toThrow()
  })
})
