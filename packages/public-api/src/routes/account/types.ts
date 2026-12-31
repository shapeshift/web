import { z } from 'zod'

export const EmailRequestSchema = z.object({ email: z.string().email().max(254) })
export const LoginRequestSchema = z.object({
  token: z.string().regex(/^[a-zA-Z]{32}$/, 'Invalid login link'),
})

export const ProfileRequestSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  partnerName: z.string().trim().min(1, 'Partner name is required').max(100),
  telegram: z.string().max(33).optional(),
})

export const SessionResponseSchema = z.object({ token: z.string() })

export const AccountResponseSchema = z.object({
  email: z.string(),
  name: z.string(),
  partnerName: z.string().nullable(),
  telegram: z.string().nullable(),
  walletAddress: z.string().nullable(),
})
