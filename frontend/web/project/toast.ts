import { ReactNode } from 'react'

export type ToastTheme = 'danger' | 'success' | 'warning'

export type ToastFn = (
  content: ReactNode,
  theme?: ToastTheme,
  expiry?: number,
  action?: { buttonText: string; onClick: () => void },
) => void

// Set by the mounted ToastMessages, so toasts can be raised from anywhere.
let showToast: ToastFn | null = null

export const setToastHandler = (handler: ToastFn | null) => {
  showToast = handler
}

export const toast: ToastFn = (...args) => showToast?.(...args)
