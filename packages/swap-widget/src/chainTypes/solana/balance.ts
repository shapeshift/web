import type { Connection } from '@solana/web3.js'
import { PublicKey } from '@solana/web3.js'

export const getSolanaBalance = async (
  connection: Connection,
  address: string,
  tokenAddress?: string,
): Promise<string> => {
  const owner = new PublicKey(address)

  if (!tokenAddress) return (await connection.getBalance(owner)).toString()

  const tokenAccounts = await connection.getTokenAccountsByOwner(owner, {
    mint: new PublicKey(tokenAddress),
  })

  if (tokenAccounts.value.length === 0) return '0'

  // SPL token account layout: amount is the u64 at byte offset 64
  const accountData = tokenAccounts.value[0].account.data
  return accountData.slice(64, 72).readBigUInt64LE().toString()
}
