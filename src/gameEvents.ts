import type { Participant, Room, RoomActivity, TenantConfig } from './types'
import { establishmentLabel } from './utils'

export type GameEventKind =
  | 'open'
  | 'join'
  | 'back'
  | 'first'
  | 'lead'
  | 'tie'
  | 'pass'
  | 'runaway'
  | 'streak'
  | 'mark'
  | 'firstPaid'
  | 'paid'
  | 'tablePaid'
  | 'tableMark'

export interface GameEvent {
  kind: GameEventKind
  /** Quem foi passado, alcançado ou deixado para trás. */
  rival?: Participant
  /** Número do lance: fatias, vantagem, sequência ou total da mesa. */
  value?: number
}

const MARKS = [10, 15, 20, 25, 30, 40, 50]
const TABLE_MARKS = [25, 50, 75, 100, 150, 200, 300, 400, 500, 750, 1000]
const STREAKS = [3, 5, 8]
const RUNAWAY = 5

const MINUTE = 60_000
/** Toques colados são a mesma ida ao prato: não contam como sequência. */
const SAME_BITE = 20_000
const STREAK_WINDOW = 4 * MINUTE
/** Corrigir a contagem para baixo e para cima não repete o mesmo lance. */
const REPEAT_AFTER = 2 * MINUTE

export function nextStreak(
  who: Pick<Participant, 'streak' | 'streakAt'>,
  delta: number,
  now: number
): { streak: number; streakAt: number } {
  const { streak = 0, streakAt = 0 } = who
  if (delta <= 0) return { streak: 0, streakAt: now }
  const gap = now - streakAt
  if (streak > 0 && gap < SAME_BITE) return { streak, streakAt }
  return { streak: streak > 0 && gap < STREAK_WINDOW ? streak + 1 : 1, streakAt: now }
}

export function isOnStreak(who: Participant, now: number): boolean {
  return (who.streak ?? 0) >= 3 && now - (who.streakAt ?? 0) < STREAK_WINDOW
}

const crossed = (marks: number[], before: number, after: number) =>
  marks.filter(m => before < m && after >= m).pop()

/** O que aconteceu quando `id` foi para `after` fatias. No máximo dois lances, do maior para o menor. */
export function detectEvents(room: Room, id: string, after: number, now: number): GameEvent[] {
  const me = room.participants?.[id]
  if (!me || after <= me.fatias) return []
  const before = me.fatias
  const rivals = Object.values(room.participants)
    .filter(p => p.id !== id)
    .sort((a, b) => b.fatias - a.fatias)
  const top = rivals[0]
  const goal = Math.ceil(room.valorRodizio / (room.precoFatiaReferencia || 8.5))
  const othersTotal = rivals.reduce((sum, p) => sum + p.fatias, 0)
  const tableGoal = Math.ceil(
    (room.valorRodizio * (rivals.length + 1)) / (room.precoFatiaReferencia || 8.5)
  )
  const events: GameEvent[] = []

  if (rivals.length > 0 && othersTotal + before < tableGoal && othersTotal + after >= tableGoal) {
    events.push({ kind: 'tablePaid', value: othersTotal + after })
  }
  const paidNow = before < goal && after >= goal
  if (paidNow && rivals.length > 0 && rivals.every(p => p.fatias < goal)) events.push({ kind: 'firstPaid', value: after })

  const tookLead = top && top.fatias >= 2 && before <= top.fatias && after > top.fatias
  if (tookLead) events.push({ kind: 'lead', rival: top, value: after })
  if (paidNow && !events.some(e => e.kind === 'firstPaid')) events.push({ kind: 'paid', value: after })

  const mark = crossed(MARKS, before, after)
  if (mark) events.push({ kind: 'mark', value: mark })
  if (top && top.fatias >= 3 && before < top.fatias && after === top.fatias) {
    events.push({ kind: 'tie', rival: top, value: after })
  }
  if (top && !tookLead && before > top.fatias && before - top.fatias < RUNAWAY && after - top.fatias >= RUNAWAY) {
    events.push({ kind: 'runaway', rival: top, value: after - top.fatias })
  }
  const { streak } = nextStreak(me, after - before, now)
  if (streak !== me.streak && STREAKS.includes(streak)) events.push({ kind: 'streak', value: streak })
  if (!tookLead) {
    const passed = rivals.find(p => p.fatias >= 2 && before <= p.fatias && after > p.fatias)
    if (passed) events.push({ kind: 'pass', rival: passed, value: after })
  }
  const tableMark = rivals.length > 0 ? crossed(TABLE_MARKS, othersTotal + before, othersTotal + after) : undefined
  if (tableMark) events.push({ kind: 'tableMark', value: tableMark })
  if (rivals.length > 0 && othersTotal + before === 0) events.push({ kind: 'first' })

  const past = Object.values(room.activities ?? {})
  const oneOff: GameEventKind[] = ['first', 'firstPaid', 'paid', 'mark', 'tablePaid', 'tableMark']
  return events
    .filter(
      e =>
        !past.some(
          a =>
            a.kind === e.kind &&
            (oneOff.includes(e.kind)
              ? (a.participantId === id || e.kind.startsWith('table') || e.kind === 'first') &&
                (e.kind === 'mark' || e.kind === 'tableMark' ? a.value === e.value : true)
              : a.participantId === id &&
                a.participant2Id === e.rival?.id &&
                now - a.timestamp < REPEAT_AFTER)
        )
    )
    .slice(0, 2)
}

