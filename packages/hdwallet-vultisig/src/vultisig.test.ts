import * as core from '@shapeshiftoss/hdwallet-core'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { VultisigHDWallet } from '.'
import type { VultisigSolanaProvider, VultisigUtxoProvider } from './types'

describe('VultisigHDWallet', () => {
  let wallet: VultisigHDWallet

  beforeEach(() => {
    wallet = new VultisigHDWallet({
      evmProvider: core.untouchable('VultisigHDWallet:provider'),
      bitcoinProvider: core.untouchable('VultisigHDWallet:provider'),
      solanaProvider: core.untouchable('VultisigHDWallet:provider'),
      thorchainProvider: core.untouchable('VultisigHDWallet:provider'),
      cosmosProvider: core.untouchable('VultisigHDWallet:provider'),
    })
  })

  it('should match the metadata', async () => {
    expect(wallet.getVendor()).toBe('Vultisig')
    expect(wallet.hasOnDevicePinEntry()).toBe(false)
    expect(wallet.hasOnDevicePassphrase()).toBe(false)
    expect(wallet.hasOnDeviceDisplay()).toBe(true)
    expect(wallet.hasOnDeviceRecovery()).toBe(true)
    expect(await wallet.ethSupportsNetwork(1)).toBe(true)
    expect(await wallet.ethSupportsSecureTransfer()).toBe(false)
    expect(wallet.ethSupportsNativeShapeShift()).toBe(false)
    expect(await wallet.ethSupportsEIP1559()).toBe(true)
    expect(wallet.supportsOfflineSigning()).toBe(false)
    expect(wallet.supportsBip44Accounts()).toBe(false)
    expect(wallet.supportsBroadcast()).toBe(true)
  })

  describe('Ethereum', () => {
    it('ethGetAddress returns a valid address', async () => {
      wallet.evmProvider = {
        request: vi.fn().mockReturnValue(['0x73d0385F4d8E00C5e6504C6030F47BF6212736A8']),
      }

      const address = await wallet.ethGetAddress({
        addressNList: core.bip32ToAddressNList("m/44'/60'/0'/0/0"),
      })

      expect(address).toEqual('0x73d0385F4d8E00C5e6504C6030F47BF6212736A8')
    })

    it('ethSendTx returns a valid hash', async () => {
      wallet.evmProvider = {
        request: vi.fn().mockReturnValue('0x123'),
      }

      const hash = await wallet.ethSendTx({
        addressNList: core.bip32ToAddressNList("m/44'/60'/0'/0/0"),
        nonce: '0xDEADBEEF',
        gasPrice: '0xDEADBEEF',
        gasLimit: '0xDEADBEEF',
        to: '0xDEADBEEFDEADBEEFDEADBEEFDEADBEEFDEADBEEF',
        value: '0xDEADBEEFDEADBEEFDEADBEEFDEADBEEF',
        data: '0xDEADBEEFDEADBEEFDEADBEEFDEADBEEF',
        chainId: 1,
      })
      expect(wallet.evmProvider.request).toHaveBeenCalled()
      expect(hash).toMatchObject({ hash: '0x123' })
    })

    it('ethSendTx returns a valid hash if maxFeePerGas is present in msg', async () => {
      wallet.evmProvider = {
        request: vi.fn().mockReturnValue('0x123'),
      }

      const hash = await wallet.ethSendTx({
        addressNList: core.bip32ToAddressNList("m/44'/60'/0'/0/0"),
        nonce: '0xDEADBEEF',
        gasLimit: '0xDEADBEEF',
        maxFeePerGas: '0xDEADBEEF',
        maxPriorityFeePerGas: '0xDEADBEEF',
        to: '0xDEADBEEFDEADBEEFDEADBEEFDEADBEEFDEADBEEF',
        value: '0xDEADBEEFDEADBEEFDEADBEEFDEADBEEF',
        data: '0xDEADBEEFDEADBEEFDEADBEEFDEADBEEF',
        chainId: 1,
      })
      expect(wallet.evmProvider.request).toHaveBeenCalled()
      expect(hash).toMatchObject({ hash: '0x123' })
    })

    it('ethSendTx returns null on error', async () => {
      wallet.evmProvider = {
        request: vi.fn().mockRejectedValue(new Error('An Error has occurred')),
      }

      const hash = await wallet.ethSendTx({
        addressNList: core.bip32ToAddressNList("m/44'/60'/0'/0/0"),
        nonce: '0xDEADBEEF',
        gasPrice: '0xDEADBEEF',
        gasLimit: '0xDEADBEEF',
        to: '0xDEADBEEFDEADBEEFDEADBEEFDEADBEEFDEADBEEF',
        value: '0xDEADBEEFDEADBEEFDEADBEEFDEADBEEF',
        data: '0xDEADBEEFDEADBEEFDEADBEEFDEADBEEF',
        chainId: 1,
      })
      expect(wallet.evmProvider.request).toHaveBeenCalled()
      expect(hash).toBe(null)
    })

    it('should test ethSignMessage', async () => {
      wallet.evmProvider = {
        request: vi
          .fn()
          .mockReturnValue(
            '0x05f51140905ffa33ffdc57f46b0b8d8fbb1d2a99f8cd843ca27893c01c31351c08b76d83dce412731c846e3b50649724415deb522d00950fbf4f2c1459c2b70b1b',
          ),
      }
      const msg = '0x737570657220736563726574206d657373616765' // super secret message
      expect(
        await wallet.ethSignMessage({
          addressNList: core.bip32ToAddressNList("m/44'/60'/0'/0/0"),
          message: msg,
        }),
      ).toMatchInlineSnapshot(`
        {
          "address": "0",
          "signature": "0x05f51140905ffa33ffdc57f46b0b8d8fbb1d2a99f8cd843ca27893c01c31351c08b76d83dce412731c846e3b50649724415deb522d00950fbf4f2c1459c2b70b1b",
        }
      `)
    })

    it('ethSignMessage returns null on error', async () => {
      wallet.evmProvider = {
        request: vi.fn().mockRejectedValue(new Error('An Error has occurred')),
      }

      const msg = '0x737570657220736563726574206d657373616765' // super secret message
      const sig = await wallet.ethSignMessage({
        addressNList: core.bip32ToAddressNList("m/44'/60'/0'/0/0"),
        message: msg,
      })

      expect(sig).toBe(null)
    })

    it('ethVerifyMessage returns true for a valid signature', async () => {
      expect(
        await wallet.ethVerifyMessage({
          address: '0x2068dD92B6690255553141Dfcf00dF308281f763',
          message: 'Hello World',
          signature:
            '0x61f1dda82e9c3800e960894396c9ce8164fd1526fccb136c71b88442405f7d09721725629915d10bc7cecfca2818fe76bc5816ed96a1b0cebee9b03b052980131b',
        }),
      ).toEqual(true)
    })
  })

  describe('Bitcoin', () => {
    it('btcGetAddress returns a valid address', async () => {
      wallet.bitcoinProvider = {
        request: vi.fn().mockReturnValue(['bc1q9sjm947kn2hz84syykmem7dshvevm8xm5dkrpg']),
      } as unknown as VultisigUtxoProvider

      const address = await wallet.btcGetAddress({
        coin: 'Bitcoin',
      } as core.BTCGetAddress)

      expect(address).toEqual('bc1q9sjm947kn2hz84syykmem7dshvevm8xm5dkrpg')
    })

    // TODO: hippo: Add tests for getAddress over non-supported script types

    describe('btcGetAccountPaths', () => {
      it('should return correct paths for Bitcoin (BIP84)', () => {
        const paths = wallet.btcGetAccountPaths({
          coin: 'Bitcoin',
          accountIdx: 0,
        })

        expect(paths).toHaveLength(1)
        expect(paths[0]).toEqual({
          coin: 'Bitcoin',
          scriptType: core.BTCInputScriptType.SpendWitness,
          addressNList: [0x80000000 + 84, 0x80000000 + 0, 0x80000000 + 0],
        })
      })

      it('should filter paths by scriptType when specified', () => {
        const paths = wallet.btcGetAccountPaths({
          coin: 'Bitcoin',
          accountIdx: 0,
          scriptType: core.BTCInputScriptType.SpendWitness,
        })

        expect(paths).toHaveLength(1)
        expect(paths[0].scriptType).toBe(core.BTCInputScriptType.SpendWitness)
      })

      it('should return empty array for unsupported coin', () => {
        const paths = wallet.btcGetAccountPaths({
          coin: 'UnsupportedCoin' as any,
          accountIdx: 0,
        })

        expect(paths).toHaveLength(0)
      })
    })

    describe('btcSupportsScriptType', () => {
      it('should support SpendWitness for Bitcoin', async () => {
        const result = await wallet.btcSupportsScriptType(
          'Bitcoin',
          core.BTCInputScriptType.SpendWitness,
        )
        expect(result).toBe(true)
      })

      it('should support SpendAddress for Bitcoin', async () => {
        const result = await wallet.btcSupportsScriptType(
          'Bitcoin',
          core.BTCInputScriptType.SpendAddress,
        )
        expect(result).toBe(true)
      })

      it('should NOT support SpendP2SHWitness for any coin', async () => {
        const coins = ['Bitcoin']
        for (const coin of coins) {
          const result = await wallet.btcSupportsScriptType(
            coin,
            core.BTCInputScriptType.SpendP2SHWitness,
          )
          expect(result).toBe(false)
        }
      })

      it('should NOT support unsupported script types', async () => {
        const coins = ['Bitcoin']
        for (const coin of coins) {
          const result = await wallet.btcSupportsScriptType(coin, 'UnsupportedScriptType' as any)
          expect(result).toBe(false)
        }
      })

      it('should return false for unsupported coin', async () => {
        const result = await wallet.btcSupportsScriptType(
          'UnsupportedCoin' as any,
          core.BTCInputScriptType.SpendWitness,
        )
        expect(result).toBe(false)
      })
    })
  })

  describe('Solana', () => {
    it('solanaGetAddress returns a valid address', async () => {
      wallet.solanaProvider = {
        connect: vi.fn().mockReturnValue({
          publicKey: 'DsYwEVzeSNMkU5PVwjwtZ8EDRQxaR6paXfFAdhMQxmaV',
        }),
      } as unknown as VultisigSolanaProvider

      const address = await wallet.solanaGetAddress()

      expect(address).toEqual('DsYwEVzeSNMkU5PVwjwtZ8EDRQxaR6paXfFAdhMQxmaV')
    })
  })

  // TODO: hippo: Missing tests for Thorchain and Cosmos
})

