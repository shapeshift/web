import { solanaChainId } from '@shapeshiftoss/caip'
import type { TradeQuoteStep } from '@shapeshiftoss/swapper'
import { describe, expect, it } from 'vitest'

import { extractTransactionData } from './extractTransactionData'

const TRON_CHAIN_ID = 'tron:0x2b6653dc'

const tronStep = (transactionData: TradeQuoteStep['transactionData']) =>
  ({ sellAsset: { chainId: TRON_CHAIN_ID }, transactionData }) as unknown as TradeQuoteStep

const solanaStep = (transactionData: unknown) =>
  ({ sellAsset: { chainId: solanaChainId }, transactionData }) as unknown as TradeQuoteStep

describe('extractTransactionData', () => {
  describe('tron', () => {
    it('serializes a contract call', () => {
      const step = tronStep({
        type: 'tron',
        to: 'TCFNp179Lg46D16zKoumd4Poa2WFFdtqYj',
        data: '0xdeadbeef',
        value: '1000000',
      })

      expect(extractTransactionData(step)).toEqual({
        type: 'tron',
        to: 'TCFNp179Lg46D16zKoumd4Poa2WFFdtqYj',
        data: '0xdeadbeef',
        value: '1000000',
        memo: undefined,
      })
    })

    it('prefixes bare calldata hex', () => {
      const step = tronStep({
        type: 'tron',
        to: '41f0623e1012177482912fb057e44e1a9769b1f5c2',
        data: '49290c1c',
        value: '50000000',
      })

      expect(extractTransactionData(step)).toMatchObject({
        to: 'TXtEs6t2oUWQsNos7m68gbHdE9QCMoqLm5',
        data: '0x49290c1c',
      })
    })

    it('serializes a transfer with memo', () => {
      const step = tronStep({
        type: 'tron',
        to: 'TVault',
        value: '1000000',
        memo: '=:ETH.ETH:0xabc',
      })

      expect(extractTransactionData(step)).toEqual({
        type: 'tron',
        to: 'TVault',
        value: '1000000',
        data: undefined,
        memo: '=:ETH.ETH:0xabc',
      })
    })

    it('is undefined when the step carries no tron transactionData', () => {
      expect(extractTransactionData(tronStep(undefined))).toBeUndefined()
    })
  })

  describe('solana', () => {
    const publicKey = (address: string) => ({ toBase58: () => address })

    it('serializes instructions with base58 keys and base64 data', () => {
      const step = solanaStep({
        type: 'solana_instructions',
        instructions: [
          {
            programId: publicKey('DEPOSIT_PROGRAM'),
            keys: [
              { pubkey: publicKey('DEPOSITOR'), isSigner: true, isWritable: true },
              { pubkey: publicKey('VAULT'), isSigner: false, isWritable: true },
              { pubkey: publicKey('MINT'), isSigner: false, isWritable: false },
            ],
            data: Uint8Array.from([1, 2, 3, 255]),
          },
        ],
        addressLookupTableAddresses: ['LOOKUP_TABLE'],
      })

      expect(extractTransactionData(step)).toEqual({
        type: 'solana_instructions',
        instructions: [
          {
            programId: 'DEPOSIT_PROGRAM',
            keys: [
              { pubkey: 'DEPOSITOR', isSigner: true, isWritable: true },
              { pubkey: 'VAULT', isSigner: false, isWritable: true },
              { pubkey: 'MINT', isSigner: false, isWritable: false },
            ],
            data: 'AQID/w==',
          },
        ],
        addressLookupTableAddresses: ['LOOKUP_TABLE'],
      })
    })

    it('passes a serialized transaction through', () => {
      const step = solanaStep({ type: 'solana_serialized_tx', serializedTx: 'c2VyaWFsaXplZA==' })

      expect(extractTransactionData(step)).toEqual({
        type: 'solana_serialized_tx',
        serializedTx: 'c2VyaWFsaXplZA==',
      })
    })
  })
})
