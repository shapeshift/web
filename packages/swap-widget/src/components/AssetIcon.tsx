import type { Asset } from '../types'

type AssetIconProps = {
  asset: Asset
  placeholderColor?: string
}

export const AssetIcon = ({ asset, placeholderColor }: AssetIconProps) => {
  const [firstIcon, secondIcon] = asset.icons ?? []

  if (firstIcon && secondIcon) {
    return (
      <span className='ssw-token-icon ssw-pair-icon'>
        <img src={firstIcon} alt={asset.symbol} className='ssw-pair-icon-left' />
        <img src={secondIcon} alt='' className='ssw-pair-icon-right' />
      </span>
    )
  }

  const icon = asset.icon ?? firstIcon

  if (icon) return <img src={icon} alt={asset.symbol} className='ssw-token-icon' />

  return (
    <div
      className='ssw-token-icon-placeholder'
      style={placeholderColor ? { backgroundColor: placeholderColor } : undefined}
    >
      {asset.symbol.charAt(0)}
    </div>
  )
}
