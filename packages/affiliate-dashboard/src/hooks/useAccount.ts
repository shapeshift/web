import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, useState } from 'react'
import { z } from 'zod'

import { parseResponse, postJson } from '../lib/api'
import { API_BASE_URL } from '../lib/constants'

const ACCOUNT_URL = `${API_BASE_URL}/account`
const TOKEN_KEY = 'shapeshift.partner.accountToken'

const SessionSchema = z.object({ token: z.string().nullable() })

const AccountSchema = z.object({
  email: z.string(),
  name: z.string(),
  partnerName: z.string().nullable(),
  telegram: z.string().nullable(),
  walletAddress: z.string().nullable(),
})

export type Account = z.infer<typeof AccountSchema>

export interface Credentials {
  email: string
  password: string
}

export interface ProfileArgs {
  name: string
  partnerName: string
  telegram?: string
}

export interface UseAccountReturn {
  token: string | null
  account: Account | null | undefined
  error: Error | null
  signUp: (credentials: Credentials) => Promise<void>
  verify: (args: Credentials & { code: string }) => Promise<void>
  resendCode: (email: string) => Promise<void>
  // false when the email still has to be verified
  login: (credentials: Credentials) => Promise<boolean>
  forgotPassword: (email: string) => Promise<void>
  resetPassword: (args: Credentials & { code: string }) => Promise<void>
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
  // Per tab: survives a refresh, gone when the tab closes
  const [token, setTokenState] = useState<string | null>(() => sessionStorage.getItem(TOKEN_KEY))

  const setToken = useCallback((next: string | null): void => {
    if (next) sessionStorage.setItem(TOKEN_KEY, next)
    else sessionStorage.removeItem(TOKEN_KEY)
    setTokenState(next)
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
    signUp: credentials => postJson(`${ACCOUNT_URL}/sign-up`, 'POST', credentials),
    verify: async args => {
      const session = await parseResponse(await send('/verify', 'POST', {}, args), SessionSchema)
      setToken(session.token)
    },
    resendCode: email => postJson(`${ACCOUNT_URL}/resend-code`, 'POST', { email }),
    login: async credentials => {
      const session = await parseResponse(
        await send('/login', 'POST', {}, credentials),
        SessionSchema,
      )
      if (session.token) setToken(session.token)
      return session.token !== null
    },
    forgotPassword: email => postJson(`${ACCOUNT_URL}/forgot-password`, 'POST', { email }),
    resetPassword: args => postJson(`${ACCOUNT_URL}/reset-password`, 'POST', args),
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