describe('EVM network switching errors', () => {
  const params: core.AddEthereumChainParameter = {
    chainId: '0xdef1',
    chainName: 'Ink',
    rpcUrls: ['https://rpc-gel.inkonchain.com'],
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  }
  it.each([4902, -32603])('adds an unknown chain for error %s', async code => {
    const request = vi
      .fn()
      .mockRejectedValueOnce({ code, message: 'Unknown chain' })
      .mockResolvedValueOnce(null)
    const wallet = new VultisigHDWallet({
      evmProvider: { request },
    } as unknown as ConstructorParameters<typeof VultisigHDWallet>[0])
    await wallet.ethSwitchChain(params)
    expect(request).toHaveBeenNthCalledWith(2, {
      method: 'wallet_addEthereumChain',
      params: [params],
    })
  })
  it('preserves switch failures without nested error data', async () => {
    const request = vi.fn().mockRejectedValue({ code: 4200, message: 'Unsupported method' })
    const wallet = new VultisigHDWallet({
      evmProvider: { request },
    } as unknown as ConstructorParameters<typeof VultisigHDWallet>[0])
    await expect(wallet.ethSwitchChain(params)).rejects.toMatchObject({
      code: 4200,
      message: 'Unsupported method',
    })
    expect(request).toHaveBeenCalledTimes(1)
  })
  it('preserves add-chain failures without nested error data', async () => {
    const request = vi
      .fn()
      .mockRejectedValueOnce({ code: 4902, message: 'Unknown chain' })
      .mockRejectedValueOnce({ code: 4200, message: 'Cannot add chain' })
    const wallet = new VultisigHDWallet({
      evmProvider: { request },
    } as unknown as ConstructorParameters<typeof VultisigHDWallet>[0])
    await expect(wallet.ethSwitchChain(params)).rejects.toMatchObject({
      code: 4200,
      message: 'Cannot add chain',
    })
  })
  it('keeps user rejection as error 4001', async () => {
    const request = vi.fn().mockRejectedValue({ code: 4001, message: 'User rejected' })
    const wallet = new VultisigHDWallet({
      evmProvider: { request },
    } as unknown as ConstructorParameters<typeof VultisigHDWallet>[0])
    await expect(wallet.ethSwitchChain(params)).rejects.toMatchObject({ code: 4001 })
    expect(request).toHaveBeenCalledTimes(1)
  })
})
