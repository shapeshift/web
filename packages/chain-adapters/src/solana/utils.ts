import { bn, bnOrZero } from '@shapeshiftoss/utils'
import {
  decodeCloseAccountInstruction,
  TOKEN_2022_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  TokenInstruction,
} from '@solana/spl-token'
import type {
  ParsedInnerInstruction,
  ParsedInstruction,
  PartiallyDecodedInstruction,
  TransactionInstruction,
} from '@solana/web3.js'
import { SystemInstruction, SystemProgram } from '@solana/web3.js'

export const microLamportsToLamports = (microLamports: string): string => {
  return bnOrZero(microLamports).div(bn(10).pow(6)).toFixed()
}

const isTokenCloseAccount = (instruction: TransactionInstruction): boolean =>
  (instruction.programId.equals(TOKEN_PROGRAM_ID) ||
    instruction.programId.equals(TOKEN_2022_PROGRAM_ID)) &&
  instruction.data[0] === TokenInstruction.CloseAccount

// A created account is a funding (lamports moved in) plus an allocation (its data size)
type AccountInstruction =
  | { type: 'fund'; source: string; account: string; lamports: number }
  | { type: 'allocate'; account: string; space: number }
  | { type: 'close'; account: string; destination: string }

const decodeSystemInstruction = (instruction: TransactionInstruction): AccountInstruction[] => {
  const type = SystemInstruction.decodeInstructionType(instruction)

  switch (type) {
    case 'Create':
    case 'CreateWithSeed': {
      const { fromPubkey, newAccountPubkey, lamports, space } =
        type === 'Create'
          ? SystemInstruction.decodeCreateAccount(instruction)
          : SystemInstruction.decodeCreateWithSeed(instruction)

      const account = newAccountPubkey.toBase58()

      return [
        { type: 'fund', source: fromPubkey.toBase58(), account, lamports },
        { type: 'allocate', account, space },
      ]
    }
    case 'Transfer': {
      const { fromPubkey, toPubkey, lamports } = SystemInstruction.decodeTransfer(instruction)

      return [
        {
          type: 'fund',
          source: fromPubkey.toBase58(),
          account: toPubkey.toBase58(),
          lamports: Number(lamports),
        },
      ]
    }
    case 'Allocate':
    case 'AllocateWithSeed': {
      const { accountPubkey, space } =
        type === 'Allocate'
          ? SystemInstruction.decodeAllocate(instruction)
          : SystemInstruction.decodeAllocateWithSeed(instruction)

      return [{ type: 'allocate', account: accountPubkey.toBase58(), space }]
    }
    default:
      return []
  }
}

const decodeAccountInstruction = (instruction: TransactionInstruction): AccountInstruction[] => {
  try {
    if (instruction.programId.equals(SystemProgram.programId)) {
      return decodeSystemInstruction(instruction)
    }

    if (isTokenCloseAccount(instruction)) {
      const { account, destination } = decodeCloseAccountInstruction(
        instruction,
        instruction.programId,
      ).keys

      return [
        {
          type: 'close',
          account: account.pubkey.toBase58(),
          destination: destination.pubkey.toBase58(),
        },
      ]
    }
  } catch {
    return []
  }

  return []
}

const decodeParsedAccountInstruction = (
  instruction: ParsedInstruction | PartiallyDecodedInstruction,
): AccountInstruction[] => {
  if (!('parsed' in instruction)) return []

  const { type, info } = instruction.parsed

  if (instruction.program === 'system') {
    switch (type) {
      case 'createAccount':
      case 'createAccountWithSeed':
        return [
          { type: 'fund', source: info.source, account: info.newAccount, lamports: info.lamports },
          { type: 'allocate', account: info.newAccount, space: info.space },
        ]
      case 'transfer':
        return [
          { type: 'fund', source: info.source, account: info.destination, lamports: info.lamports },
        ]
      case 'allocate':
      case 'allocateWithSeed':
        return [{ type: 'allocate', account: info.account, space: info.space }]
      default:
        return []
    }
  }

  if (
    (instruction.program === 'spl-token' || instruction.program === 'spl-token-2022') &&
    type === 'closeAccount'
  ) {
    return [{ type: 'close', account: info.account, destination: info.destination }]
  }

  return []
}

export type GetPayerFundedAccountsArgs = {
  payer: string
  instructions: TransactionInstruction[]
  innerInstructions: ParsedInnerInstruction[] | null | undefined
}

// Accounts the transaction allocates with the payer funding them (createAccount, or transfer +
// allocate when the address already held lamports), excluding ones closed back to the payer
export const getPayerFundedAccounts = ({
  payer,
  instructions,
  innerInstructions,
}: GetPayerFundedAccountsArgs): { lamports: number; space: number }[] => {
  const accountInstructions = [
    ...instructions.flatMap(decodeAccountInstruction),
    ...(innerInstructions ?? []).flatMap(({ instructions }) =>
      instructions.flatMap(decodeParsedAccountInstruction),
    ),
  ]

  const lamportsFromPayer = new Map<string, number>()
  const allocatedSpace = new Map<string, number>()
  const accountsClosedToPayer = new Set<string>()

  for (const accountInstruction of accountInstructions) {
    if (accountInstruction.type === 'fund' && accountInstruction.source === payer) {
      const { account, lamports } = accountInstruction
      lamportsFromPayer.set(account, (lamportsFromPayer.get(account) ?? 0) + lamports)
    }

    if (accountInstruction.type === 'allocate') {
      allocatedSpace.set(accountInstruction.account, accountInstruction.space)
    }

    if (accountInstruction.type === 'close' && accountInstruction.destination === payer) {
      accountsClosedToPayer.add(accountInstruction.account)
    }
  }

  return [...allocatedSpace].flatMap(([account, space]) => {
    const lamports = lamportsFromPayer.get(account)
    if (!lamports || accountsClosedToPayer.has(account)) return []
    return [{ lamports, space }]
  })
}
