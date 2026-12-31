import { useBrand } from '../context/BrandContext'
import { platePieces } from '../plateGeometry'
import s from './WholeCount.module.css'

const MAX_ICONS = 5

/** Quantas pizzas inteiras já foram, em desenho e em texto. */
export function WholeCount({ eaten, className = '' }: { eaten: number; className?: string }) {
  const { brand, formatWhole } = useBrand()
  const { size } = brand.item.whole
  const { whole, gone } = platePieces(eaten, size)
  const icons = whole > MAX_ICONS ? 1 : whole
  return (
    <p className={`${s.count} ${className}`}>
      <span className={s.icons} aria-hidden="true">
        {Array.from({ length: icons }, (_, i) => (
          <i key={i} />
        ))}
        {(gone > 0 || whole === 0) && <i key={`resto-${whole}`} style={{ '--part': `${(gone / size) * 100}%` } as React.CSSProperties} />}
      </span>
      {formatWhole(eaten)}
    </p>
  )
}
