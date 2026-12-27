import { createContext, useContext, type ReactNode } from 'react'

const StartContext = createContext<{ open(): void }>({ open() {} })
export const useStartDialog = () => useContext(StartContext)

export function StartDialogProvider({ children }: { children: ReactNode }) {
  return <StartContext value={{ open() {} }}>{children}</StartContext>
}
