import { useEffect, useRef, type KeyboardEvent } from 'react'
import type { ProjectLifecycleDialog } from './useHydraulicProjectLifecycle'

export function useProjectDialogFocus(mode: ProjectLifecycleDialog, busy: boolean, onClose: () => void) {
  const dialogRef = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!mode) return
    const previous = document.activeElement
    const target = mode === 'new' || mode === 'first-save' ? 'input'
      : mode === 'welcome' ? '.project-continue-canvas'
      : '.project-dialog-buttons button, .project-start-dialog > .button.primary'
    dialogRef.current?.querySelector<HTMLElement>(target)?.focus()
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  }, [mode])

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    // Editor shortcuts must not act on figures behind this window.
    event.stopPropagation()
    if (event.key === 'Escape' && !busy) {
      event.preventDefault()
      onClose()
    }
    if (event.key !== 'Tab') return
    const focusable = [...event.currentTarget.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
    )]
    const first = focusable[0]
    const last = focusable.at(-1)
    if (!first) event.preventDefault()
    else if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }
  return { dialogRef, onKeyDown }
}
