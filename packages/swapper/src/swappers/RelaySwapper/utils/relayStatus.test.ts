import { Ok } from '@sniptt/monads'
import { describe, expect, it, vi } from 'vitest'

import type { SwapperConfig } from '../../../types'
import { relayService } from './relayService'
import { fetchRelayRequestIdByDepositAddress } from './relayStatus'
import type { RelayRequest } from './types'

vi.mock('./relayService', () => ({
  relayService: { get: vi.fn() },
  getRelayRequestConfig: vi.fn(),
}))

const config = { VITE_RELAY_API_URL: 'https://api.relay.link' } as SwapperConfig

const DEPOSIT_ADDRESS = 'bc1qs6yml4f02cqxhszgpjzmwa0khesgx44d7d26cv'
const DEPOSIT_TX_HASH = '5d00bab21fbdc162c9d5e8a2d1e3eeda0b6016dbe3224d9e87c1749af58eeda0'

const supersededRequest: RelayRequest = {
  id: '0x1795706785915945',
  status: 'pending',
  supersededByRequestId: '0x17957068736b5fce',
  depositAddress: { depositTxHash: DEPOSIT_TX_HASH },
}

const fillingRequest: RelayRequest = {
  id: '0x17957068736b5fce',
  status: 'success',
  supersededByRequestId: null,
  depositAddress: { depositTxHash: DEPOSIT_TX_HASH },
}

const mockRequests = (requests: RelayRequest[]) =>
  vi.mocked(relayService.get).mockResolvedValue(Ok({ data: { requests } }) as never)

describe('fetchRelayRequestIdByDepositAddress', () => {
  it('filters the listing on the deposit tx hash', async () => {
    mockRequests([fillingRequest])

    await fetchRelayRequestIdByDepositAddress(DEPOSIT_ADDRESS, DEPOSIT_TX_HASH, config)

    expect(vi.mocked(relayService.get).mock.lastCall?.[0]).toContain(
      `depositTxHash=${DEPOSIT_TX_HASH}`,
    )
  })

  it('resolves the request that replaced a superseded one', async () => {
    mockRequests([supersededRequest, fillingRequest])

    const actual = await fetchRelayRequestIdByDepositAddress(
      DEPOSIT_ADDRESS,
      DEPOSIT_TX_HASH,
      config,
    )

    expect(actual.unwrap()).toBe(fillingRequest.id)
  })

  it('ignores requests funded by another deposit', async () => {
    mockRequests([{ ...fillingRequest, depositAddress: { depositTxHash: 'other' } }])

    const actual = await fetchRelayRequestIdByDepositAddress(
      DEPOSIT_ADDRESS,
      DEPOSIT_TX_HASH,
      config,
    )

    expect(actual.unwrap()).toBeUndefined()
  })
})
