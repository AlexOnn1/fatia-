import { useEffect, useState } from 'react'
import type { Room } from '../types'
import { useBrand } from '../context/BrandContext'
import { subscribeToRoom, trackPresence } from '../services/roomService'
import { clearParticipantSession, getSavedParticipant } from '../services/session'
import { appPath } from '../utils/links'
import { RoomLive } from './RoomLive'
import { RoomLobby } from './RoomLobby'
import ui from './ui.module.css'

function invitedCode(): string {
  return (new URLSearchParams(window.location.search).get('sala') ?? '').trim().toUpperCase()
}

/** Decide entre voltar para a mesa em que a pessoa já está e mostrar o lobby. */
export function RoomMode() {
  const { setCascadeTotalFatias, setCascadeGroupSize } = useBrand()
  const [seat, setSeat] = useState(() => {
    const saved = getSavedParticipant()
    const invited = invitedCode()
    // Fechar e reabrir a própria mesa leva direto ao mesmo lugar.
    return saved && (!invited || invited === saved.roomCode) ? saved : null
  })
  const [room, setRoom] = useState<Room | null>(null)

  useEffect(() => {
    if (!seat) return
    return subscribeToRoom(seat.roomCode, next => {
      if (next?.participants?.[seat.participantId]) {
        setRoom(next)
        window.history.replaceState(null, '', appPath(seat.roomCode))
      } else {
        clearParticipantSession()
        setRoom(null)
        setSeat(null)
      }
    })
  }, [seat])

  // Só marca presença depois de confirmar que o lugar existe na sala.
  const seated = Boolean(seat && room)
  useEffect(() => {
    if (seat && seated) return trackPresence(seat.roomCode, seat.participantId)
  }, [seat, seated])

  const leave = () => {
    clearParticipantSession()
    setSeat(null)
    setRoom(null)
    setCascadeTotalFatias(0)
    setCascadeGroupSize(1)
    window.history.replaceState(null, '', appPath())
  }

  if (seat && room) {
    return <RoomLive room={room} currentParticipantId={seat.participantId} onLeaveRoom={leave} />
  }
  if (seat) {
    return (
      <div role="status">
        <p className={ui.title}>Voltando pra mesa…</p>
        <button type="button" className={ui.ghost} onClick={leave}>
          Sair desta mesa
        </button>
      </div>
    )
  }
  return (
    <RoomLobby
      initialCode={invitedCode()}
      onRoomEntered={(entered, participantId) => {
        setRoom(entered)
        setSeat({ roomCode: entered.code, participantId })
      }}
    />
  )
}
