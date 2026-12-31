'use client'
import { useEffect, useEffectEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { isOutside, openDialog } from '../lib/dialog'

// The one large dialog of the page. A part that wants to use it renders <Modal>, and its content
// appears in there, so the content keeps the state of the part that opened it.
export function ModalHost() {
  return (
    <dialog
      id="modal"
      aria-label="KhoSkill"
      onClick={(e) => isOutside(e.currentTarget, e) && e.currentTarget.close()}
    />
  )
}
const host = () => document.querySelector<HTMLDialogElement>('#modal')!
interface ModalProps {
  label: string
  className?: string
  onClose: () => void
  children: ReactNode
}
export function Modal({ label, className = '', onClose, children }: ModalProps) {
  const closed = useEffectEvent(onClose)
  useEffect(() => {
    const dialog = host()
    dialog.className = className
    openDialog(dialog, label)
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    const listen = () => dialog.open || closed()
    dialog.addEventListener('close', listen)
    return () => {
      dialog.removeEventListener('close', listen)
      if (dialog.open) dialog.close()
      dialog.className = ''
    }
  }, [label, className])
  return createPortal(children, host())
}
export const closeModal = () => host().close()
