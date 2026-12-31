import { useEffect, useRef, useState } from 'react'
import type { Room, RoomActivity } from '../types'
import { useBrand } from '../context/BrandContext'
import { describeEvent, isAnnounced, toneFor } from '../gameEvents'
import { playEventSound } from '../services/soundEffects'
import { triggerHaptic } from '../utils/haptics'
import { AvatarImg } from './AvatarImg'
import s from './Announcer.module.css'

const ON_SCREEN = 3200
const MAX_QUEUE = 3

/** Faixa que atravessa a tela nos grandes lances. Não bloqueia toques: o contador continua valendo. */
export function Announcer({ room, viewerId }: { room: Room; viewerId: string }) {
  const { brand } = useBrand()
  const [queue, setQueue] = useState<RoomActivity[]>([])
  // Comparar ids, e não horários: os relógios dos celulares não batem.
  const seen = useRef<Set<string> | null>(null)
  const current = queue[0]

  useEffect(() => {
    const all = Object.values(room.activities ?? {})
    if (!seen.current) {
      seen.current = new Set(all.map(a => a.id))
      return
    }
    const known = seen.current
    const fresh = all.filter(a => !known.has(a.id))
    if (fresh.length === 0) return
    fresh.forEach(a => known.add(a.id))
    const news = fresh.filter(a => isAnnounced(a, viewerId)).sort((a, b) => a.timestamp - b.timestamp)
    // Se a fila encher, o que está na tela fica e os lances mais antigos da espera caem.
    if (news.length > 0) {
       
      setQueue(old => [...old.slice(0, 1), ...[...old.slice(1), ...news].slice(-(MAX_QUEUE - Math.min(1, old.length)))])
    }
  }, [room.activities, viewerId])

  useEffect(() => {
    if (!current) return
    const tone = toneFor(current, viewerId)
    playEventSound(tone)
    triggerHaptic(tone === 'alerta' ? 'warning' : 'success')
    const timer = setTimeout(() => setQueue(old => old.slice(1)), ON_SCREEN)
    return () => clearTimeout(timer)
  }, [current, viewerId])

  const text = current && describeEvent(current, brand, viewerId)
  return (
    <div className={s.stage} role="status">
      {current && text && (
        <div key={current.id} className={s.band} data-tone={toneFor(current, viewerId)}>
          <div className={s.faces} aria-hidden="true">
            {current.participant2Emoji && (
              <AvatarImg avatarId={current.participant2Emoji} alt="" className={s.rival} />
            )}
            <AvatarImg avatarId={current.participantEmoji} alt="" className={s.actor} />
          </div>
          <p>
            <b>{text.title}</b>
            <span>{text.detail}</span>
          </p>
        </div>
      )}
    </div>
  )
}
