import {
  aptosChainId,
  bchChainId,
  btcChainId,
  cosmosChainId,
  dogeChainId,
  ethChainId,
  ltcChainId,
  mayachainChainId,
  nearChainId,
  solanaChainId,
  starknetChainId,
  suiChainId,
  thorchainChainId,
  tronChainId,
  zecChainId,
} from '@shapeshiftoss/caip'
import { describe, expect, it } from 'vitest'

import {
  COSMOS_CHAIN_IDS,
  EVM_CHAIN_IDS,
  OTHER_CHAIN_IDS,
  REDIRECT_ONLY_CHAIN_IDS,
  UTXO_CHAIN_IDS,
} from '../../types'
import { getAddressFormatHint, validateAddress } from '../addressValidation'

// The rules themselves are tested in @shapeshiftoss/address-validation; these cover the widget's messages

describe('validateAddress', () => {
  it('accepts a valid address', () => {
    expect(validateAddress('bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq', btcChainId)).toEqual({
      valid: true,
    })
    expect(validateAddress('0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed', ethChainId)).toEqual({
      valid: true,
    })
  })

  it('requires an address', () => {
    expect(validateAddress('', btcChainId)).toEqual({ valid: false, error: 'Address is required' })
  })

  it('names the chain an address is invalid for', () => {
    expect(validateAddress('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', ltcChainId)).toEqual({
      valid: false,
      error: 'Invalid Litecoin address',
    })
    expect(
      validateAddress('cosmos1qypqxpq9qcrsszg2pvxq6rs0zqg3yyc5lzv7xu', thorchainChainId),
    ).toEqual({ valid: false, error: 'Invalid THORChain address' })
  })

  it('rejects a mixed-case evm address with a bad checksum', () => {
    expect(validateAddress('0x5AAeb6053F3E94C9b9A09f33669435E7Ef1BeAed', ethChainId)).toEqual({
      valid: false,
      error: 'Invalid EVM address',
    })
  })

  it('says why a checksummed evm address fails as a near account', () => {
    const checksummed = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
    expect(validateAddress(checksummed.toLowerCase(), nearChainId)).toEqual({ valid: true })
    expect(validateAddress(checksummed, nearChainId)).toEqual({
      valid: false,
      error: 'Invalid NEAR address — must be lowercase',
    })
  })

  it('does not silently trim whitespace', () => {
    expect(validateAddress(' 1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa ', btcChainId).valid).toBe(false)
  })

  it('reports unsupported chains', () => {
    expect(validateAddress('anything', 'bip122:00000000000000000000000000000000')).toEqual({
      valid: false,
      error: 'Unsupported UTXO chain',
    })
    expect(validateAddress('anything', 'cosmos:osmosis-1')).toEqual({
      valid: false,
      error: 'Unsupported CosmosSdk chain',
    })
    expect(validateAddress('anything', 'polkadot:91b171bb158e2d3848fa23a9f1c25182')).toEqual({
      valid: false,
      error: 'Unsupported chain type',
    })
  })
})

describe('getAddressFormatHint', () => {
  it.each([
    [ethChainId, '0x...'],
    [btcChainId, 'bc1... or 1... or 3...'],
    [ltcChainId, 'ltc1... or L... or M...'],
    [bchChainId, 'bitcoincash:q... or 1...'],
    [dogeChainId, 'D...'],
    [zecChainId, 't1... or t3...'],
    [cosmosChainId, 'cosmos1...'],
    [thorchainChainId, 'thor1...'],
    [mayachainChainId, 'maya1...'],
    [solanaChainId, 'Enter Solana address'],
    [tronChainId, 'T...'],
    [suiChainId, '0x...'],
    [starknetChainId, '0x...'],
    [aptosChainId, '0x...'],
    [nearChainId, 'name.near or 64 hex chars'],
  ])('%s hints %s', (chainId, hint) => {
    expect(getAddressFormatHint(chainId)).toBe(hint)
  })
})

// Every selectable chain must be able to say what a valid address looks like, and reject one that is not
describe('validator coverage', () => {
  const allChainIds = [
    ...Object.values(EVM_CHAIN_IDS),
    ...Object.values(UTXO_CHAIN_IDS),
    ...Object.values(COSMOS_CHAIN_IDS),
    ...Object.values(OTHER_CHAIN_IDS),
    ...Object.values(REDIRECT_ONLY_CHAIN_IDS),
  ]

  it.each(allChainIds)('%s rejects a non-address with its own validator', chainId => {
    expect(validateAddress('!not an address!', chainId).error).toMatch(/^Invalid .+ address$/)
  })

  it.each(allChainIds)('%s has a format hint', chainId => {
    expect(getAddressFormatHint(chainId)).not.toBe('Enter address')
  })
})
