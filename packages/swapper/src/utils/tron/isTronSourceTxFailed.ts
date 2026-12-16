// A mined Tron call that did not succeed (REVERT, OUT_OF_ENERGY, ...) never reaches a bridge's indexer
export const isTronSourceTxFailed = (tx: { ret?: { contractRet?: string }[] }): boolean => {
  const contractRet = tx.ret?.[0]?.contractRet

  return contractRet !== undefined && contractRet !== 'SUCCESS'
}
