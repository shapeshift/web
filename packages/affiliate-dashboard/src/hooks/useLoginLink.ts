import { useCallback, useEffect, useState } from 'react'

const readToken = (): string | null =>
  new URLSearchParams(window.location.hash.slice(1)).get('login')

export interface UseLoginLinkReturn {
  linkToken: string | null
  clearLink: () => void
}

// Reads the token of an emailed link (/#login=...). It stays in the URL until used, so a refresh does not lose it.
export const useLoginLink = (): UseLoginLinkReturn => {
  const [linkToken, setLinkToken] = useState<string | null>(readToken)

  // Pasting a link into a tab that already shows the dashboard changes the hash without reloading
  useEffect(() => {
    const onHashChange = (): void => setLinkToken(readToken())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const clearLink = useCallback((): void => {
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    setLinkToken(null)
  }, [])

  return { linkToken, clearLink }
}
