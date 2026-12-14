import './SettingsModal.css'

import { useCallback, useEffect, useId, useState } from 'react'

import { SwapMachineCtx } from '../machines/SwapMachineContext'

const SLIPPAGE_PRESETS = [0.1, 0.5, 1]
const MAX_SLIPPAGE = 50
const LOW_SLIPPAGE = 0.05
const HIGH_SLIPPAGE = 1

const normalizeSlippage = (draft: string | null) => {
  if (!draft || !/\d/.test(draft)) return
  return draft.replace(/^\./, '0.').replace(/\.$/, '')
}

const ErrorIcon = () => (
  <svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
    <circle cx='12' cy='12' r='10' />
    <path d='M12 8v4M12 16h.01' />
  </svg>
)

const WarningIcon = () => (
  <svg width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'>
    <path d='M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01' />
  </svg>
)

const useLockBodyScroll = () => {
  useEffect(() => {
    const originalOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = originalOverflow
    }
  }, [])
}

type SettingsModalProps = {
  isCustomSlippage: boolean
  onClose: () => void
  onSlippageChange: (slippage: string, isCustom: boolean) => void
}

export const SettingsModal = ({
  isCustomSlippage,
  onClose,
  onSlippageChange,
}: SettingsModalProps) => {
  const slippage = SwapMachineCtx.useSelector(s => s.context.slippage)
  useLockBodyScroll()
  const [draftSlippage, setDraftSlippage] = useState(() =>
    isCustomSlippage || !SLIPPAGE_PRESETS.includes(Number(slippage)) ? slippage : null,
  )
  const [selectedPreset, setSelectedPreset] = useState(() => Number(slippage))
  const isCustom = draftSlippage !== null
  const isCustomInvalid = isCustom && Number(draftSlippage) > MAX_SLIPPAGE
  const customSlippage = isCustomInvalid ? undefined : normalizeSlippage(draftSlippage)
  const warningSlippage = isCustom ? Number(customSlippage) : selectedPreset
  const isHighSlippage = warningSlippage > HIGH_SLIPPAGE
  const isLowSlippage = warningSlippage < LOW_SLIPPAGE
  const validationErrorId = useId()

  const handlePresetClick = useCallback((preset: number) => {
    setSelectedPreset(preset)
    setDraftSlippage(null)
  }, [])

  const handleCustomChange = useCallback((value: string) => {
    const sanitized = value.replace(/[^0-9.]/g, '')
    const parts = sanitized.split('.')
    const formatted = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : sanitized

    setDraftSlippage(formatted)
  }, [])

  const handleClose = useCallback(() => {
    if (!isCustom) onSlippageChange(String(selectedPreset), false)
    else if (customSlippage !== undefined) onSlippageChange(customSlippage, true)
    onClose()
  }, [isCustom, selectedPreset, customSlippage, onSlippageChange, onClose])

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) {
        handleClose()
      }
    },
    [handleClose],
  )

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      className='ssw-modal-backdrop'
      onClick={handleBackdropClick}
      onKeyDown={e => e.key === 'Escape' && handleClose()}
      role='dialog'
      aria-modal='true'
      aria-labelledby='settings-modal-title'
    >
      <div className='ssw-settings-modal'>
        <div className='ssw-modal-header'>
          <h2 id='settings-modal-title' className='ssw-modal-title'>
            Settings
          </h2>
          <button className='ssw-modal-close' onClick={handleClose} type='button'>
            <svg
              width='20'
              height='20'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2'
            >
              <path d='M18 6L6 18M6 6l12 12' />
            </svg>
          </button>
        </div>

        <div className='ssw-settings-content'>
          <div className='ssw-settings-section'>
            <div className='ssw-settings-label'>
              <span>Slippage Tolerance</span>
              <button
                className='ssw-info-btn'
                type='button'
                title="Maximum price difference you're willing to accept"
              >
                <svg
                  width='14'
                  height='14'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                >
                  <circle cx='12' cy='12' r='10' />
                  <path d='M12 16v-4M12 8h.01' />
                </svg>
              </button>
            </div>

            <div className='ssw-slippage-options'>
              {SLIPPAGE_PRESETS.map(preset => (
                <button
                  key={preset}
                  className={`ssw-slippage-btn ${
                    !isCustom && selectedPreset === preset ? 'ssw-selected' : ''
                  }`}
                  onClick={() => handlePresetClick(preset)}
                  type='button'
                >
                  {preset}%
                </button>
              ))}
              <div className={`ssw-slippage-custom ${isCustom ? 'ssw-selected' : ''}`}>
                <input
                  type='text'
                  placeholder='Custom'
                  aria-label='Custom slippage'
                  aria-invalid={isCustomInvalid}
                  aria-describedby={isCustomInvalid ? validationErrorId : undefined}
                  value={draftSlippage ?? ''}
                  onChange={e => handleCustomChange(e.target.value)}
                  onFocus={() => setDraftSlippage(draftSlippage ?? '')}
                  onKeyDown={e => e.key === 'Enter' && handleClose()}
                />
                <span className='ssw-slippage-suffix'>%</span>
              </div>
            </div>

            {isCustomInvalid && (
              <div id={validationErrorId} className='ssw-slippage-warning ssw-error' role='alert'>
                <ErrorIcon />
                <span>
                  Slippage can't be more than {MAX_SLIPPAGE}%. The current setting is {slippage}%.
                </span>
              </div>
            )}

            {isHighSlippage && (
              <div className='ssw-slippage-warning'>
                <WarningIcon />
                <span>High slippage. Your swap could fill at a worse price than quoted.</span>
              </div>
            )}

            {isLowSlippage && (
              <div className='ssw-slippage-warning'>
                <WarningIcon />
                <span>Low slippage. Your swap may fail if the price moves.</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
