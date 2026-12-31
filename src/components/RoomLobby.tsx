import { useEffect, useState } from 'react'
import { createRoom, getRoom, joinRoom, resumeSeat } from '../services/roomService'
import { getRememberedSeat } from '../services/session'
import { isFirebaseConfigured } from '../services/firebase'
import { AVATARS, DEFAULT_GUEST_AVATAR, DEFAULT_HOST_AVATAR } from '../avatars'
import { useBrand } from '../context/BrandContext'
import type { Room } from '../types'
import { AvatarImg } from './AvatarImg'
import { FirebaseModal } from './FirebaseModal'
import { MoneyInput } from './Money'
import { Plate } from './Plate'
import ui from './ui.module.css'
import s from './RoomLobby.module.css'

interface RoomLobbyProps {
  initialCode?: string
  onRoomEntered: (room: Room, participantId: string) => void
}

const NO_ANSWER = 'O servidor não respondeu. Confira a internet do celular e tente de novo.'

export function RoomLobby({ initialCode = '', onRoomEntered }: RoomLobbyProps) {
  const { brand, formatUnits, setCascadeTotalFatias } = useBrand()
  const [joining, setJoining] = useState(Boolean(initialCode))
  const [showFirebase, setShowFirebase] = useState(false)
  const [name, setName] = useState('')
  const [tableName, setTableName] = useState('')
  const [price, setPrice] = useState(brand.item.defaultRodizioPrice)
  const [code, setCode] = useState(initialCode)
  const [avatar, setAvatar] = useState(initialCode ? DEFAULT_GUEST_AVATAR : DEFAULT_HOST_AVATAR)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [found, setFound] = useState<Room | null>(null)

  useEffect(() => setCascadeTotalFatias(0), [setCascadeTotalFatias])

  // Com o código completo, já mostra a mesa e os lugares para onde dá para voltar.
  useEffect(() => {
    if (!joining || code.length !== 5) return
    let current = true
    getRoom(code)
      .then(room => {
        if (!current) return
        setFound(room)
        setError(room ? null : 'Nenhuma mesa com esse código. Confira com quem abriu.')
      })
      .catch(() => current && setError(NO_ANSWER))
    return () => {
      current = false
      setFound(null)
    }
  }, [code, joining])

  const mine = found?.participants?.[getRememberedSeat(found.code) ?? '']
  // Quem está com a mesa aberta em outro aparelho não aparece: o lugar está ocupado.
  const openSeats = Object.values(found?.participants ?? {}).filter(p => p !== mine && p.online !== true)

  const enter = async (request: Promise<{ room: Room; participantId: string }>) => {
    setError(null)
    setLoading(true)
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(NO_ANSWER)), 15000)
      })
      const { room, participantId } = await Promise.race([request, timeout])
      onRoomEntered(room, participantId)
    } catch (err) {
      setError(err instanceof Error ? err.message : NO_ANSWER)
      setLoading(false)
    } finally {
      clearTimeout(timer)
    }
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    enter(
      joining
        ? joinRoom({ roomCode: code, participantName: name, emoji: avatar })
        : createRoom({
            hostName: name,
            emoji: avatar,
            roomName: tableName.trim() || `Mesa de ${name.trim()}`,
            valorRodizio: price > 0 ? price : brand.item.defaultRodizioPrice,
            precoFatiaReferencia: brand.item.defaultReferencePrice,
          })
    )
  }

  const switchTo = (join: boolean) => {
    setJoining(join)
    setError(null)
  }

  return (
    <div className={s.lobby}>
      <div className={s.head}>
        <h1 className={ui.title}>
          {initialCode && joining
            ? 'Guardaram seu lugar na mesa'
            : joining
              ? 'Puxe uma cadeira'
              : 'Quem come mais nessa mesa?'}
        </h1>
        <p className={ui.lead}>
          {joining
            ? 'Entre com o código, conte no seu celular e apareça no placar de todo mundo.'
            : 'Abra a mesa, mande o código e cada um conta no próprio celular. O placar é ao vivo.'}
        </p>
      </div>

      <Plate goal={null} eaten={0} className={s.plate}>
        <div className={s.seat}>
          <AvatarImg key={avatar} avatarId={avatar} className={s.seatImg} />
        </div>
      </Plate>

      <form className={`${ui.paper} ${s.form}`} onSubmit={submit}>
        <div className={s.switch} role="group" aria-label="Como participar">
          <button type="button" aria-pressed={!joining} onClick={() => switchTo(false)}>
            Abrir mesa
          </button>
          <button type="button" aria-pressed={joining} onClick={() => switchTo(true)}>
            Tenho um código
          </button>
        </div>

        {error && (
          <p className={ui.error} role="alert">
            {error}
          </p>
        )}

        {joining && (
          <div className={ui.field}>
            <label className={ui.label} htmlFor="codigo">
              Código da mesa
            </label>
            <input
              id="codigo"
              className={`${ui.input} ${s.code}`}
              value={code}
              onChange={e => setCode(e.target.value.replace(/[^a-z0-9]/gi, '').toUpperCase())}
              maxLength={5}
              autoCapitalize="characters"
              autoComplete="off"
              required
            />
          </div>
        )}

        {joining && found && (mine || openSeats.length > 0) && (
          <section className={s.back} aria-label={`Lugares em ${found.name}`}>
            {mine && (
              <>
                <p>
                  Você já tem lugar em <b>{found.name}</b>.
                </p>
                <button
                  type="button"
                  className={ui.primary}
                  disabled={loading}
                  onClick={() => enter(resumeSeat(found.code, mine.id))}
                >
                  Voltar como {mine.name}, com {formatUnits(mine.fatias)}
                </button>
              </>
            )}
            {openSeats.length > 0 && (
              <details open={!mine}>
                <summary>{mine ? 'Não sou eu' : 'Já estava nessa mesa? Toque em quem é você'}</summary>
                <ul className={s.seats}>
                  {openSeats.map(p => (
                    <li key={p.id}>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => enter(resumeSeat(found.code, p.id))}
                      >
                        <AvatarImg avatarId={p.emoji} alt="" />
                        <b>{p.name}</b>
                        <span>{formatUnits(p.fatias)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <p className={ui.label}>Primeira vez aqui? Escolha apelido e personagem.</p>
          </section>
        )}

        <div className={ui.field}>
          <label className={ui.label} htmlFor="apelido">
            Seu apelido
          </label>
          <input
            id="apelido"
            className={ui.input}
            value={name}
            onChange={e => setName(e.target.value)}
            maxLength={20}
            autoComplete="nickname"
            pattern=".*\S.*"
            title="Escreva um apelido"
            required
          />
        </div>

        {!joining && (
          <div className={s.pair}>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="preco-mesa">
                Rodízio por pessoa (R$)
              </label>
              <MoneyInput id="preco-mesa" className={ui.input} value={price} onChange={setPrice} />
            </div>
            <div className={ui.field}>
              <label className={ui.label} htmlFor="nome-mesa">
                Nome da mesa (opcional)
              </label>
              <input
                id="nome-mesa"
                className={ui.input}
                value={tableName}
                onChange={e => setTableName(e.target.value)}
                maxLength={30}
                autoComplete="off"
              />
            </div>
          </div>
        )}

        <fieldset className={s.avatars}>
          <legend className={ui.label}>Quem vai representar você</legend>
          <div className={s.grid}>
            {AVATARS.map(option => (
              <label key={option.id} title={option.name}>
                <input
                  type="radio"
                  name="avatar"
                  className={ui.srOnly}
                  checked={avatar === option.id}
                  onChange={() => setAvatar(option.id)}
                />
                <img src={option.src} alt={option.name} width="360" height="360" />
              </label>
            ))}
          </div>
        </fieldset>

        <button type="submit" className={ui.primary} disabled={loading}>
          {loading ? 'Arrumando a mesa…' : joining ? 'Sentar à mesa' : 'Abrir mesa'}
        </button>

        {!isFirebaseConfigured && (
          <p className={ui.hint}>
            Sem banco configurado, a mesa só funciona neste navegador.{' '}
            <button type="button" className={s.inline} onClick={() => setShowFirebase(true)}>
              Conectar outros celulares
            </button>
          </p>
        )}
      </form>

      {showFirebase && <FirebaseModal onClose={() => setShowFirebase(false)} />}
    </div>
  )
}
