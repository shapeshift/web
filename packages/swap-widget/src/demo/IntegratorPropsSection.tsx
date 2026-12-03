import { useCallback, useState } from 'react'

import type { IntegratorConfig, IntegratorConfigState } from './useIntegratorConfig'
import { EMPTY_INTEGRATOR_CONFIG } from './useIntegratorConfig'

type LockToggleProps = {
  propName: string
  isLocked: boolean
  isDisabled?: boolean
  onToggle: (isLocked: boolean) => void
}

const LockToggle = ({ propName, isLocked, isDisabled, onToggle }: LockToggleProps) => {
  const isActive = isLocked && !isDisabled

  return (
    <button
      type='button'
      className={`demo-theme-btn demo-integrator-lock${isActive ? ' active' : ''}`}
      onClick={() => onToggle(!isLocked)}
      disabled={isDisabled}
      aria-pressed={isActive}
      aria-label={propName}
      title={propName}
    >
      <svg
        width='16'
        height='16'
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        strokeWidth='2'
      >
        <rect x='4' y='11' width='16' height='10' rx='2' />
        <path d={isActive ? 'M8 11V7a4 4 0 0 1 8 0v4' : 'M8 11V7a4 4 0 0 1 7.5-2'} />
      </svg>
    </button>
  )
}

type PropFieldProps = {
  propName: string
  value: string
  placeholder: string
  onChange: (value: string) => void
  lock?: LockConfig
}

type LockConfig = Omit<LockToggleProps, 'isDisabled'> & { requiresValue?: boolean }

const PropField = ({ propName, value, placeholder, onChange, lock }: PropFieldProps) => (
  <div className='demo-integrator-field'>
    <span className='demo-integrator-prop'>{propName}</span>
    <div className='demo-integrator-input-row'>
      <input
        type='text'
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className='demo-color-text demo-integrator-input'
        spellCheck={false}
        aria-label={propName}
      />
      {lock && <LockToggle {...lock} isDisabled={lock.requiresValue && !value.trim()} />}
    </div>
  </div>
)

type PropGroupProps = {
  title: string
  children: React.ReactNode
}

const PropGroup = ({ title, children }: PropGroupProps) => (
  <div className='demo-integrator-group'>
    <span className='demo-customizer-label demo-integrator-group-title'>{title}</span>
    {children}
  </div>
)

type IntegratorPropsSectionProps = {
  integrator: IntegratorConfigState
}

export const IntegratorPropsSection = ({ integrator }: IntegratorPropsSectionProps) => {
  const { config, applyConfig } = integrator
  const [draft, setDraft] = useState(config)

  const update = useCallback(
    <K extends keyof IntegratorConfig>(key: K, value: IntegratorConfig[K]) =>
      setDraft(current => ({ ...current, [key]: value })),
    [],
  )

  // Clearing a value also releases its lock, so a hidden lock can't come back with the next value
  const updateLockedValue = useCallback(
    (
      valueKey: 'buyAmountCryptoBaseUnit' | 'receiveAddress',
      lockKey: 'isBuyAmountLocked' | 'isReceiveAddressLocked',
      value: string,
    ) =>
      setDraft(current => ({
        ...current,
        [valueKey]: value,
        [lockKey]: current[lockKey] && Boolean(value.trim()),
      })),
    [],
  )

  const handleApply = useCallback(() => applyConfig(draft), [draft, applyConfig])

  const handleReset = useCallback(() => {
    setDraft(EMPTY_INTEGRATOR_CONFIG)
    applyConfig(EMPTY_INTEGRATOR_CONFIG)
  }, [applyConfig])

  return (
    <>
      <p className='demo-integrator-hint'>Defaults apply on mount, so Apply reloads the widget.</p>

      <div className='demo-integrator-groups'>
        <PropGroup title='Sell'>
          <PropField
            propName='defaultSellAsset'
            value={draft.sellAssetId}
            placeholder='Asset ID'
            onChange={value => update('sellAssetId', value)}
          />
        </PropGroup>

        <PropGroup title='Buy'>
          <PropField
            propName='defaultBuyAsset'
            value={draft.buyAssetId}
            placeholder='Asset ID'
            onChange={value => update('buyAssetId', value)}
            lock={{
              propName: 'isBuyAssetLocked',
              isLocked: draft.isBuyAssetLocked,
              onToggle: isLocked => update('isBuyAssetLocked', isLocked),
            }}
          />
          <PropField
            propName='defaultBuyAmountCryptoBaseUnit'
            value={draft.buyAmountCryptoBaseUnit}
            placeholder='Amount'
            onChange={value =>
              updateLockedValue('buyAmountCryptoBaseUnit', 'isBuyAmountLocked', value)
            }
            lock={{
              propName: 'isBuyAmountLocked',
              isLocked: draft.isBuyAmountLocked,
              onToggle: isLocked => update('isBuyAmountLocked', isLocked),
              requiresValue: true,
            }}
          />
        </PropGroup>

        <PropGroup title='Receive'>
          <PropField
            propName='defaultReceiveAddress'
            value={draft.receiveAddress}
            placeholder='Address'
            onChange={value => updateLockedValue('receiveAddress', 'isReceiveAddressLocked', value)}
            lock={{
              propName: 'isReceiveAddressLocked',
              isLocked: draft.isReceiveAddressLocked,
              onToggle: isLocked => update('isReceiveAddressLocked', isLocked),
              requiresValue: true,
            }}
          />
        </PropGroup>
      </div>

      <div className='demo-theme-toggle demo-integrator-actions'>
        <button className='demo-theme-btn active' onClick={handleApply} type='button'>
          Apply
        </button>
        <button className='demo-theme-btn' onClick={handleReset} type='button'>
          Reset
        </button>
      </div>
    </>
  )
}
