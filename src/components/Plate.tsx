import { useId, useMemo, type ReactNode } from 'react'
import { useBrand } from '../context/BrandContext'
import { platePieces, wedgePath } from '../plateGeometry'
import s from './Plate.module.css'

const C = 200
const GOLDEN = 2.399963

// Recheio em posições fixas: a pizza é sempre a mesma, só muda o corte.
const PEPPERONI = Array.from({ length: 15 }, (_, i) => {
  const r = 128 * Math.sqrt((i + 0.6) / 15)
  const a = i * GOLDEN + 0.5
  return { x: C + r * Math.cos(a), y: C + r * Math.sin(a), r: 15 + ((i * 7) % 4) }
})
const OLIVES = Array.from({ length: 9 }, (_, i) => {
  const r = 134 * Math.sqrt((i + 0.35) / 9)
  const a = i * GOLDEN + 2.1
  return { x: C + r * Math.cos(a), y: C + r * Math.sin(a) }
})
const BASIL = Array.from({ length: 7 }, (_, i) => {
  const r = 116 * Math.sqrt((i + 0.5) / 7)
  const a = i * GOLDEN + 4.4
  return { x: C + r * Math.cos(a), y: C + r * Math.sin(a), turn: (i * 67) % 360 }
})
const BUBBLES = Array.from({ length: 22 }, (_, i) => {
  const a = (i / 22) * Math.PI * 2 + (i % 3) * 0.06
  return { x: C + 159 * Math.cos(a), y: C + 159 * Math.sin(a), r: 3 + ((i * 5) % 5) }
})

function PizzaArt() {
  return (
    <>
      <circle cx={C} cy={C} r="169" fill="#B8651F" />
      <circle cx={C} cy={C} r="166" fill="#E9A24C" />
      {BUBBLES.map((b, i) => (
        <circle key={i} cx={b.x} cy={b.y} r={b.r} fill={i % 3 ? '#F4BC6D' : '#A9591B'} />
      ))}
      <circle cx={C} cy={C} r="150" fill="#B3301A" />
      <path
        fill="#FFC94A"
        d="M200 54c30-3 52 9 76 22s44 32 55 58 17 50 13 78-17 52-36 74-44 37-72 45-58 6-85-3-51-24-68-47-27-50-27-79 8-57 25-81 37-41 62-52 36-13 57-15Z"
      />
      <path
        fill="#FFE08A"
        d="M150 92c16-9 34-6 30 5s-22 7-34 15-22 8-21-2 12-12 25-18ZM262 176c12-3 24 6 18 16s-18 2-27 6-16-2-13-10 12-10 22-12ZM138 246c12 2 14 14 5 20s-22 2-25-7 8-15 20-13ZM232 296c14-8 30-4 28 6s-18 8-28 12-18 0-16-7 9-7 16-11Z"
      />
      {PEPPERONI.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r={p.r} fill="#8F1F18" />
          <circle cx={p.x - 0.8} cy={p.y - 1.4} r={p.r - 2.2} fill="#C9382A" />
          <circle cx={p.x - 5} cy={p.y - 5} r="2.4" fill="#E2705C" />
          <circle cx={p.x + 4} cy={p.y + 3} r="1.8" fill="#8F1F18" />
        </g>
      ))}
      {OLIVES.map((o, i) => (
        <circle key={i} cx={o.x} cy={o.y} r="5.6" fill="none" stroke="#2B1D22" strokeWidth="4.6" />
      ))}
      {BASIL.map((b, i) => (
        <g key={i} transform={`translate(${b.x} ${b.y}) rotate(${b.turn})`}>
          <path d="M-13 0C-6-9 7-9 14 0 7 9-6 9-13 0Z" fill="#2E7D3B" />
          <path d="M-10 0H11" stroke="#8CC26B" strokeWidth="1.4" />
        </g>
      ))}
    </>
  )
}

interface PlateProps {
  /** Quantas unidades pagam o rodízio. Nulo enquanto não há preço. */
  goal: number | null
  eaten: number
  /** Toque no prato: come mais uma. */
  onEat?: () => void
  /** Conteúdo no lugar da comida (avatar do lobby). */
  children?: ReactNode
  className?: string
}

