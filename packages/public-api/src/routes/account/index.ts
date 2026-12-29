import { Router } from 'express'

import { accountLimiter, dataLimiter } from '../../middleware/rateLimit'
import { proxyAccount } from './proxyAccount'
import {
  AccountResponseSchema,
  CodeRequestSchema,
  CredentialsRequestSchema,
  EmailRequestSchema,
  ProfileRequestSchema,
  SessionResponseSchema,
} from './types'

export const accountRouter = Router()

accountRouter.post(
  '/sign-up',
  accountLimiter,
  proxyAccount({ method: 'POST', path: '/sign-up', request: CredentialsRequestSchema }),
)
accountRouter.post(
  '/verify',
  accountLimiter,
  proxyAccount({
    method: 'POST',
    path: '/verify',
    request: CodeRequestSchema,
    response: SessionResponseSchema,
  }),
)
accountRouter.post(
  '/resend-code',
  accountLimiter,
  proxyAccount({ method: 'POST', path: '/resend-code', request: EmailRequestSchema }),
)
accountRouter.post(
  '/login',
  accountLimiter,
  proxyAccount({
    method: 'POST',
    path: '/login',
    request: CredentialsRequestSchema,
    response: SessionResponseSchema,
  }),
)
accountRouter.post(
  '/forgot-password',
  accountLimiter,
  proxyAccount({ method: 'POST', path: '/forgot-password', request: EmailRequestSchema }),
)
accountRouter.post(
  '/reset-password',
  accountLimiter,
  proxyAccount({ method: 'POST', path: '/reset-password', request: CodeRequestSchema }),
)
accountRouter.post('/logout', dataLimiter, proxyAccount({ method: 'POST', path: '/logout' }))
accountRouter.get(
  '/me',
  dataLimiter,
  proxyAccount({ method: 'GET', path: '/me', response: AccountResponseSchema }),
)
accountRouter.patch(
  '/me',
  accountLimiter,
  proxyAccount({
    method: 'PATCH',
    path: '/me',
    request: ProfileRequestSchema,
    response: AccountResponseSchema,
  }),
)
accountRouter.post(
  '/wallet',
  accountLimiter,
  proxyAccount({ method: 'POST', path: '/wallet', response: AccountResponseSchema }),
)
