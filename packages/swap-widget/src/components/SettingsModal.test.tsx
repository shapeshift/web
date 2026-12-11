import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { SwapMachineCtx } from '../machines/SwapMachineContext'
import { SettingsModal } from './SettingsModal'

afterEach(cleanup)

const ConnectedSettings = ({ onChange }: { onChange: (value: string) => void }) => {
  const actorRef = SwapMachineCtx.useActorRef()
  const [isOpen, setIsOpen] = useState(true)
  return (
    <>
      <button onClick={() => setIsOpen(true)}>Open settings</button>
      <SettingsModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onSlippageChange={slippage => {
          onChange(slippage)
          actorRef.send({ type: 'SET_SLIPPAGE', slippage })
        }}
      />
    </>
  )
}

const renderSettings = () => {
  const onSlippageChange = vi.fn()
  render(
    <SwapMachineCtx.Provider options={{ input: { slippage: '0.5' } }}>
      <ConnectedSettings onChange={onSlippageChange} />
    </SwapMachineCtx.Provider>,
  )
  const input = screen.getByPlaceholderText('Custom')
  fireEvent.focus(input)
  return { input, onSlippageChange }
}

describe('SettingsModal custom slippage', () => {
  it.each(['0', '51', '.'])(
    'explains why %s is rejected and restores the applied setting on blur',
    value => {
      const { input, onSlippageChange } = renderSettings()
      fireEvent.change(input, { target: { value } })

      expect(onSlippageChange).not.toHaveBeenCalled()
      expect(screen.getByRole('alert').textContent).toContain('The current setting is 0.5%.')
      expect(input.getAttribute('aria-invalid')).toBe('true')
      fireEvent.blur(input)
      expect((input as HTMLInputElement).value).toBe('0.5')
      expect(screen.queryByRole('alert')).toBeNull()
    },
  )

  it('lets the custom field become empty while editing', () => {
    const { input, onSlippageChange } = renderSettings()
    fireEvent.change(input, { target: { value: '' } })
    expect((input as HTMLInputElement).value).toBe('')
    expect(onSlippageChange).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toBeTruthy()
  })

  it.each(['0.01', '50'])('applies valid custom slippage %s', value => {
    const { input, onSlippageChange } = renderSettings()
    fireEvent.change(input, { target: { value } })
    expect(onSlippageChange).toHaveBeenCalledWith(value)
    expect(screen.queryByRole('alert')).toBeNull()
    fireEvent.blur(input)
    expect((input as HTMLInputElement).value).toBe(value)
  })

  it('clears an invalid draft when a preset is selected', () => {
    const { input, onSlippageChange } = renderSettings()
    fireEvent.change(input, { target: { value: '51' } })
    fireEvent.click(screen.getByRole('button', { name: '0.1%', exact: true }))
    expect(onSlippageChange).toHaveBeenCalledWith('0.1')
    expect(screen.queryByRole('alert')).toBeNull()
    expect((input as HTMLInputElement).value).toBe('')
  })

  it('discards an invalid draft when closed with Escape and reopened', () => {
    const { input, onSlippageChange } = renderSettings()
    fireEvent.change(input, { target: { value: '51' } })
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Open settings' }))
    expect(screen.queryByRole('alert')).toBeNull()
    fireEvent.focus(screen.getByPlaceholderText('Custom'))
    expect((screen.getByPlaceholderText('Custom') as HTMLInputElement).value).toBe('0.5')
    expect(onSlippageChange).not.toHaveBeenCalled()
  })
})
