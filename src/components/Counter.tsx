import { useState } from 'react'
import { useBrand } from '../context/BrandContext'
import s from './Counter.module.css'

interface CounterProps {
  value: number
  onChange: (next: number) => void
  disabled?: boolean
}

/** Barra de contagem ao alcance do polegar, a mesma no solo e na mesa. */
export function Counter({ value, onChange, disabled }: CounterProps) {
  const { brand } = useBrand()
  const [draft, setDraft] = useState<string | null>(null)
  const one = brand.item.unitGender === 'o' ? 'um' : 'uma'

  const commit = () => {
    if (draft !== null && draft !== '') onChange(Math.min(999, Number(draft)))
    setDraft(null)
  }

  return (
    <div className={s.bar} role="group" aria-label={`Contar ${brand.item.plural}`}>
      <button
        type="button"
        className={s.small}
        onClick={() => onChange(value - 1)}
        disabled={disabled || value === 0}
        aria-label={`Tirar ${one} ${brand.item.singular}`}
      >
        −
      </button>
      <input
        className={s.value}
        inputMode="numeric"
        aria-label={`Total de ${brand.item.plural}`}
        value={draft ?? String(value)}
        disabled={disabled}
        onFocus={e => e.currentTarget.select()}
        onChange={e => setDraft(e.target.value.replace(/\D/g, '').slice(0, 3))}
        onBlur={commit}
        onKeyDown={e => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') setDraft(null)
        }}
      />
      <button
        type="button"
        className={s.main}
        onClick={() => onChange(Math.min(999, value + 1))}
        disabled={disabled}
      >
        Comi mais {one}
      </button>
      {[2, 3].map(n => (
        <button
          key={n}
          type="button"
          className={s.small}
          onClick={() => onChange(Math.min(999, value + n))}
          disabled={disabled}
          aria-label={`Somar ${n} ${brand.item.plural}`}
        >
          +{n}
        </button>
      ))}
    </div>
  )
}
