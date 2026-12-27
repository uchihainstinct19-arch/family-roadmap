import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

const ToastContext = createContext<(text: string) => void>(() => {})
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [text, setText] = useState('')
  const [on, setOn] = useState(false)
  const timer = useRef<number>(undefined)
  const show = useCallback((t: string) => {
    clearTimeout(timer.current)
    setText(t)
    setOn(true)
    timer.current = window.setTimeout(() => setOn(false), Math.max(2600, t.length * 70))
  }, [])
  return (
    <ToastContext value={show}>
      {children}
      <div className={`toast ${on ? 'on' : ''}`} role="status">{text}</div>
    </ToastContext>
  )
}
