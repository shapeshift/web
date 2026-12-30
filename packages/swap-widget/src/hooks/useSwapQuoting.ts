import { useEffect, useRef } from 'react'

import type { ApiClient } from '../api/client'
import { ApiError } from '../api/client'
import { useSwapWallet } from '../contexts/SwapWalletContext'
import { SwapMachineCtx } from '../machines/SwapMachineContext'
import type { TradeRate } from '../types'
import { getActiveRate, pickDepositRate } from '../utils/depositFlow'
import { toSlippageDecimal } from '../utils/slippage'

type BalanceData =
  | {
      balance: string
      balanceFormatted: string
    }
  | undefined

type UseSwapQuotingParams = {
  apiClient: ApiClient
  rates: TradeRate[] | undefined
  sellAssetBalance: BalanceData
}

export const useSwapQuoting = ({ apiClient, rates, sellAssetBalance }: UseSwapQuotingParams) => {
  const stateValue = SwapMachineCtx.useSelector(s => s.value)
  const context = SwapMachineCtx.useSelector(s => s.context)
  const actorRef = SwapMachineCtx.useActorRef()

  const { sendAddress, receiveAddress, canSignSellChain } = useSwapWallet()

  const activeSessionRef = useRef<number | null>(null)

  useEffect(() => {
    const snap = actorRef.getSnapshot()
    const sessionId = snap.context.sessionId

    if (!snap.matches('quoting') || activeSessionRef.current === sessionId) return

    activeSessionRef.current = sessionId
    const isCurrentSession = () => actorRef.getSnapshot().context.sessionId === sessionId

    const fetchQuote = async () => {
      try {
        const isExactOutput = !!context.buyAmountBaseUnit
        const activeRate = getActiveRate(rates, context.selectedRate, canSignSellChain)
        const rateToUse = context.isDepositFlow
          ? pickDepositRate(rates, context.quote?.swapperName ?? activeRate?.swapperName)
          : activeRate

        const sellAmountBaseUnit = isExactOutput
          ? rateToUse?.sellAmountCryptoBaseUnit
          : context.sellAmountBaseUnit

        if (sellAssetBalance?.balance && sellAmountBaseUnit) {
          const balanceBigInt = BigInt(sellAssetBalance.balance)
          const amountBigInt = BigInt(sellAmountBaseUnit)

          if (amountBigInt > balanceBigInt) {
            if (!isCurrentSession()) return
            actorRef.send({ type: 'QUOTE_ERROR', error: 'Insufficient balance', sessionId })
            return
          }
        }

        const slippageDecimal = toSlippageDecimal(context.slippage)
        if (slippageDecimal === undefined) {
          if (!isCurrentSession()) return
          actorRef.send({ type: 'QUOTE_ERROR', error: 'Check your slippage setting', sessionId })
          return
        }

        const amountBaseUnit = isExactOutput
          ? context.buyAmountBaseUnit
          : context.sellAmountBaseUnit

        if (!rateToUse || !amountBaseUnit) {
          if (!isCurrentSession()) return
          actorRef.send({
            type: 'QUOTE_ERROR',
            error: 'Could not build a quote — please try again',
            sessionId,
          })
          return
        }

        if (!sendAddress) {
          if (!isCurrentSession()) return
          actorRef.send({
            type: 'QUOTE_ERROR',
            error: context.isDepositFlow ? 'Enter a refund address' : 'No wallet connected',
            sessionId,
          })
          return
        }

        if (!receiveAddress) {
          if (!isCurrentSession()) return
          actorRef.send({ type: 'QUOTE_ERROR', error: 'Enter a receive address', sessionId })
          return
        }

        const response = await apiClient.getQuote({
          sellAssetId: context.sellAsset.assetId,
          buyAssetId: context.buyAsset.assetId,
          ...(isExactOutput
            ? { buyAmountCryptoBaseUnit: amountBaseUnit }
            : { sellAmountCryptoBaseUnit: amountBaseUnit }),
          sendAddress,
          receiveAddress,
          swapperName: rateToUse.swapperName,
          slippageTolerancePercentageDecimal: slippageDecimal,
        })

        if (!isCurrentSession()) return
        actorRef.send({ type: 'QUOTE_SUCCESS', quote: response, sessionId })
      } catch (error) {
        if (!isCurrentSession()) return
        if (error instanceof ApiError) {
          actorRef.send({
            type: 'QUOTE_ERROR',
            error: error.message,
            code: error.code,
            details: error.details,
            sessionId,
          })
        } else {
          actorRef.send({
            type: 'QUOTE_ERROR',
            error: error instanceof Error ? error.message : 'Failed to get quote',
            sessionId,
          })
        }
      } finally {
        if (activeSessionRef.current === sessionId) {
          activeSessionRef.current = null
        }
      }
    }

    fetchQuote()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stateValue and sessionId are the sole triggers; the rest are read from the render that entered quoting
  }, [stateValue, context.sessionId])
}
