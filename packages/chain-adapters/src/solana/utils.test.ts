import { createCloseAccountInstruction } from '@solana/spl-token'
import type { ParsedInstruction, TransactionInstruction } from '@solana/web3.js'
import { Keypair, PublicKey, SystemProgram } from '@solana/web3.js'
import { describe, expect, it } from 'vitest'

import { getPayerFundedAccounts } from './utils'

const payer = Keypair.generate().publicKey
const other = Keypair.generate().publicKey
const tokenAccount = Keypair.generate().publicKey
const wsolAccount = Keypair.generate().publicKey

const parsedSystem = (type: string, info: Record<string, unknown>): ParsedInstruction => ({
  program: 'system',
  programId: SystemProgram.programId,
  parsed: { type, info },
})

const innerCreateAccount = (source: PublicKey, newAccount: PublicKey, lamports: number) =>
  parsedSystem('createAccount', {
    source: source.toBase58(),
    newAccount: newAccount.toBase58(),
    lamports,
    space: 165,
  })

const getFundedAccounts = ({
  instructions = [],
  innerInstructions = [],
}: {
  instructions?: TransactionInstruction[]
  innerInstructions?: ParsedInstruction[]
}) =>
  getPayerFundedAccounts({
    payer: payer.toBase58(),
    instructions,
    innerInstructions: [{ index: 0, instructions: innerInstructions }],
  })

describe('getPayerFundedAccounts', () => {
  it('returns accounts a program creates with the payer funding them', () => {
    expect(
      getFundedAccounts({ innerInstructions: [innerCreateAccount(payer, tokenAccount, 754475)] }),
    ).toEqual([{ lamports: 754475, space: 165 }])
  })

  it('ignores accounts funded by someone other than the payer', () => {
    expect(
      getFundedAccounts({ innerInstructions: [innerCreateAccount(other, tokenAccount, 754475)] }),
    ).toEqual([])
  })

  it('excludes temporary accounts closed back to the payer in the same transaction', () => {
    expect(
      getFundedAccounts({
        instructions: [createCloseAccountInstruction(wsolAccount, payer, payer)],
        innerInstructions: [
          innerCreateAccount(payer, wsolAccount, 754475),
          innerCreateAccount(payer, tokenAccount, 754475),
        ],
      }),
    ).toEqual([{ lamports: 754475, space: 165 }])
  })

  it('returns top level system account creation by the payer', () => {
    expect(
      getFundedAccounts({
        instructions: [
          SystemProgram.createAccount({
            fromPubkey: payer,
            newAccountPubkey: tokenAccount,
            lamports: 1000,
            space: 0,
            programId: SystemProgram.programId,
          }),
        ],
      }),
    ).toEqual([{ lamports: 1000, space: 0 }])
  })

  it('returns accounts funded by transfer and allocate when the address already held lamports', () => {
    expect(
      getFundedAccounts({
        innerInstructions: [
          parsedSystem('transfer', {
            source: payer.toBase58(),
            destination: tokenAccount.toBase58(),
            lamports: 754000,
          }),
          parsedSystem('allocate', { account: tokenAccount.toBase58(), space: 165 }),
        ],
      }),
    ).toEqual([{ lamports: 754000, space: 165 }])
  })

  it('returns top level seed derived accounts funded by transfer and allocate', async () => {
    const seededAccount = await PublicKey.createWithSeed(payer, 'deposit', SystemProgram.programId)

    expect(
      getFundedAccounts({
        instructions: [
          SystemProgram.transfer({ fromPubkey: payer, toPubkey: seededAccount, lamports: 754000 }),
          SystemProgram.allocate({
            accountPubkey: seededAccount,
            basePubkey: payer,
            seed: 'deposit',
            space: 165,
            programId: SystemProgram.programId,
          }),
        ],
      }),
    ).toEqual([{ lamports: 754000, space: 165 }])
  })

  it('ignores transfers into accounts the transaction does not create', () => {
    expect(
      getFundedAccounts({
        instructions: [
          SystemProgram.transfer({ fromPubkey: payer, toPubkey: other, lamports: 5000 }),
        ],
      }),
    ).toEqual([])
  })
})
