import type { RankedParticipant } from '../types'
import { useBrand } from '../context/BrandContext'
import { AvatarImg } from './AvatarImg'
import s from './PodiumStage.module.css'

interface PodiumStageProps {
  ranking: RankedParticipant[]
  /** 1 revela o 3º, 2 o 2º, 3 é o suspense, 4 revela o campeão. */
  step: number
  still?: boolean
}

const PLACES = [
  { place: 2, boxes: 3, shownAt: 2 },
  { place: 1, boxes: 5, shownAt: 4 },
  { place: 3, boxes: 2, shownAt: 1 },
]

/** O pódio é feito de caixas de pizza empilhadas. */
export function PodiumStage({ ranking, step, still }: PodiumStageProps) {
  const { formatUnits } = useBrand()
  return (
    <ol className={`${s.stage} ${still ? s.still : ''}`} data-suspense={step === 3}>
      {PLACES.map(({ place, boxes, shownAt }) => {
        const person = ranking[place - 1]
        if (!person) return null
        const shown = step >= shownAt
        return (
          <li key={place} className={s.column} data-place={place} data-shown={shown}>
            <div className={s.person}>
              {shown ? (
                <>
                  <AvatarImg avatarId={person.emoji} alt="" className={s.avatar} />
                  <span className={s.name}>{person.name}</span>
                  <span className={s.score}>{formatUnits(person.fatias)}</span>
                </>
              ) : (
                <span className={s.mystery} aria-label="Ainda não revelado">
                  ?
                </span>
              )}
            </div>
            <div className={s.boxes} aria-hidden="true">
              {Array.from({ length: boxes }, (_, i) => (
                <span key={i} />
              ))}
              <b>{place}</b>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
