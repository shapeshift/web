import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { z } from 'zod'

import { parseResponse, postJson } from '../lib/api'
import { API_BASE_URL } from '../lib/constants'

const ACCOUNT_URL = `${API_BASE_URL}/account`
const TOKEN_KEY = 'shapeshift.partner.accountToken'

const SessionSchema = z.object({ token: z.string() })

const AccountSchema = z.object({
  email: z.string(),
  name: z.string(),
  partnerName: z.string().nullable(),
  telegram: z.string().nullable(),
  walletAddress: z.string().nullable(),
})

export type Account = z.infer<typeof AccountSchema>

export interface ProfileArgs {
  name: string
  partnerName: string
  telegram?: string
}

export interface UseAccountReturn {
  token: string | null
  account: Account | null | undefined
  error: Error | null
  sendLoginLink: (email: string) => Promise<void>
  login: (linkToken: string) => Promise<void>
  updateProfile: (args: ProfileArgs) => Promise<void>
  linkWallet: (siweHeaders: Record<string, string>) => Promise<void>
  logout: () => void
}

const send = (
  path: string,
  method: 'POST' | 'PATCH',
  headers: Record<string, string>,
  body?: unknown,
): Promise<Response> =>
  fetch(`${ACCOUNT_URL}${path}`, {
    method,
    headers: { ...(body !== undefined && { 'Content-Type': 'application/json' }), ...headers },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  })

export const useAccount = (): UseAccountReturn => {
  const queryClient = useQueryClient()
  // Kept in the browser until it expires or the partner logs out, as every login costs an email
  const [token, setTokenState] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY))

  const setToken = useCallback((next: string | null): void => {
    if (next) localStorage.setItem(TOKEN_KEY, next)
    else localStorage.removeItem(TOKEN_KEY)
    setTokenState(next)
  }, [])

  // The link opens in a new tab: the one still waiting for it logs in too, and logging out applies to both
  useEffect(() => {
    const onStorage = (e: StorageEvent): void => {
      if (e.key === TOKEN_KEY || e.key === null) setTokenState(localStorage.getItem(TOKEN_KEY))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const headers = useMemo((): Record<string, string> => {
    if (!token) return {}
    return { 'x-account-token': token }
  }, [token])
  const queryKey = useMemo(() => ['account', token], [token])

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const response = await fetch(`${ACCOUNT_URL}/me`, { headers })
      if (response.status === 401) {
        setToken(null)
        return null
      }
      return parseResponse(response, AccountSchema)
    },
    enabled: Boolean(token),
  })

  return {
    token,
    account: token ? query.data : null,
    error: query.error,
    sendLoginLink: email => postJson(`${ACCOUNT_URL}/login-link`, 'POST', { email }),
    login: async linkToken => {
      const session = await parseResponse(
        await send('/login', 'POST', {}, { token: linkToken }),
        SessionSchema,
      )
      setToken(session.token)
    },
    updateProfile: async args => {
      const account = await parseResponse(await send('/me', 'PATCH', headers, args), AccountSchema)
      queryClient.setQueryData(queryKey, account)
    },
    linkWallet: async siweHeaders => {
      const account = await parseResponse(
        await send('/wallet', 'POST', { ...headers, ...siweHeaders }),
        AccountSchema,
      )
      queryClient.setQueryData(queryKey, account)
    },
    logout: () => {
      if (token) void send('/logout', 'POST', headers).catch(() => undefined)
      queryClient.removeQueries({ queryKey: ['account'] })
      setToken(null)
    },
  }
}
