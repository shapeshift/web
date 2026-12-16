// Here we take Jupiter as an example, they add an extra 40% buffer to the computed units to help with the volatility of the network
// This will permit to have a more stable and reliable estimation of the transaction cost and avoid getting the TX reverted or not picked up
// https://station.jup.ag/docs/apis/troubleshooting#transaction-confirmation-timeout
export const SOLANA_COMPUTE_UNITS_BUFFER_MULTIPLIER = 1.4
