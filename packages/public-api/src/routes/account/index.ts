import { Router } from 'express'

import { accountLimiter, dataLimiter } from '../../middleware/rateLimit'
import { proxyAccount } from './proxyAccount'
import {
  AccountResponseSchema,
  EmailRequestSchema,
  LoginRequestSchema,
  ProfileRequestSchema,
  SessionResponseSchema,
} from './types'

export const accountRouter = Router()

accountRouter.post(
  '/login-link',
  accountLimiter,
  proxyAccount({ method: 'POST', path: '/login-link', request: EmailRequestSchema }),
)
accountRouter.post(
  '/login',
  accountLimiter,
  proxyAccount({
    method: 'POST',
    path: '/login',
    request: LoginRequestSchema,
    response: SessionResponseSchema,
  }),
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
