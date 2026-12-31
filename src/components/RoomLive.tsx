import { useEffect, useMemo, useState } from 'react'
import { FaLink, FaQrcode } from 'react-icons/fa'
import type { Room } from '../types'
import {
  calculateRanking,
  calculateTableSummary,
  finishRoom,
  updateParticipantSlices,
} from '../services/roomService'
import { playCrunchSound } from '../services/soundEffects'
import { useBrand } from '../context/BrandContext'
import { calcular, formatBRL, headlineBRL } from '../utils'
import { triggerHaptic } from '../utils/haptics'
import { roomUrl } from '../utils/links'
import { useFlip } from '../hooks/useFlip'
import { AvatarImg } from './AvatarImg'
import { Counter } from './Counter'
import { LiveReactions } from './LiveReactions'
import { Modal } from './Modal'
import { Plate } from './Plate'
import { PodiumModal } from './PodiumModal'
import { QrCodeModal } from './QrCodeModal'
import ui from './ui.module.css'
import s from './RoomLive.module.css'

interface RoomLiveProps {
  room: Room
  currentParticipantId: string
  onLeaveRoom: () => void
}

function relativeTime(timestamp: number): string {
  const sec = Math.floor((Date.now() - timestamp) / 1000)
  if (sec < 15) return 'agora'
  if (sec < 60) return `há ${sec} s`
  const min = Math.floor(sec / 60)
  return min < 60 ? `há ${min} min` : 'mais cedo'
}

