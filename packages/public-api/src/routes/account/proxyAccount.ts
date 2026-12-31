import type { Request, Response } from 'express'
import type { ZodTypeAny } from 'zod'

import { env } from '../../env'
import { fetchSwapService } from '../../lib/fetchSwapService'
import type { ErrorResponse } from '../../types'

type ProxyAccountArgs = {
  method: 'GET' | 'POST' | 'PATCH'
  path: string
  request?: ZodTypeAny
  // omitted when swap-service replies 204
  response?: ZodTypeAny
}

// Email accounts only serve the affiliate dashboard, so these routes are left out of the public API docs
export const proxyAccount =
  ({ method, path, request, response: responseSchema }: ProxyAccountArgs) =>
  async (req: Request, res: Response): Promise<void> => {
    try {
      const bodyResult = request?.safeParse(req.body)
      if (bodyResult && !bodyResult.success) {
        res.status(400).json({
          error: 'Invalid request body',
          code: 'INVALID_REQUEST',
          details: bodyResult.error.errors,
        } satisfies ErrorResponse)
        return
      }

      const accountToken = req.header('x-account-token')
      const authorization = req.header('authorization')

      const response = await fetchSwapService(
        res,
        `${env.SWAP_SERVICE_BASE_URL}/v1/account${path}`,
        {
          method,
          headers: {
            ...(bodyResult && { 'Content-Type': 'application/json' }),
            ...(accountToken && { 'x-account-token': accountToken }),
            ...(authorization && { Authorization: authorization }),
          },
          ...(bodyResult && { body: JSON.stringify(bodyResult.data) }),
        },
      )

      if (!response) return

      if (!response.ok) {
        const body = await response.json().catch(() => ({ error: 'Upstream error' }))
        res.status(response.status).json(body)
        return
      }

      if (!responseSchema) {
        res.status(204).end()
        return
      }

      const responseResult = responseSchema.safeParse(await response.json().catch(() => null))

      if (!responseResult.success) {
        console.error(
          `Unexpected response shape from swap-service /account${path}:`,
          responseResult.error.errors,
        )
        res.status(503).json({
          error: 'Invalid response from swap service',
          code: 'INVALID_RESPONSE',
        } satisfies ErrorResponse)
        return
      }

      res.status(200).json(responseResult.data)
    } catch (error) {
      console.error(`Unexpected error in account route ${path}:`, error)
      res
        .status(500)
        .json({ error: 'Internal server error', code: 'INTERNAL_ERROR' } satisfies ErrorResponse)
    }
  }
