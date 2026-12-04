import type { JsonRpcResult } from '@json-rpc-tools/utils'
import { formatJsonRpcResult } from '@json-rpc-tools/utils'
import type { AccountId } from '@shapeshiftoss/caip'
import { fromAccountId, fromChainId } from '@shapeshiftoss/caip'
import type { EvmChainAdapter } from '@shapeshiftoss/chain-adapters'
import { FeeDataKey, toAddressNList } from '@shapeshiftoss/chain-adapters'
import type { ETHSignedTypedData, HDWallet } from '@shapeshiftoss/hdwallet-core'
import type { KeepKeyHDWallet } from '@shapeshiftoss/hdwallet-keepkey'
import type { NativeHDWallet } from '@shapeshiftoss/hdwallet-native'
import { isTrezor } from '@shapeshiftoss/hdwallet-trezor'
import type { AccountMetadata } from '@shapeshiftoss/types'
import { getSdkError } from '@walletconnect/utils'
import { toHex } from 'viem'

import { assertIsDefined } from '@/lib/utils'
import type {
  CustomTransactionData,
  SupportedSessionRequest,
} from '@/plugins/walletConnectToDapps/types'
import { EIP155_SigningMethod } from '@/plugins/walletConnectToDapps/types'
import {
  getSignParamsMessage,
  getTypedDataDomainChainStatus,
} from '@/plugins/walletConnectToDapps/utils'

type ApproveEIP155RequestArgs = {
  requestEvent: SupportedSessionRequest
  assertRequestAuthorized: () => void
  wallet: HDWallet
  chainAdapter: EvmChainAdapter
  accountMetadata?: AccountMetadata
  customTransactionData?: CustomTransactionData
  accountId?: AccountId
}

function assertSupportsEthSignTypedData(
  wallet: HDWallet,
): asserts wallet is KeepKeyHDWallet | NativeHDWallet {
  if (!(wallet as KeepKeyHDWallet | NativeHDWallet).ethSignTypedData)
    throw new Error('approveEIP155Request: ethSignTypedData not supported')
}

export const approveEIP155Request = async ({
  requestEvent,
  assertRequestAuthorized,
  wallet,
  chainAdapter,
  accountMetadata,
  customTransactionData,
  accountId,
}: ApproveEIP155RequestArgs): Promise<JsonRpcResult<ETHSignedTypedData | string>> => {
  const { params, id } = requestEvent
  const { request } = params
  const bip44Params = accountMetadata?.bip44Params
  const accountNumber = bip44Params?.accountNumber
  const addressNList = bip44Params ? toAddressNList(chainAdapter.getBip44Params(bip44Params)) : []

  assertIsDefined(accountId)
  assertIsDefined(accountNumber)
  assertIsDefined(accountMetadata)
  const expectedAddress = fromAccountId(accountId).account
  const walletAddress = await chainAdapter.getAddress({ accountNumber, wallet })
  if (walletAddress.toLowerCase() !== expectedAddress.toLowerCase())
    throw new Error('WalletConnect wallet does not match requested signer')
  assertRequestAuthorized()

  switch (request.method) {
    case EIP155_SigningMethod.PERSONAL_SIGN:
    case EIP155_SigningMethod.ETH_SIGN: {
      const message = getSignParamsMessage(request.params, false, request.method)
      const messageToSign = { addressNList, message }
      const input = { messageToSign, wallet }
      assertRequestAuthorized()
      const signedMessage = await chainAdapter.signMessage(input)
      if (!signedMessage) throw new Error('approveEIP155Request: signMessage failed')
      return formatJsonRpcResult(id, signedMessage)
    }

    case EIP155_SigningMethod.ETH_SIGN_TYPED_DATA:
    case EIP155_SigningMethod.ETH_SIGN_TYPED_DATA_V3:
    case EIP155_SigningMethod.ETH_SIGN_TYPED_DATA_V4: {
      assertSupportsEthSignTypedData(wallet)

      const payloadString = request.params[1]
      const typedData = JSON.parse(payloadString)

      // The prompt shows the request chain, so never sign a domain bound to any other chain.
      // Pass the chain id on as a number so every signer encodes the chain we checked.
      const domainChain = getTypedDataDomainChainStatus(typedData, params.chainId)
      if (domainChain.status === 'mismatch')
        throw new Error('approveEIP155Request: typed data domain chainId does not match request')
      if (domainChain.status === 'match')
        typedData.domain.chainId = Number(fromChainId(params.chainId).chainReference)

      const messageToSign = { addressNList, typedData }
      assertRequestAuthorized()
      const signedData = await wallet.ethSignTypedData(messageToSign)
      if (!signedData) throw new Error('approveEIP155Request: signMessage failed')
      return formatJsonRpcResult(id, signedData.signature)
    }

    case EIP155_SigningMethod.ETH_SEND_TRANSACTION: {
      assertIsDefined(customTransactionData)
      assertIsDefined(accountNumber)
      assertIsDefined(accountId)

      const sendTransaction = request.params[0]

      const gasLimit = customTransactionData.gasLimit
      if (!gasLimit) throw new Error('approveEIP155Request: missing gasLimit')

      const feeData = await chainAdapter.getGasFeeData()

      const senderAddress = await chainAdapter.getAddress({
        accountNumber,
        wallet,
        pubKey: isTrezor(wallet) && accountId ? fromAccountId(accountId).account : undefined,
      })

      const { txToSign } = await chainAdapter.buildCustomTx({
        wallet,
        accountNumber,
        to: sendTransaction.to,
        data: sendTransaction.data,
        value: sendTransaction.value ?? '0',
        gasLimit,
        gasPrice: toHex(BigInt(feeData[customTransactionData.speed ?? FeeDataKey.Fast].gasPrice)),
        pubKey: isTrezor(wallet) && accountId ? fromAccountId(accountId).account : undefined,
      })

      const nonce = customTransactionData.nonce || txToSign.nonce

      assertRequestAuthorized()

      const signedTx = await chainAdapter.signTransaction({
        txToSign: {
          ...txToSign,
          nonce: toHex(BigInt(nonce)),
        },
        wallet,
      })

      const txHash = await chainAdapter.broadcastTransaction({
        senderAddress,
        receiverAddress: txToSign.to,
        hex: signedTx,
      })

      return formatJsonRpcResult(id, txHash)
    }

    case EIP155_SigningMethod.ETH_SIGN_TRANSACTION: {
      assertIsDefined(customTransactionData)
      assertIsDefined(accountId)

      const signTransaction = request.params[0]

      const nonce = customTransactionData.nonce || signTransaction.nonce

      if (!nonce) throw new Error('approveEIP155Request: missing nonce')

      const feeData = await chainAdapter.getGasFeeData()

      assertRequestAuthorized()

      const signature = await chainAdapter.signTransaction({
        txToSign: {
          addressNList,
          chainId: parseInt(fromAccountId(accountId).chainReference),
          data: signTransaction.data,
          gasLimit: toHex(BigInt(customTransactionData.gasLimit || 90000)),
          gasPrice: toHex(BigInt(feeData[customTransactionData.speed ?? FeeDataKey.Fast].gasPrice)),
          nonce: toHex(BigInt(nonce)),
          to: signTransaction.to,
          value: signTransaction.value ?? toHex(0),
        },
        wallet,
      })
      return formatJsonRpcResult(id, signature)
    }

    default:
      throw new Error(getSdkError('INVALID_METHOD').message)
  }
}
