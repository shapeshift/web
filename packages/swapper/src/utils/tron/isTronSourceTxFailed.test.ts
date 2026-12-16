import { describe, expect, it } from 'vitest'

import { isTronSourceTxFailed } from './isTronSourceTxFailed'

describe('isTronSourceTxFailed', () => {
  it('is true for any contract result other than SUCCESS', () => {
    expect(isTronSourceTxFailed({ ret: [{ contractRet: 'REVERT' }] })).toBe(true)
    expect(isTronSourceTxFailed({ ret: [{ contractRet: 'OUT_OF_ENERGY' }] })).toBe(true)
    expect(isTronSourceTxFailed({ ret: [{ contractRet: 'SUCCESS' }] })).toBe(false)
  })
})