export function RoomLive({ room, currentParticipantId, onLeaveRoom }: RoomLiveProps) {
  const {
    brand,
    estab,
    formatUnits,
    setUserFinancialStatus,
    setCascadeTotalFatias,
    setCascadeGroupSize,
  } = useBrand()
  const finished = room.status === 'finished'
  const [showPodium, setShowPodium] = useState(finished)
  const [wasFinished, setWasFinished] = useState(finished)
  const [optimistic, setOptimistic] = useState<number | null>(null)
  const [dialog, setDialog] = useState<'qr' | 'finish' | 'leave' | null>(null)
  const [notice, setNotice] = useState('')

  // O pódio abre sozinho para todos quando a mesa é encerrada, e fecha se ela reabrir.
  if (finished !== wasFinished) {
    setWasFinished(finished)
    setShowPodium(finished)
  }

  const me = room.participants[currentParticipantId]
  const ranking = useMemo(() => calculateRanking(room), [room])
  const summary = useMemo(() => calculateTableSummary(room), [room])
  const serverFatias = me?.fatias ?? 0
  const myFatias = optimistic ?? serverFatias

  if (optimistic !== null && serverFatias === optimistic) setOptimistic(null)

  const calc = calcular(
    { valorRodizio: room.valorRodizio, fatias: myFatias },
    room.precoFatiaReferencia
  )
  const goal = calc.fatiasParaEmpatar ?? 1
  const paid = myFatias >= goal
  const won = (calc.lucro ?? 0) >= 0.01
  const left = Math.max(0, goal - myFatias)
  const myRank = ranking.find(p => p.id === currentParticipantId)?.rank ?? 1
  const leader = ranking[0]
  const scale = Math.max(goal + 1, leader?.fatias ?? 0)
  const listRef = useFlip<HTMLOListElement>(ranking.map(p => p.id).join())

  useEffect(() => {
    setUserFinancialStatus(myFatias > 0 ? calc.status : 'neutral')
    return () => setUserFinancialStatus('neutral')
  }, [calc.status, myFatias, setUserFinancialStatus])

  useEffect(() => {
    setCascadeTotalFatias(summary.totalFatias)
    setCascadeGroupSize(summary.participantesCount)
  }, [summary.totalFatias, summary.participantesCount, setCascadeTotalFatias, setCascadeGroupSize])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 2500)
    return () => clearTimeout(timer)
  }, [notice])

  const setFatias = async (next: number) => {
    const fatias = Math.max(0, next)
    if (!me || finished || fatias === myFatias) return
    if (fatias > myFatias) {
      playCrunchSound()
      triggerHaptic(myFatias < goal && fatias >= goal ? 'success' : 'tap')
    } else {
      triggerHaptic('light')
    }
    setOptimistic(fatias)
    try {
      await updateParticipantSlices({
        roomCode: room.code,
        participantId: currentParticipantId,
        fatias,
        participantName: me.name,
        participantEmoji: me.emoji,
        currentRoom: room,
      })
    } catch (err) {
      console.error('Erro ao atualizar fatias:', err)
      setOptimistic(null)
      setNotice('Não deu para salvar. Tente de novo.')
    }
  }

  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setNotice(done)
    } catch {
      setNotice(`Não deu para copiar. O código é ${room.code}`)
    }
  }

  const invite = async () => {
    const url = roomUrl(room.code)
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: room.name, text: `Senta na mesa "${room.name}"`, url })
        return
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return
      }
    }
    copy(url, 'Link copiado')
  }

  const latest = useMemo(
    () => Object.values(room.activities ?? {}).sort((a, b) => b.timestamp - a.timestamp)[0],
    [room.activities]
  )

  return (
    <div className={s.room}>
      <header className={s.head}>
        <div>
          <h1 className={s.name}>{room.name}</h1>
          <p>
            {summary.participantesCount} {summary.participantesCount === 1 ? 'pessoa' : 'pessoas'}, rodízio de{' '}
            {formatBRL(room.valorRodizio)}
          </p>
        </div>
        <div className={s.invite}>
          <button
            type="button"
            className={s.code}
            onClick={() => copy(room.code, 'Código copiado')}
            aria-label={`Copiar o código ${room.code}`}
          >
            {room.code}
          </button>
          <button type="button" className={s.icon} onClick={invite} aria-label="Convidar pelo link">
            <FaLink aria-hidden />
          </button>
          <button type="button" className={s.icon} onClick={() => setDialog('qr')} aria-label="Mostrar QR Code">
            <FaQrcode aria-hidden />
          </button>
        </div>
      </header>

      <section className={s.mine} aria-label="Seu prato">
        <div className={s.status} aria-live="polite">
          <p className={ui.title}>
            {paid
              ? won
                ? `${headlineBRL(calc.lucro ?? 0)} de lucro`
                : 'Empate exato'
              : `Falta${left === 1 ? '' : 'm'} ${formatUnits(left)}`}
          </p>
          <p className={ui.lead}>
            {paid
              ? `Você está em ${myRank}º na mesa.`
              : `Você está em ${myRank}º. ${estab.charAt(0).toUpperCase() + estab.slice(1)} ainda ganha ${formatBRL(Math.abs(calc.lucro ?? 0))}.`}
          </p>
        </div>
        <Plate
          goal={goal}
          eaten={myFatias}
          onEat={finished ? undefined : () => setFatias(myFatias + 1)}
          className={s.plate}
        />
      </section>

      <div className={s.counter}>
        {finished ? (
          <button type="button" className={ui.primary} onClick={() => setShowPodium(true)}>
            Ver o pódio
          </button>
        ) : (
          <Counter value={myFatias} onChange={setFatias} />
        )}
      </div>

      <section className={`${ui.paper} ${s.board}`} aria-labelledby="placar">
        <div className={s.boardHead}>
          <h2 id="placar" className={ui.paperTitle}>
            Placar da mesa
          </h2>
          <p className={s.legend}>
            <span aria-hidden="true" /> se paga em {goal}
          </p>
        </div>

        <ol
          ref={listRef}
          className={s.list}
          style={{ '--goal': `${(goal / scale) * 100}%`, '--unit': `${100 / scale}cqw` } as React.CSSProperties}
        >
          {ranking.map(p => {
            const fatias = p.id === currentParticipantId ? myFatias : p.fatias
            const done = fatias >= goal
            const lucro = calcular({ valorRodizio: room.valorRodizio, fatias }, room.precoFatiaReferencia).lucro ?? 0
            return (
              <li key={p.id} data-flip={p.id} className={s.row}>
                <span className={s.rank}>{p.rank}</span>
                <AvatarImg avatarId={p.emoji} alt="" className={s.avatar} />
                <span className={s.who}>
                  {p.name}
                  {p.id === currentParticipantId && <b>você</b>}
                  {p.online === false && p.id !== currentParticipantId && <small>saiu</small>}
                </span>
                <span className={s.count}>
                  {fatias}
                  <span className={ui.srOnly}> {brand.item.plural}</span>
                </span>
                <span className={s.track}>
                  <span
                    className={`${s.bar} ${done ? s.barPaid : ''}`}
                    style={{ transform: `scaleX(${fatias / scale})` }}
                  />
                </span>
                <span className={`${s.money} ${done ? ui.good : ui.bad}`}>
                  {lucro < 0 ? '−' : '+'}
                  {formatBRL(Math.abs(lucro))}
                </span>
              </li>
            )
          })}
        </ol>

        <p className={s.sum}>
          A mesa comeu <b>{formatUnits(summary.totalFatias)}</b>, média de{' '}
          {String(summary.mediaFatias).replace('.', ',')} por pessoa.{' '}
          {summary.lucroMesa >= 0 ? (
            <>
              E já passou {estab} em <b className={ui.good}>{formatBRL(summary.lucroMesa)}</b>.
            </>
          ) : (
            <>
              {estab.charAt(0).toUpperCase() + estab.slice(1)} ainda ganha{' '}
              <b className={ui.bad}>{formatBRL(-summary.lucroMesa)}</b>.
            </>
          )}
        </p>
      </section>

      <div className={s.side}>
        {latest && (
          <div className={s.news} key={latest.id} aria-live="polite">
            <AvatarImg avatarId={latest.participantEmoji} alt="" className={s.newsAvatar} />
            <p>
              <b>{latest.participantName}</b> {latest.text} <small>{relativeTime(latest.timestamp)}</small>
            </p>
          </div>
        )}
        <LiveReactions roomCode={room.code} senderName={me?.name || 'Amigo'} isFinished={finished} />
        <div className={s.actions}>
          {me?.isHost && !finished && (
            <button type="button" className={ui.secondary} onClick={() => setDialog('finish')}>
              Encerrar e ver o pódio
            </button>
          )}
          {!me?.isHost && !finished && <p>Quem abriu a mesa é quem encerra o rodízio.</p>}
          <button type="button" className={ui.ghost} onClick={() => setDialog('leave')}>
            Sair da mesa
          </button>
        </div>
      </div>

      <div className={s.notice} role="status">
        {notice && <span>{notice}</span>}
      </div>

      {showPodium && (
        <PodiumModal
          room={room}
          ranking={ranking}
          summary={summary}
          isHost={Boolean(me?.isHost)}
          onClose={() => setShowPodium(false)}
          onLeaveRoom={onLeaveRoom}
        />
      )}
      {dialog === 'qr' && (
        <QrCodeModal roomCode={room.code} roomName={room.name} onClose={() => setDialog(null)} />
      )}
      {dialog === 'finish' && (
        <Modal title="Encerrar o rodízio?" onClose={() => setDialog(null)}>
          <div className={ui.actions}>
            <p>A contagem trava e o pódio abre no celular de todo mundo. Você pode reabrir a mesa depois.</p>
            <button
              type="button"
              className={ui.primary}
              onClick={async () => {
                setDialog(null)
                try {
                  await finishRoom(room.code)
                } catch {
                  setNotice('Não deu para encerrar. Tente de novo.')
                }
              }}
            >
              Encerrar e ver o pódio
            </button>
          </div>
        </Modal>
      )}
      {dialog === 'leave' && (
        <Modal title="Sair da mesa?" onClose={() => setDialog(null)}>
          <div className={ui.actions}>
            <p>
              Seu lugar e suas {brand.item.plural} ficam guardados. Para voltar, use o código <b>{room.code}</b>.
            </p>
            <button type="button" className={ui.secondary} onClick={onLeaveRoom}>
              Sair da mesa
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
