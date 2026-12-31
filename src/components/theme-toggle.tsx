'use client'
import { setTheme, transitionAt, useMode } from '../lib/themes'
import { Icon } from './icon'

// Sun/moon button in the header: light shows the moon (tap for dark), dark shows the sun.
// The new theme spreads from the button's centre, as the old lamp did from the bulb.
export function ThemeToggle() {
  const mode = useMode()
  const next = mode === 'light' ? 'dark' : 'light'
  return (
    <button
      type="button"
      className="ib theme-toggle"
      data-do="switch"
      data-mode={mode}
      aria-label={next === 'dark' ? 'Chuyển sang giao diện tối' : 'Chuyển sang giao diện sáng'}
      title={next === 'dark' ? 'Giao diện tối' : 'Giao diện sáng'}
      onClick={(e) => {
        const box = e.currentTarget.getBoundingClientRect()
        transitionAt(box.left + box.width / 2, box.top + box.height / 2, next, () => setTheme(next))
      }}
    >
      <span className="theme-toggle-icons" aria-hidden="true">
        <Icon name="sun" size={20} />
        <Icon name="moon" size={20} />
      </span>
    </button>
  )
}
