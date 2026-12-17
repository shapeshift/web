import { describe, expect, it } from 'vitest'

import { convertAcrossSolanaInstruction } from './helpers'

const DEPOSITOR = 'CbKGgVKLJFb8bBrf58DnAkdryX6ubewVytn7X957YwNr'
const PROGRAM_ID = '8kUXfjTu6EUR1YLo962Nr2V66DfS4mcNKRKgSxgmipPJ'
const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const DEPOSIT_ACCOUNT = '3q2RXLaK4pSSa3aC1jrUr9NQe5EjMgRsKuriiZmDGMiQ'
const DATA = '3BzP6wDqwfb1fETuapOVS67K24iqPXVEmjaBUURcQNP43cEP6VW8yQAtMQEAAAAA'

describe('convertAcrossSolanaInstruction', () => {
  it('maps account roles to signer and writable flags', () => {
    const instruction = convertAcrossSolanaInstruction({
      programId: PROGRAM_ID,
      accounts: [
        { address: DEPOSITOR, role: 'readonly_signer' },
        { address: DEPOSITOR, role: 'writable_signer' },
        { address: USDC_MINT, role: 'readonly' },
        { address: DEPOSIT_ACCOUNT, role: 'writable' },
      ],
      data: DATA,
    })

    expect(instruction.programId.toBase58()).toBe(PROGRAM_ID)
    expect(
      instruction.keys.map(({ pubkey, isSigner, isWritable }) => [
        pubkey.toBase58(),
        isSigner,
        isWritable,
      ]),
    ).toEqual([
      [DEPOSITOR, true, false],
      [DEPOSITOR, true, true],
      [USDC_MINT, false, false],
      [DEPOSIT_ACCOUNT, false, true],
    ])
  })

  it('decodes base64 instruction data', () => {
    const instruction = convertAcrossSolanaInstruction({
      programId: PROGRAM_ID,
      accounts: [],
      data: DATA,
    })

    expect(instruction.data.toString('base64')).toBe(DATA)
    expect(instruction.data).toHaveLength(48)
  })
})
