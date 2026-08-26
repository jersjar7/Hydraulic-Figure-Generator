import {
  useCallback,
  type KeyboardEvent,
} from 'react'

type Section<Key extends string> = {
  key: Key
}

export function useSectionTabNavigation<Key extends string>(
  sections: readonly Section<Key>[],
  onSectionChange: (section: Key) => void,
  columns = 1,
) {
  return useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
      let nextIndex = index

      if (event.key === 'ArrowRight') {
        nextIndex = (index + 1) % sections.length
      } else if (event.key === 'ArrowLeft') {
        nextIndex = (index - 1 + sections.length) % sections.length
      } else if (event.key === 'ArrowDown') {
        nextIndex = columns > 1
          ? (index + columns) % sections.length
          : (index + 1) % sections.length
      } else if (event.key === 'ArrowUp') {
        nextIndex = columns > 1
          ? (index - columns + sections.length) % sections.length
          : (index - 1 + sections.length) % sections.length
      } else if (event.key === 'Home') {
        nextIndex = 0
      } else if (event.key === 'End') {
        nextIndex = sections.length - 1
      } else {
        return
      }

      event.preventDefault()
      const nextSection = sections[nextIndex]
      if (!nextSection) return

      onSectionChange(nextSection.key)
      const tabs =
        event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
          '[role="tab"]',
        )
      tabs?.[nextIndex]?.focus()
    },
    [columns, onSectionChange, sections],
  )
}
