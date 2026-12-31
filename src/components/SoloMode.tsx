import { useEffect, useRef, useState } from 'react'
import { calcular, formatBRL, headlineBRL } from '../utils'
import { useBrand } from '../context/BrandContext'
import { triggerHaptic } from '../utils/haptics'
import { playCrunchSound } from '../services/soundEffects'
import { loadSolo, saveSolo, type SoloState } from '../services/soloStorage'
import { Counter } from './Counter'
import { MoneyInput } from './Money'
import { Plate } from './Plate'
import { WholeCount } from './WholeCount'
import ui from './ui.module.css'
import s from './SoloMode.module.css'

export function SoloMode() {
  const {
    brand,
    estab,
    formatUnits,
    setUserFinancialStatus,
    setCascadeTotalFatias,
    setCascadeGroupSize,
  } = useBrand()
  const empty: SoloState = { valorRodizio: 0, fatias: 0, referencia: brand.item.defaultReferencePrice }
  const [state, setState] = useState<SoloState>(() => loadSolo(brand.id) ?? empty)
  const [undo, setUndo] = useState<SoloState | null>(null)
  const undoTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const calc = calcular(state, state.referencia)
  const goal = calc.fatiasParaEmpatar
  const paid = goal !== null && state.fatias >= goal
  const left = goal === null ? 0 : Math.max(0, goal - state.fatias)

  useEffect(() => saveSolo(brand.id, state), [brand.id, state])

  useEffect(() => {
    setUserFinancialStatus(state.valorRodizio > 0 && state.fatias > 0 ? calc.status : 'neutral')
    return () => setUserFinancialStatus('neutral')
  }, [state.valorRodizio, state.fatias, calc.status, setUserFinancialStatus])

  useEffect(() => {
    setCascadeTotalFatias(state.fatias)
    setCascadeGroupSize(1)
  }, [state.fatias, setCascadeTotalFatias, setCascadeGroupSize])

  useEffect(() => () => clearTimeout(undoTimer.current), [])

  const setFatias = (next: number) => {
    const fatias = Math.max(0, next)
    if (fatias > state.fatias) {
      playCrunchSound()
      const justPaid = goal !== null && state.fatias < goal && fatias >= goal
      triggerHaptic(justPaid ? 'success' : 'tap')
    } else if (fatias < state.fatias) {
      triggerHaptic('light')
    }
    setState({ ...state, fatias })
  }

  const reset = () => {
    setUndo(state)
    setState(empty)
    clearTimeout(undoTimer.current)
    undoTimer.current = setTimeout(() => setUndo(null), 8000)
  }

  let title = 'Esse rodízio vai se pagar?'
  let lead = `Diga quanto custou e marque cada ${brand.item.singular}.`
  if (goal !== null && paid) {
    const won = (calc.lucro ?? 0) >= 0.01
    title = won ? `${headlineBRL(calc.lucro ?? 0)} de lucro` : 'Empate exato'
    lead = won ? `Em cima d${estab}. Pode continuar.` : 'Daqui pra frente é só lucro.'
  } else if (goal !== null) {
    title = state.fatias === 0 ? `${formatUnits(goal)} e tá pago` : `Falta${left === 1 ? '' : 'm'} ${formatUnits(left)}`
    lead =
      state.fatias === 0
        ? `É o que você precisa comer pra valer os ${formatBRL(state.valorRodizio)}.`
        : `Por enquanto, ${estab} está ganhando ${formatBRL(Math.abs(calc.lucro ?? 0))}.`
  }

  return (
    <div className={s.solo}>
      <div className={s.price}>
        <label htmlFor="valor-rodizio">Paguei no rodízio</label>
        <span className={s.priceBox}>
          R$
          <MoneyInput
            id="valor-rodizio"
            value={state.valorRodizio}
            onChange={valorRodizio => setState({ ...state, valorRodizio })}
            placeholder="0,00"
          />
        </span>
      </div>

      <div className={s.head} aria-live="polite">
        <h1 className={`${ui.title} ${s.title}`} key={paid ? 'pago' : 'falta'}>
          {title}
        </h1>
        <p className={ui.lead}>{lead}</p>
      </div>

      <div className={s.plate}>
        <Plate goal={goal} eaten={state.fatias} onEat={() => setFatias(state.fatias + 1)} />
        <WholeCount eaten={state.fatias} />
      </div>

      <div className={s.counter}>
        <Counter value={state.fatias} onChange={setFatias} />
      </div>

      <section className={`${ui.paper} ${s.tab}`} aria-label="Conta">
        <dl className={s.lines}>
          <div>
            <dt>Você pagou</dt>
            <dd>{state.valorRodizio > 0 ? formatBRL(state.valorRodizio) : 'a preencher'}</dd>
          </div>
          <div>
            <dt>Comeu, a preço de cardápio</dt>
            <dd>{formatBRL(state.fatias * state.referencia)}</dd>
          </div>
          <div>
            <dt>Cada {brand.item.singular} saiu por</dt>
            <dd>{calc.porFatia !== null ? formatBRL(calc.porFatia) : 'ainda não dá'}</dd>
          </div>
          {calc.lucro !== null && (
            <div className={s.total}>
              <dt>{paid ? 'Seu lucro' : 'Falta comer'}</dt>
              <dd className={paid ? ui.good : ui.bad}>
                {headlineBRL(Math.abs(calc.lucro))}
              </dd>
            </div>
          )}
        </dl>
        <div className={s.foot}>
          <label htmlFor="referencia">
            {brand.item.singular.charAt(0).toUpperCase() + brand.item.singular.slice(1)} avuls{brand.item.unitGender} vale R$
          </label>
          <MoneyInput
            id="referencia"
            value={state.referencia}
            onChange={v => setState({ ...state, referencia: v > 0 ? v : brand.item.defaultReferencePrice })}
          />
          {undo ? (
            <button
              type="button"
              className={ui.ghost}
              onClick={() => {
                setState(undo)
                setUndo(null)
              }}
            >
              Desfazer
            </button>
          ) : (
            <button
              type="button"
              className={ui.ghost}
              onClick={reset}
              disabled={state.fatias === 0 && state.valorRodizio === 0}
            >
              Zerar
            </button>
          )}
        </div>
      </section>
    </div>
  )
}
