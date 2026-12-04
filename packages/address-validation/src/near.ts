// Named, implicit (64 hex) and eth-implicit (0x + 40 hex) accounts all follow the account id rule
// https://nomicon.io/DataStructures/Account#account-id-rules
const ACCOUNT_ID_REGEX = /^(?=.{2,64}$)[a-z0-9]+([-_.][a-z0-9]+)*$/

export const isValidNearAddress = (address: string): boolean => ACCOUNT_ID_REGEX.test(address)
