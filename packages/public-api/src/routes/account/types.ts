import { z } from 'zod'

const email = z.string().email().max(254)
const password = z.string().min(1).max(128)
const code = z.string().regex(/^\d{6}$/, 'Code must be 6 digits')

export const EmailRequestSchema = z.object({ email })
export const CredentialsRequestSchema = z.object({ email, password })
export const CodeRequestSchema = z.object({ email, password, code })

export const ProfileRequestSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  partnerName: z.string().trim().min(1, 'Partner name is required').max(100),
  telegram: z.string().max(33).optional(),
})

export const SessionResponseSchema = z.object({ token: z.string().nullable() })

export const AccountResponseSchema = z.object({
  email: z.string(),
  name: z.string(),
  partnerName: z.string().nullable(),
  telegram: z.string().nullable(),
  walletAddress: z.string().nullable(),
})
