import { describe, expect, it } from 'vitest'

import {
  COSMOS_CHAIN_IDS,
  EVM_CHAIN_IDS,
  OTHER_CHAIN_IDS,
  REDIRECT_ONLY_CHAIN_IDS,
  UTXO_CHAIN_IDS,
} from '../../types'
import { validateAddress } from '../addressValidation'

// A selectable chain missing from the widget's format tables would reject every address on it
describe('validator coverage', () => {
  const allChainIds = [
    ...Object.values(EVM_CHAIN_IDS),
    ...Object.values(UTXO_CHAIN_IDS),
    ...Object.values(COSMOS_CHAIN_IDS),
    ...Object.values(OTHER_CHAIN_IDS),
    ...Object.values(REDIRECT_ONLY_CHAIN_IDS),
  ]

  it.each(allChainIds)('%s validates addresses instead of reporting it unsupported', chainId => {
    expect(validateAddress('!not an address!', chainId).error).toMatch(/^Invalid .+ address$/)
  })
})