/** O prato é o placar: a comida tem um pedaço para cada unidade que falta para o rodízio se pagar. */
export function Plate({ goal, eaten, onEat, children, className = '' }: PlateProps) {
  const { brand } = useBrand()
  const uid = useId().replace(/:/g, '')
  const isPizza = brand.item.emoji === '🍕'
  const { pieces, gone } = platePieces(goal, eaten)
  const paid = goal !== null && eaten >= goal
  const extras = paid ? Math.min(eaten - goal, 36) : 0

  const wedges = useMemo(
    () =>
      Array.from({ length: pieces }, (_, i) => {
        const mid = ((i + 0.5) / pieces) * Math.PI * 2 - Math.PI / 2
        return {
          d: wedgePath(i, pieces, C, C, 180),
          cover: wedgePath(i, pieces, C, C, 125),
          x: Math.cos(mid), y: Math.sin(mid),
        }
      }),
    [pieces]
  )

  const art = (
    <svg viewBox="0 0 400 400" className={s.svg} aria-hidden="true">
      <circle cx={C} cy="207" r="194" fill="rgb(0 0 0 / .22)" />
      <circle cx={C} cy={C} r="196" fill="var(--prato)" />
      <circle cx={C} cy={C} r="187" fill="none" stroke="var(--pago)" strokeWidth="3.5" />
      <circle cx={C} cy={C} r="180" fill="none" stroke="var(--pago)" strokeWidth="1.2" />
      <circle cx={C} cy={C} r="146" fill="rgb(43 20 24 / .045)" />
      <circle cx={C} cy="202" r="143" fill="var(--prato)" />

      {!children && goal !== null && (
        <g className={paid ? s.stampPaid : isPizza ? undefined : s.faint} style={{ transformOrigin: '200px 200px' }}>
          <text x={C} y="196" className={s.painted}>
            Tá
          </text>
          <text x={C} y="262" className={s.painted}>
            pago!
          </text>
        </g>
      )}

      {!children && isPizza && (
        <g className={s.food}>
          <defs>
            <g id={`${uid}art`}>
              <PizzaArt />
            </g>
            {wedges.map((w, i) => (
              <clipPath key={i} id={`${uid}w${i}`}>
                <path d={w.d} />
              </clipPath>
            ))}
          </defs>
          {/* Tampa a frase nos vãos entre as fatias que ainda estão no prato. */}
          {wedges.map((w, i) => (i < gone ? null : <path key={i} d={w.cover} fill="var(--prato)" />))}
          {wedges.map((w, i) => (
            <g
              key={`${pieces}-${i}`}
              className={`${s.piece} ${i < gone ? s.gone : ''}`}
              style={
                {
                  '--x': `${w.x * 1.5}px`,
                  '--y': `${w.y * 1.5}px`,
                  '--fx': `${w.x * 74}px`,
                  '--fy': `${w.y * 74}px`,
                } as React.CSSProperties
              }
            >
              <g clipPath={`url(#${uid}w${i})`}>
                <use href={`#${uid}art`} />
              </g>
            </g>
          ))}
        </g>
      )}

      {!children && !isPizza && (
        <g className={s.food}>
          {Array.from({ length: pieces }, (_, i) => {
            const r = 132 * Math.sqrt((i + 0.4) / pieces)
            const a = i * GOLDEN
            const x = C + r * Math.cos(a)
            const y = C + r * Math.sin(a)
            // Come de fora para dentro.
            const eatenPiece = pieces - 1 - i < gone
            return (
              <g
                key={`${pieces}-${i}`}
                className={`${s.piece} ${eatenPiece ? s.gone : ''}`}
                style={
                  {
                    '--x': '0px',
                    '--y': '0px',
                    '--fx': `${Math.cos(a) * 74}px`,
                    '--fy': `${Math.sin(a) * 74}px`,
                  } as React.CSSProperties
                }
              >
                <text
                  x={x}
                  y={y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={Math.min(76, 215 / Math.sqrt(pieces))}
                >
                  {brand.item.emoji}
                </text>
              </g>
            )
          })}
        </g>
      )}

      {/* Cada unidade além do empate vira uma marca de lucro na borda do prato. */}
      {!children &&
        Array.from({ length: extras }, (_, i) => (
          <g key={i} transform={`rotate(${i * 10} 200 200)`}>
            <path className={s.extra} d="M192 5.500h16l-8 20Z" />
          </g>
        ))}
    </svg>
  )

  return (
    <div className={`${s.plate} ${className}`}>
      {onEat ? (
        <button type="button" className={s.tap} onClick={onEat} tabIndex={-1} aria-hidden="true">
          {art}
        </button>
      ) : (
        art
      )}
      {children && <div className={s.center}>{children}</div>}
    </div>
  )
}

