import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

const ToastContext = createContext<(text: string) => void>(() => {})
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [text, setText] = useState('')
  const [on, setOn] = useState(false)
  const [count, setCount] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const timer = useRef<number>(undefined)
  const show = useCallback((t: string) => {
    clearTimeout(timer.current)
    setText(t)
    setOn(true)
    setCount(n => n + 1)
    timer.current = window.setTimeout(() => setOn(false), Math.max(2600, t.length * 70))
  }, [])
  // An open dialog covers the page, so the message is brought in front again each time, after any dialog that opens with it.
  useEffect(() => {
    if (!count) return
    box.current!.hidePopover()
    box.current!.showPopover()
  }, [count])
  return (
    <ToastContext value={show}>
      {children}
      <div ref={box} popover="manual" className={`toast ${on ? 'on' : ''}`} role="status">{text}</div>
    </ToastContext>
  )
}
