'use client'
import { useLayoutEffect } from 'react'
import { enterPage } from '../lib/motion/entry'
import { startAtTop } from '../lib/scroll'

let first = true
// The page that is at its start although its main part has not arrived.
let placed = ''

// For the shape of a page whose main part loads later. The visitor can scroll in the meantime, so
// Entered must not lead back to the start then.
export function Arrived() {
  useLayoutEffect(() => {
    if (first) return
    startAtTop()
    placed = location.pathname
  }, [])
  return null
}

// The last element of every page. Starts the entry motion once the page is in the document.
export function Entered() {
  useLayoutEffect(() => {
    enterPage(first)
    // After following a link, keyboards and screen readers continue at the new page, and it
    // opens at its start.
    if (!first) {
      document.querySelector('main')?.focus({ preventScroll: true })
      if (placed !== location.pathname) startAtTop()
    }
    placed = ''
    first = false
  }, [])
  return null
}
