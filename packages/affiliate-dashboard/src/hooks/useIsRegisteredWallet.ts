import type { UseQueryResult } from '@tanstack/react-query'
import { useQuery } from '@tanstack/react-query'

import { AFFILIATE_URL } from '../lib/constants'

// Owners and admins both count. Unlike useAffiliateConfig, this tells an unknown wallet from a failed request, so an
// outage never sends an existing partner to sign up.
export const useIsRegisteredWallet = (address: string): UseQueryResult<boolean, Error> =>
  useQuery({
    queryKey: ['affiliate', 'registered', address],
    queryFn: async () => {
      const response = await fetch(`${AFFILIATE_URL}/${encodeURIComponent(address)}`)
      if (response.status === 404) return false
      if (!response.ok) throw new Error('Could not check this wallet. Please try again.')
      return true
    },
    enabled: Boolean(address),
  })
