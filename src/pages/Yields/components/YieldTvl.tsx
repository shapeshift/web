import { Amount } from '@/components/Amount/Amount'
import { bnOrZero } from '@/lib/bignumber/bignumber'
import { selectUserCurrencyToUsdRate } from '@/state/slices/selectors'
import { useAppSelector } from '@/state/store'

type YieldTvlProps = {
  tvlUsd: string | null | undefined
}

export const YieldTvl = ({ tvlUsd }: YieldTvlProps) => {
  const userCurrencyToUsdRate = useAppSelector(selectUserCurrencyToUsdRate)

  if (!tvlUsd) return <>—</>

  return <Amount.Fiat value={bnOrZero(tvlUsd).times(userCurrencyToUsdRate).toFixed()} abbreviated />
}
