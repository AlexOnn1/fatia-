import { describe, expect, it } from 'vitest'
import { fatiaDefault, churrascariaPrime } from '../src/config/tenantConfig'
import { findDuel } from '../src/duel'
import { describeEvent, detectEvents, isAnnounced, nextStreak, type GameEventKind } from '../src/gameEvents'
import type { Participant, Room, RoomActivity } from '../src/types'

const NOW = 1_800_000_000_000
const person = (id: string, fatias: number, extra: Partial<Participant> = {}): Participant => ({
  id, name: id, emoji: 'avatar_01', fatias, isHost: false, joinedAt: 0, updatedAt: 0, ...extra,
})
// R$ 80 a R$ 10: cada um se paga em 8.
const table = (people: Participant[], activities: RoomActivity[] = []): Room => ({
  id: 'X', code: 'X', name: 'X', valorRodizio: 80, precoFatiaReferencia: 10, createdAt: 0, status: 'active',
  participants: Object.fromEntries(people.map(p => [p.id, p])),
  activities: Object.fromEntries(activities.map(a => [a.id, a])),
})
const kinds = (room: Room, id: string, after: number) => detectEvents(room, id, after, NOW).map(e => e.kind)
const act = (kind: GameEventKind, extra: Partial<RoomActivity> = {}): RoomActivity => ({
  id: 'a1', timestamp: NOW, kind, participantId: 'Alex', participantName: 'Alex', participantEmoji: '', text: '', ...extra,
})

describe('lances', () => {
  it('reconhece liderança, empate, ultrapassagem no meio e disparada', () => {
    expect(kinds(table([person('Alex', 4), person('Bia', 4)]), 'Alex', 5)).toEqual(['lead'])
    expect(kinds(table([person('Alex', 3), person('Bia', 4)]), 'Alex', 4)).toEqual(['tie'])
    expect(kinds(table([person('Alex', 3), person('Bia', 6), person('Caio', 3)]), 'Alex', 4)).toEqual(['pass'])
    expect(kinds(table([person('Alex', 6), person('Bia', 2)]), 'Alex', 7)).toEqual(['runaway'])
  })
  it('separa o primeiro a se pagar dos seguintes', () => {
    expect(kinds(table([person('Alex', 7), person('Bia', 3)]), 'Alex', 8)).toContain('firstPaid')
    expect(kinds(table([person('Alex', 7), person('Bia', 12)]), 'Alex', 8)).toEqual(['paid'])
  })
  it('anuncia a virada da mesa contra a casa', () => {
    expect(kinds(table([person('Alex', 5), person('Bia', 10)]), 'Alex', 6)).toEqual(['tablePaid'])
  })
  it('não inventa lance ao diminuir nem ao comer sem mudar nada', () => {
    const room = table([person('Alex', 5), person('Bia', 7)])
    expect(kinds(room, 'Alex', 4)).toEqual([])
    expect(kinds(room, 'Alex', 6)).toEqual([])
  })
  it('não repete o mesmo lance quando alguém corrige a contagem', () => {
    const people = [person('Alex', 4), person('Bia', 4)]
    const lead = act('lead', { participant2Id: 'Bia', timestamp: NOW - 5000 })
    expect(kinds(table(people, [lead]), 'Alex', 5)).toEqual([])
    expect(kinds(table(people, [{ ...lead, timestamp: NOW - 300_000 }]), 'Alex', 5)).toEqual(['lead'])
  })
})

describe('sequência', () => {
  it('conta rodadas, não toques colados, e esfria com o tempo', () => {
    let s = nextStreak({}, 1, NOW)
    s = nextStreak(s, 1, NOW + 1000)
    expect(s.streak).toBe(1)
    s = nextStreak(s, 1, NOW + 60_000)
    s = nextStreak(s, 1, NOW + 120_000)
    expect(s.streak).toBe(3)
    expect(nextStreak(s, 1, NOW + 900_000).streak).toBe(1)
    expect(nextStreak(s, -1, NOW + 130_000).streak).toBe(0)
  })
})

describe('texto', () => {
  const lead = act('lead', { participant2Id: 'Bia', participant2Name: 'Bia', value: 5 })
  it('muda conforme quem lê', () => {
    expect(describeEvent(lead, fatiaDefault, 'Alex').title).toBe('A liderança é sua!')
    expect(describeEvent(lead, fatiaDefault, 'Bia').title).toBe('Alex tomou sua liderança!')
    expect(describeEvent(lead, fatiaDefault, 'Caio').title).toBe('Alex assumiu a ponta!')
  })
  it('usa a unidade da marca', () => {
    expect(describeEvent(act('mark', { value: 10 }), churrascariaPrime).title).toBe('Alex chegou a 10 cortes!')
  })
  it('mantém o texto pronto de mesas antigas', () => {
    expect(describeEvent({ ...lead, kind: undefined, text: 'comeu' }, fatiaDefault).detail).toBe('comeu')
  })
  it('só interrompe quem tem a ver com o lance', () => {
    const pass = act('pass', { participant2Id: 'Bia' })
    expect(['Alex', 'Bia', 'Caio'].map(id => isAnnounced(pass, id))).toEqual([true, true, false])
    expect(isAnnounced(lead, 'Caio')).toBe(true)
  })
})

describe('rival da vez', () => {
  const units = (n: number) => `${n} ${n === 1 ? 'fatia' : 'fatias'}`
  const text = (r: Participant[], id: string) => findDuel(r, id, units)?.text
  it('aponta quem está à frente, ou quem persegue o líder', () => {
    const r = [person('Bia', 7), person('Alex', 5), person('Caio', 5)]
    expect(text(r, 'Bia')).toBe('Você lidera. Alex está 2 fatias atrás.')
    expect(text(r, 'Alex')).toBe('Mais 3 fatias e você passa Bia.')
    expect(text(r, 'Caio')).toBe('Empate com Alex. A próxima decide.')
    expect(findDuel([r[0]], 'Bia', units)).toBeNull()
  })
})
