// Sessão do participante, separada do Firebase para o modo solo não carregar o banco.
const PARTICIPANT_STORAGE_KEY = 'fatia_current_participant'
const SEATS_STORAGE_KEY = 'fatia_seats'
const MAX_SEATS = 20

export interface Seat {
  roomCode: string
  participantId: string
}

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Sem armazenamento, a pessoa ainda volta escolhendo o nome na lista da mesa.
  }
}

export function getSavedParticipant(): Seat | null {
  return read<Seat>(PARTICIPANT_STORAGE_KEY)
}

export function saveParticipantSession(roomCode: string, participantId: string) {
  write(PARTICIPANT_STORAGE_KEY, { roomCode, participantId })
  const others = (read<Seat[]>(SEATS_STORAGE_KEY) ?? []).filter(seat => seat.roomCode !== roomCode)
  write(SEATS_STORAGE_KEY, [{ roomCode, participantId }, ...others].slice(0, MAX_SEATS))
}

/** O lugar que este navegador já ocupou na sala, mesmo depois de sair dela. */
export function getRememberedSeat(roomCode: string): string | null {
  return read<Seat[]>(SEATS_STORAGE_KEY)?.find(seat => seat.roomCode === roomCode)?.participantId ?? null
}

/** Sai da sala, mas o lugar continua lembrado para a volta. */
export function clearParticipantSession() {
  try {
    localStorage.removeItem(PARTICIPANT_STORAGE_KEY)
  } catch {
    // ignore
  }
}