const EVERYONE: GameEventKind[] = ['tablePaid', 'firstPaid', 'lead', 'tableMark']
const PRIVATE: GameEventKind[] = ['mark', 'tie', 'pass', 'runaway', 'paid', 'streak']

/** Grandes lances aparecem para a mesa toda; os demais, só para quem está neles. */
export function isAnnounced(activity: RoomActivity, viewerId: string): boolean {
  if (!activity.kind) return false
  if (EVERYONE.includes(activity.kind)) return true
  // Com muita gente, as primeiras marcas pessoais viriam em fila. Só as grandes param a mesa.
  if (activity.kind === 'mark' && (activity.value ?? 0) >= 20) return true
  return (
    PRIVATE.includes(activity.kind) &&
    (activity.participantId === viewerId || activity.participant2Id === viewerId)
  )
}

/** Bom, ruim ou neutro para quem está olhando. Define cor, som e vibração do anúncio. */
export function toneFor(activity: RoomActivity, viewerId: string): 'pago' | 'alerta' | 'festa' {
  if (['tablePaid', 'firstPaid', 'paid'].includes(activity.kind ?? '')) return 'pago'
  return activity.participant2Id === viewerId ? 'alerta' : 'festa'
}

/** Mesma escolha em todos os aparelhos: a frase sai do id do lance, não de um sorteio local. */
function pick(options: string[], id: string): string {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return options[hash % options.length]
}

export interface EventText {
  title: string
  detail: string
}

