import { beforeEach, describe, expect, it, vi } from 'vitest'
import { platePieces, wedgePath } from '../src/plateGeometry'
import { calcular, parseBRL } from '../src/utils'

const store = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
})
// Os testes nunca falam com o banco real.
vi.mock('../src/services/firebase', () => ({ db: null, isFirebaseConfigured: false }))

const { calculateRanking, createRoom, getRoom, joinRoom, resumeSeat, updateParticipantSlices } = await import(
  '../src/services/roomService'
)
const { clearParticipantSession, getRememberedSeat, getSavedParticipant } = await import(
  '../src/services/session'
)
const { loadSolo, saveSolo } = await import('../src/services/soloStorage')

beforeEach(() => store.clear())

describe('valores em reais', () => {
  it.each([
    ['69,90', 69.9],
    ['69.90', 69.9],
    ['R$ 1.234,50', 1234.5],
    ['1.234', 1234],
    ['120', 120],
    ['69,', 69],
    [',5', 0.5],
    ['', 0],
    ['abc', 0],
  ])('lê %j', (text, value) => expect(parseBRL(text)).toBe(value))
})

describe('prato', () => {
  it('troca a pizza a cada 8 fatias e conta as inteiras', () => {
    expect(platePieces(7, 8)).toEqual({ whole: 0, gone: 7 })
    expect(platePieces(8, 8)).toEqual({ whole: 1, gone: 0 })
    expect(platePieces(19, 8)).toEqual({ whole: 2, gone: 3 })
  })
  it('corta a pizza inteira quando a meta é uma fatia', () => {
    expect(wedgePath(0, 1, 200, 200, 180)).not.toContain('NaN')
  })
})

describe('mesa', () => {
  const open = () =>
    createRoom({ hostName: 'Alex', emoji: 'avatar_02', roomName: 'Sexta', valorRodizio: 100, precoFatiaReferencia: 20 })

  it('aceita quantas pessoas chegarem', async () => {
    const { room } = await open()
    for (let i = 0; i < 40; i++) await joinRoom({ roomCode: room.code, participantName: `P${i}`, emoji: 'avatar_01' })
    const full = await getRoom(room.code)
    expect(calculateRanking(full!)).toHaveLength(41)
  })
  it('calcula o empate com o preço de referência da sala', async () => {
    const { room } = await open()
    expect(calculateRanking(room)[0].calculation.fatiasParaEmpatar).toBe(5)
    expect(calcular({ valorRodizio: 100, fatias: 5 }, 20).status).toBe('empate')
  })

  it('devolve o mesmo lugar e a contagem para quem saiu e voltou pelo código', async () => {
    const { room, participantId } = await open()
    await updateParticipantSlices({
      roomCode: room.code,
      participantId,
      fatias: 7,
    })
    clearParticipantSession()
    expect(getSavedParticipant()).toBeNull()
    expect(getRememberedSeat(room.code)).toBe(participantId)

    const back = await resumeSeat(room.code, participantId)
    expect(back.participantId).toBe(participantId)
    const people = Object.values((await getRoom(room.code))!.participants)
    expect(people).toHaveLength(1)
    expect(people[0]).toMatchObject({ name: 'Alex', fatias: 7, isHost: true })
    expect(getSavedParticipant()).toEqual({ roomCode: room.code, participantId })
  })

  it('volta também em um navegador que perdeu os dados', async () => {
    const { room, participantId } = await open()
    store.delete('fatia_seats')
    store.delete('fatia_current_participant')
    expect(getRememberedSeat(room.code)).toBeNull()
    await resumeSeat(room.code, participantId)
    expect(getRememberedSeat(room.code)).toBe(participantId)
  })

  it('recusa um lugar que não existe e aceita gente nova', async () => {
    const { room } = await open()
    await expect(resumeSeat(room.code, 'p_nada')).rejects.toThrow('não existe mais')
    await joinRoom({ roomCode: room.code, participantName: 'Bia', emoji: 'avatar_09' })
    expect(Object.keys((await getRoom(room.code))!.participants)).toHaveLength(2)
  })
})

describe('conta solo', () => {
  it('sobrevive a um recarregamento e expira depois da noite', () => {
    const state = { valorRodizio: 69.9, fatias: 6, referencia: 8.5 }
    saveSolo('fatia', state)
    expect(loadSolo('fatia')).toEqual(state)
    expect(loadSolo('sushi')).toBeNull()
    expect(loadSolo('fatia', Date.now() + 13 * 3600_000)).toBeNull()
  })
})
