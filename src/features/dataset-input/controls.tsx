import type { ReactNode } from 'react'
import { field } from './tool-layout'

/** Typed number, decimal comma allowed: undefined when empty, NaN when invalid. */
export const num = (s: string) => (s.trim() === '' ? undefined : Number(s.trim().replace(',', '.')))

/** Runs a computation from typed fields: null while something required is missing, an Error when invalid. */
export function attempt<T>(fields: string[], fn: () => T | null): T | Error | null {
  if (fields.some((s) => Number.isNaN(num(s)) || num(s) === Infinity || num(s) === -Infinity)) return new Error('Use apenas números nos campos')
  try {
    return fn()
  } catch (e) {
    return e as Error
  }
}

export function NumField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="flex flex-col gap-1 font-medium">
      {label}
      <input className={field} inputMode="decimal" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

export function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <label className="flex flex-col gap-1 font-medium">
      {label}
      <select className={`${field} w-auto`} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, text]) => (
          <option key={v} value={v}>{text}</option>
        ))}
      </select>
    </label>
  )
}

export const CONFIDENCE: [string, string][] = [['0.9', '90%'], ['0.95', '95%'], ['0.99', '99%']]

export function ErrorNote({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{children}</p>
}
