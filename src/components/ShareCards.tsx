import type { ReactNode, RefObject } from 'react'
import type { PodiumAward, RankedParticipant, Room, TableSummary } from '../types'
import { formatBRL } from '../utils'
import { useBrand } from '../context/BrandContext'
import { AvatarImg } from './AvatarImg'
import { PodiumStage } from './PodiumStage'
import s from './ShareCards.module.css'

interface ShareCardsProps {
  room: Room
  ranking: RankedParticipant[]
  summary: TableSummary
  awards: PodiumAward[]
  podiumRef: RefObject<HTMLDivElement>
  rankingRef: RefObject<HTMLDivElement>
}

/** Os dois cartões que viram imagem para o WhatsApp. Ficam fora da tela. */
export function ShareCards({ room, ranking, summary, awards, podiumRef, rankingRef }: ShareCardsProps) {
  const { brand, estab, formatUnits } = useBrand()
  const won = summary.lucroMesa >= 0

  const signature: ReactNode = (
    <footer className={s.signature}>
      <b>{brand.appName}</b>
      <span>{brand.appUrl.replace(/^https?:\/\/|\/$/g, '')}</span>
      {brand.footer.showDevCredits && <span>por {brand.footer.devName}</span>}
    </footer>
  )

  return (
    <div className={s.offstage} aria-hidden="true">
      <div ref={podiumRef} className={`${s.card} ${s.podium}`}>
        <h2>{room.name}</h2>
        <PodiumStage ranking={ranking} step={5} still />
        <p className={s.verdict}>
          {won ? (
            <>
              A mesa deu <b>{formatBRL(summary.lucroMesa)}</b> de prejuízo pr{estab}.
            </>
          ) : (
            <>
              Dessa vez {estab} ganhou <b>{formatBRL(-summary.lucroMesa)}</b>.
            </>
          )}
        </p>
        <ul className={s.awards}>
          {awards.slice(0, 3).map(aw => (
            <li key={aw.title}>
              <b>{aw.title}:</b> {aw.recipientName}
            </li>
          ))}
        </ul>
        {signature}
      </div>

      <div ref={rankingRef} className={`${s.card} ${s.full}`}>
        <div className={s.sheet}>
          <h2>{room.name}</h2>
          <p>
            {formatUnits(summary.totalFatias)} na mesa, rodízio de {formatBRL(room.valorRodizio)}
          </p>
          <ol>
            {ranking.map(p => {
              const lucro = p.calculation.lucro ?? 0
              return (
                <li key={p.id}>
                  <span className={s.rank}>{p.rank}</span>
                  <AvatarImg avatarId={p.emoji} alt="" className={s.avatar} />
                  <span className={s.name}>{p.name}</span>
                  <span className={s.count}>{p.fatias}</span>
                  <span className={lucro >= 0 ? s.good : s.bad}>
                    {lucro < 0 ? '−' : '+'}
                    {formatBRL(Math.abs(lucro))}
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
        {signature}
      </div>
    </div>
  )
}
