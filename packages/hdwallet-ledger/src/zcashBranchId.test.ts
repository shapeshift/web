import { getZcashBranchId as getZcashBranchIdEsm } from '@ledgerhq/hw-app-btc/lib-es/createTransaction'
import {
  ZCASH_CONSENSUS_BRANCH_ID,
  ZCASH_UPGRADE_ACTIVATION_HEIGHT,
} from '@shapeshiftoss/hdwallet-core'
import { createRequire } from 'module'
import { describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const {
  getZcashBranchId: getZcashBranchIdCjs,
} = require('@ledgerhq/hw-app-btc/lib/createTransaction')

it('uses the ZIP 280 mainnet constants', () => {
  expect(ZCASH_UPGRADE_ACTIVATION_HEIGHT).toBe(3685000)
  expect(ZCASH_CONSENSUS_BRANCH_ID).toBe(0x42e13092)
})

describe.each([
  ['lib', getZcashBranchIdCjs as (blockHeight?: number) => Buffer],
  ['lib-es', getZcashBranchIdEsm as (blockHeight?: number) => Buffer],
])('patched @ledgerhq/hw-app-btc %s getZcashBranchId', (_, getZcashBranchId) => {
  it.each([
    [3543404, 0x37a5165b],
    [3543405, 0x77190ad9],
    [ZCASH_UPGRADE_ACTIVATION_HEIGHT - 1, 0x77190ad9],
    [ZCASH_UPGRADE_ACTIVATION_HEIGHT, ZCASH_CONSENSUS_BRANCH_ID],
    [ZCASH_UPGRADE_ACTIVATION_HEIGHT + 1, ZCASH_CONSENSUS_BRANCH_ID],
    [0, ZCASH_CONSENSUS_BRANCH_ID],
    [undefined, ZCASH_CONSENSUS_BRANCH_ID],
  ])('selects the branch ID for height %s', (height, expected) => {
    expect(getZcashBranchId(height).readUInt32LE(0)).toBe(expected)
  })
})
