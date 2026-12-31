import { useState } from 'react'
import { formatDecimal, parseBRL } from '../utils'

interface MoneyInputProps {
  id: string
  value: number
  onChange: (value: number) => void
  className?: string
  placeholder?: string
  autoFocus?: boolean
}

/** Campo em reais: aceita vírgula ou ponto e formata ao sair. */
export function MoneyInput({ value, onChange, ...rest }: MoneyInputProps) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <input
      {...rest}
      inputMode="decimal"
      autoComplete="off"
      enterKeyHint="done"
      value={draft ?? (value > 0 ? formatDecimal(value) : '')}
      onFocus={e => {
        setDraft(value > 0 ? formatDecimal(value) : '')
        const input = e.currentTarget
        requestAnimationFrame(() => input.select())
      }}
      onChange={e => {
        const text = e.target.value.replace(/[^\d.,]/g, '').slice(0, 9)
        setDraft(text)
        onChange(parseBRL(text))
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={e => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
    />
  )
}
