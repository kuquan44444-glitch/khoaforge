'use client'
import { setTheme, transitionAt, useMode } from '../lib/themes'

// The site's own "Day Night Sky" toggle (src/designs/sky-toggle.ts), scaled to the header:
// day sky with the sun on the left, night sky with the moon on the right.
// The new theme spreads from the toggle's centre.
export function ThemeToggle() {
  const mode = useMode()
  const next = mode === 'light' ? 'dark' : 'light'
  return (
    <button
      type="button"
      role="switch"
      aria-checked={mode === 'dark'}
      className="theme-toggle"
      data-do="switch"
      data-mode={mode}
      aria-label={next === 'dark' ? 'Chuyển sang giao diện tối' : 'Chuyển sang giao diện sáng'}
      title={next === 'dark' ? 'Giao diện tối' : 'Giao diện sáng'}
      onClick={(e) => {
        const box = e.currentTarget.getBoundingClientRect()
        transitionAt(box.left + box.width / 2, box.top + box.height / 2, next, () => setTheme(next))
      }}
    >
      <span className="sky" aria-hidden="true">
        <i className="stars">
          ✦<b>✦</b>
          <b>✦</b>
        </i>
        <i className="cloud" />
        <i className="cloud two" />
        <span className="orb">
          <em />
        </span>
      </span>
    </button>
  )
}