/** Texto do lance do ponto de vista de quem lê. Sem `viewerId`, narra em terceira pessoa. */
export function describeEvent(activity: RoomActivity, brand: TenantConfig, viewerId?: string): EventText {
  const a = activity.participantName
  const b = activity.participant2Name ?? ''
  const n = activity.value ?? 0
  const mine = Boolean(viewerId) && activity.participantId === viewerId
  const onMe = Boolean(viewerId) && activity.participant2Id === viewerId
  const { singular, plural, unitGender } = brand.item
  const male = unitGender === 'o'
  const units = (count: number) => `${count} ${count === 1 ? singular : plural}`
  const estab = establishmentLabel(brand)
  const say = (title: string, ...details: string[]): EventText => ({ title, detail: pick(details, activity.id) })

  switch (activity.kind) {
    case 'lead':
      if (mine) return say('A liderança é sua!', `${b} vai querer de volta.`, `${b} ficou comendo poeira.`, `Agora segura ${b}.`)
      if (onMe) return say(`${a} tomou sua liderança!`, 'Vai deixar barato?', 'O garçom está logo ali.')
      return say(`${a} assumiu a ponta!`, `${b} perdeu o trono.`, `${b} piscou e ficou pra trás.`, `${b} vai ter que correr.`)
    case 'tie':
      if (mine) return say(`Você alcançou ${b}!`, 'A próxima decide.', 'Falta uma mordida pra ponta.')
      if (onMe) return say(`${a} encostou em você!`, `${units(n)} pra cada. A próxima decide.`, 'Hora de chamar o garçom.')
      return say(`${a} e ${b} empatados!`, `${units(n)} pra cada. A próxima decide.`, 'Ninguém respira nessa mesa.')
    case 'pass':
      if (mine) return say(`Você passou ${b}!`, 'Próximo alvo na mira.', 'Continua que está funcionando.')
      if (onMe) return say(`${a} passou você!`, 'Vai deixar barato?', 'Dá pra buscar na próxima rodada.')
      return say(`${a} passou ${b}`, 'O placar mexeu.', 'E não pediu licença.')
    case 'runaway':
      if (mine) return say(`${n} de vantagem!`, `${b} já está te vendo de longe.`, 'Dá até pra ir ao banheiro.')
      if (onMe) return say(`${a} abriu ${n} de você!`, 'Se for reagir, é agora.', 'Pede duas de uma vez.')
      return say(`${a} disparou!`, `Já são ${n} de vantagem sobre ${b}.`, `${b} precisa de um milagre com borda.`)
    case 'streak':
      return say(
        mine ? `Você emendou ${n} rodadas!` : `${a} emendou ${n} rodadas!`,
        'Sem pausa nem pro refrigerante.',
        'O garçom já nem pergunta mais.',
        'Alguém confere se está mastigando.'
      )
    case 'mark': {
      const details =
        n >= 25
          ? ['Boa sorte no banheiro.', 'A cozinha pediu pra tirar uma foto.', 'Isso já é caso de estudo.']
          : n >= 15
            ? ['O gerente foi visto fazendo contas.', 'A calça pediu arrego.', 'O garçom está evitando essa mesa.']
            : ['Dois dígitos, respeito total.', 'O botão da calça deu o primeiro estalo.', 'A mesa ao lado parou pra ver.']
      return say(mine ? `Você chegou a ${units(n)}!` : `${a} chegou a ${units(n)}!`, ...details)
    }
    case 'firstPaid':
      return say(
        mine ? 'Você se pagou antes de todo mundo!' : `${a} se pagou antes de todo mundo!`,
        `Daqui pra frente é prejuízo pr${estab}.`,
        `O primeiro rombo da noite n${estab}.`
      )
    case 'paid':
      return say(mine ? 'Tá pago!' : `${a} também se pagou!`, `Agora é tudo por conta d${estab}.`, `Mais um rombo n${estab}.`)
    case 'tablePaid':
      return say('A mesa venceu a casa!', `Com ${units(n)}, vocês comeram mais do que pagaram.`, `${units(n)} depois, ${estab} está no prejuízo.`)
    case 'tableMark':
      return say(`${units(n)} na mesa!`, 'A cozinha sentiu.', 'Já dá pra pedir música.', `${estab[0].toUpperCase()}${estab.slice(1)} está de olho em vocês.`)
    case 'first':
      return say(
        mine ? 'Você abriu o placar' : `${a} abriu o placar`,
        `${male ? 'O primeiro' : 'A primeira'} ${singular} da noite.`
      )
    case 'open':
      return say(mine ? 'Você abriu a mesa' : `${a} abriu a mesa`, 'Que vença a maior fome.')
    case 'join':
      return say(mine ? 'Você entrou na disputa' : `${a} entrou na disputa`, 'Mais uma boca no placar.')
    case 'back':
      return say(mine ? 'Você voltou pra mesa' : `${a} voltou pra mesa`, 'Com a contagem de onde parou.')
    default:
      // Mesas abertas antes desta versão só têm o texto pronto.
      return { title: a, detail: activity.text }
  }
}
