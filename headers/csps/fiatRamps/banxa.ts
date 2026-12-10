import { loadEnv } from 'vite'

import type { Csp } from '../../types'

const mode = process.env.MODE ?? process.env.NODE_ENV ?? 'development'
const env = loadEnv(mode, process.cwd(), '')

export const csp: Csp = {
  // Banxa quotes and orders go through user-service, which holds the Banxa API key.
  'connect-src': env.VITE_USER_SERVER_URL ? [env.VITE_USER_SERVER_URL] : [],
}
