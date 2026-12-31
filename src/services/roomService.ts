import { ref, set, get, update, onValue, onDisconnect } from 'firebase/database'
import { db, isFirebaseConfigured } from './firebase'
import type {
  Room,
  Participant,
  RankedParticipant,
  TableSummary,
  PodiumAward,
  RoomActivity,
  TenantConfig,
} from '../types'
import { calcular, establishmentLabel, PRECO_FATIA_REFERENCIA } from '../utils'
import { getAvatarEmoji } from '../avatars'
import { saveParticipantSession } from './session'
import { getActiveTenant } from '../config/tenantConfig'
import { describeEvent, detectEvents, nextStreak, type GameEvent } from '../gameEvents'

const ROOM_STORAGE_KEY_PREFIX = 'fatia_room_'

// Gerar código fácil de digitar no celular
export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 5; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return code
}

// ── LOCAL STORAGE / BROADCAST CHANNEL FALLBACK ENGINE ────────
const channels: Record<string, BroadcastChannel> = {}

function getLocalChannel(roomCode: string): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null
  if (!channels[roomCode]) {
    channels[roomCode] = new BroadcastChannel(`fatia_channel_${roomCode}`)
  }
  return channels[roomCode]
}

function getLocalRoom(roomCode: string): Room | null {
  try {
    const raw = localStorage.getItem(ROOM_STORAGE_KEY_PREFIX + roomCode)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function setLocalRoom(room: Room) {
  try {
    localStorage.setItem(ROOM_STORAGE_KEY_PREFIX + room.code, JSON.stringify(room))
    const bc = getLocalChannel(room.code)
    bc?.postMessage({ type: 'ROOM_UPDATED', room })
  } catch (err) {
    console.error('Erro ao salvar sala local:', err)
  }
}

// ── ROOM OPERATIONS ──────────────────────────────────────────

export async function createRoom({
  hostName,
  emoji,
  roomName,
  valorRodizio,
  precoFatiaReferencia,
}: {
  hostName: string
  emoji: string
  roomName: string
  valorRodizio: number
  precoFatiaReferencia?: number
}): Promise<{ room: Room; participantId: string }> {
  const code = generateRoomCode()
  const participantId = 'p_' + Math.random().toString(36).substring(2, 9)
  const now = Date.now()

  const hostParticipant: Participant = {
    id: participantId,
    name: hostName.trim() || 'Líder da Mesa',
    emoji: emoji || '🍕',
    fatias: 0,
    isHost: true,
    joinedAt: now,
    updatedAt: now,
  }

  const initialActivity = newActivity(hostParticipant, { kind: 'open' }, getActiveTenant(), now)

  const refPrice =
    precoFatiaReferencia && precoFatiaReferencia > 0
      ? precoFatiaReferencia
      : PRECO_FATIA_REFERENCIA

  const newRoom: Room = {
    id: code,
    code,
    name: roomName.trim() || 'Rodízio da Galera',
    valorRodizio: valorRodizio > 0 ? valorRodizio : 69.9,
    precoFatiaReferencia: refPrice,
    createdAt: now,
    status: 'active',
    participants: {
      [participantId]: hostParticipant,
    },
    activities: {
      [initialActivity.id]: initialActivity,
    },
  }

  if (isFirebaseConfigured && db) {
    const roomRef = ref(db, `rooms/${code}`)
    await set(roomRef, newRoom)
  } else {
    setLocalRoom(newRoom)
  }

  saveParticipantSession(code, participantId)
  return { room: newRoom, participantId }
}

function newActivity(
  who: Participant,
  event: GameEvent,
  brand: TenantConfig,
  now: number
): RoomActivity {
  const activity: RoomActivity = {
    id: `act_${now}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: now,
    kind: event.kind,
    participantId: who.id,
    participantName: who.name,
    participantEmoji: who.emoji,
    text: '',
  }
  if (event.value !== undefined) activity.value = event.value
  if (event.rival) {
    activity.participant2Id = event.rival.id
    activity.participant2Name = event.rival.name
    activity.participant2Emoji = event.rival.emoji
  }
  const { title, detail } = describeEvent(activity, brand)
  activity.text = `${title.startsWith(who.name) ? title.slice(who.name.length).trim() : title} ${detail}`
  return activity
}

export async function getRoom(roomCode: string): Promise<Room | null> {
  if (isFirebaseConfigured && db) {
    const snapshot = await get(ref(db, `rooms/${roomCode}`))
    return snapshot.exists() ? (snapshot.val() as Room) : null
  }
  return getLocalRoom(roomCode)
}

/** Volta para um lugar que já existe na sala, com a contagem que estava lá. */
export async function resumeSeat(
  roomCode: string,
  participantId: string
): Promise<{ room: Room; participantId: string }> {
  const room = await getRoom(roomCode)
  const participant = room?.participants?.[participantId]
  if (!room || !participant) throw new Error('Esse lugar não existe mais. Entre como uma pessoa nova.')

  const now = Date.now()
  const activity = newActivity(participant, { kind: 'back' }, getActiveTenant(), now)
  room.activities = { ...room.activities, [activity.id]: activity }
  if (isFirebaseConfigured && db) {
    await set(ref(db, `rooms/${roomCode}/activities/${activity.id}`), activity)
  } else {
    setLocalRoom(room)
  }

  saveParticipantSession(roomCode, participantId)
  return { room, participantId }
}

/** Marca quem está com a mesa aberta. O próprio servidor apaga a marca se a conexão cair. */
export function trackPresence(roomCode: string, participantId: string): () => void {
  if (!isFirebaseConfigured || !db) return () => {}
  const online = ref(db, `rooms/${roomCode}/participants/${participantId}/online`)
  const connection = ref(db, '.info/connected')
  const ignore = (err: unknown) => console.warn('Presença indisponível:', err)
  const unsubscribe = onValue(connection, snapshot => {
    if (snapshot.val() !== true) return
    onDisconnect(online)
      .set(false)
      .then(() => set(online, true))
      .catch(ignore)
  })
  return () => {
    unsubscribe()
    onDisconnect(online).cancel().catch(ignore)
    set(online, false).catch(ignore)
  }
}

export async function joinRoom({
  roomCode,
  participantName,
  emoji,
}: {
  roomCode: string
  participantName: string
  emoji: string
}): Promise<{ room: Room; participantId: string }> {
  const cleanCode = roomCode.replace(/\s+/g, '').toUpperCase()
  const room = await getRoom(cleanCode)

  if (!room) {
    if (!isFirebaseConfigured) {
      throw new Error('Mesa não encontrada. Sem banco configurado, ela só existe no navegador que a abriu.')
    }
    throw new Error('Nenhuma mesa com esse código. Confira com quem abriu.')
  }

  const participantId = 'p_' + Math.random().toString(36).substring(2, 9)
  const now = Date.now()

  const newParticipant: Participant = {
    id: participantId,
    name: participantName.trim() || 'Comilão Misterioso',
    emoji: emoji || '🍕',
    fatias: 0,
    isHost: false,
    joinedAt: now,
    updatedAt: now,
  }

  const joinActivity = newActivity(newParticipant, { kind: 'join' }, getActiveTenant(), now)

  if (isFirebaseConfigured && db) {
    await update(ref(db, `rooms/${cleanCode}/participants/${participantId}`), newParticipant)
    await set(ref(db, `rooms/${cleanCode}/activities/${joinActivity.id}`), joinActivity)
    room.participants[participantId] = newParticipant
  } else {
    if (!room.participants) room.participants = {}
    if (!room.activities) room.activities = {}
    room.participants[participantId] = newParticipant
    room.activities[joinActivity.id] = joinActivity
    setLocalRoom(room)
  }

  saveParticipantSession(cleanCode, participantId)
  return { room, participantId }
}

export async function updateParticipantSlices({
  roomCode,
  participantId,
  fatias,
  currentRoom,
}: {
  roomCode: string
  participantId: string
  fatias: number
  currentRoom?: Room
}): Promise<void> {
  const cleanCode = roomCode.replace(/\s+/g, '').toUpperCase()
  const validFatias = Math.max(0, fatias)
  const now = Date.now()
  const room = currentRoom || getLocalRoom(cleanCode)
  const me = room?.participants?.[participantId]
  if (!room || !me) return

  const brand = getActiveTenant()
  const activities = detectEvents(room, participantId, validFatias, now).map(event =>
    newActivity(me, event, brand, now)
  )
  const changes = { fatias: validFatias, updatedAt: now, ...nextStreak(me, validFatias - me.fatias, now) }

  if (isFirebaseConfigured && db) {
    const updates: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(changes)) updates[`participants/${participantId}/${key}`] = value
    for (const activity of activities) updates[`activities/${activity.id}`] = activity
    await update(ref(db, `rooms/${cleanCode}`), updates)
  } else {
    const local = getLocalRoom(cleanCode)
    if (!local?.participants?.[participantId]) return
    Object.assign(local.participants[participantId], changes)
    local.activities = { ...local.activities, ...Object.fromEntries(activities.map(a => [a.id, a])) }
    setLocalRoom(local)
  }
}

export async function finishRoom(roomCode: string): Promise<void> {
  const cleanCode = roomCode.replace(/\s+/g, '').toUpperCase()
  if (isFirebaseConfigured && db) {
    await update(ref(db, `rooms/${cleanCode}`), { status: 'finished' })
  } else {
    const room = getLocalRoom(cleanCode)
    if (room) {
      room.status = 'finished'
      setLocalRoom(room)
    }
  }
}

export async function reopenRoom(roomCode: string): Promise<void> {
  const cleanCode = roomCode.replace(/\s+/g, '').toUpperCase()
  if (isFirebaseConfigured && db) {
    await update(ref(db, `rooms/${cleanCode}`), { status: 'active' })
  } else {
    const room = getLocalRoom(cleanCode)
    if (room) {
      room.status = 'active'
      setLocalRoom(room)
    }
  }
}

export function subscribeToRoom(
  roomCode: string,
  onUpdate: (room: Room | null) => void
): () => void {
  const cleanCode = roomCode.replace(/\s+/g, '').toUpperCase()

  if (isFirebaseConfigured && db) {
    const roomRef = ref(db, `rooms/${cleanCode}`)
    const unsubscribe = onValue(roomRef, snapshot => {
      if (snapshot.exists()) {
        onUpdate(snapshot.val() as Room)
      } else {
        onUpdate(null)
      }
    })
    return unsubscribe
  } else {
    // Modo local / Fallback para testes
    const initial = getLocalRoom(cleanCode)
    onUpdate(initial)

    const bc = getLocalChannel(cleanCode)
    const handleBroadcast = (event: MessageEvent) => {
      if (event.data?.type === 'ROOM_UPDATED' && event.data.room?.code === cleanCode) {
        onUpdate(event.data.room)
      }
    }
    bc?.addEventListener('message', handleBroadcast)

    const handleStorage = (event: StorageEvent) => {
      if (event.key === ROOM_STORAGE_KEY_PREFIX + cleanCode && event.newValue) {
        try {
          onUpdate(JSON.parse(event.newValue))
        } catch {
          // ignore
        }
      }
    }
    window.addEventListener('storage', handleStorage)

    return () => {
      bc?.removeEventListener('message', handleBroadcast)
      window.removeEventListener('storage', handleStorage)
    }
  }
}

// ── RANKING & STATS HELPERS ──────────────────────────────────

export function calculateRanking(room: Room): RankedParticipant[] {
  if (!room.participants) return []
  const list = Object.values(room.participants)

  // Ordenar por fatias decrescente; desempate por quem bateu primeiro (menor updatedAt)
  list.sort((a, b) => {
    if (b.fatias !== a.fatias) {
      return b.fatias - a.fatias
    }
    return (a.updatedAt || 0) - (b.updatedAt || 0)
  })

  return list.map((p, index) => ({
    ...p,
    rank: index + 1,
    calculation: calcular(
      { valorRodizio: room.valorRodizio, fatias: p.fatias },
      room.precoFatiaReferencia
    ),
  }))
}

export function calculateTableSummary(room: Room): TableSummary {
  if (!room.participants) {
    return {
      totalFatias: 0,
      totalConsumido: 0,
      totalPago: 0,
      lucroMesa: 0,
      mediaFatias: 0,
      participantesCount: 0,
    }
  }

  const participants = Object.values(room.participants)
  const count = participants.length
  const totalFatias = participants.reduce((acc, p) => acc + (p.fatias || 0), 0)
  const totalConsumido = totalFatias * (room.precoFatiaReferencia || PRECO_FATIA_REFERENCIA)
  const totalPago = count * room.valorRodizio
  const lucroMesa = totalConsumido - totalPago
  const mediaFatias = count > 0 ? Number((totalFatias / count).toFixed(1)) : 0

  return {
    totalFatias,
    totalConsumido,
    totalPago,
    lucroMesa,
    mediaFatias,
    participantesCount: count,
  }
}

export function calculateAwards(room: Room, brand?: TenantConfig): PodiumAward[] {
  const ranking = calculateRanking(room)
  if (ranking.length === 0) return []

  const itemPlural = brand?.item.plural || 'fatias'
  const itemSingular = brand?.item.singular || 'fatia'
  const unitGender = brand?.item.unitGender || 'a'
  const estab = establishmentLabel(brand)

  const awards: PodiumAward[] = []
  const top1 = ranking[0]
  const top2 = ranking[1]

  // 1. O Rei do Rodízio / Deus Supremo do Queijo
  if (top1 && top1.fatias > 0) {
    let title = 'O Rei do Rodízio'
    let emoji = '👑'
    let desc = `Comeu mais ${itemPlural} que todo mundo na mesa e liderou o prejuízo!`
    if (top1.fatias >= 20) {
      title = brand?.establishmentType === 'restaurante japonês' ? 'Deus do Salmão' : 'Deus Supremo do Queijo'
      emoji = '🦖'
      desc = `Destruiu mais de 20 ${itemPlural} e atingiu um patamar lendário de comilança!`
    } else if (top1.fatias >= 15) {
      title = 'O Rei do Rodízio'
      emoji = '👑'
      desc = `Comandou o rombo n${estab} com maestria e fome insaciável!`
    } else if (top1.fatias >= 10) {
      title = 'Lorde da Fartura'
      emoji = '🏆'
      desc = 'Bateu os dois dígitos com estilo e levou o troféu máximo da mesa!'
    }

    awards.push({
      title,
      emoji,
      description: desc,
      recipientName: top1.name,
      recipientEmoji: top1.emoji,
      stat: `${top1.fatias} ${itemPlural} devorad${unitGender === 'o' ? 'os' : 'as'}`,
    })
  }

  // 2. Mão de Vaca de Ouro / Pesadelo do Gerente (Quem mais lucrou sobre o restaurante)
  const sortedByLucro = [...ranking].sort(
    (a, b) => (b.calculation.lucro || 0) - (a.calculation.lucro || 0)
  )
  const maxLucroUser = sortedByLucro[0]
  if (maxLucroUser && (maxLucroUser.calculation.lucro || 0) > 0) {
    const lucro = maxLucroUser.calculation.lucro || 0
    const title = lucro >= 30 ? 'Pesadelo do Gerente' : 'Mão de Vaca de Ouro'
    const emoji = lucro >= 30 ? '💸' : '💰'
    const desc =
      lucro >= 30
        ? `Arrancou mais de 30 reais de prejuízo limpo d${estab}! Um terror para o dono!`
        : 'Saiu com o maior lucro financeiro pessoal sobre o rodízio!'

    awards.push({
      title,
      emoji,
      description: desc,
      recipientName: maxLucroUser.name,
      recipientEmoji: maxLucroUser.emoji,
      stat: `R$ ${lucro.toFixed(2).replace('.', ',')} de lucro`,
    })
  }

  // 3. Patrocinador Oficial / Pagou pra Olhar (quem menos comeu)
  if (ranking.length > 1) {
    const lanterna = ranking[ranking.length - 1]
    if (lanterna && lanterna.fatias < top1.fatias) {
      const isExtreme = lanterna.fatias <= 2
      awards.push({
        title: isExtreme ? 'Pagou pra Olhar' : `Patrocinador d${estab}`,
        emoji: isExtreme ? '👀' : '🧯',
        description: isExtreme
          ? `Comeu quase nada e pagou o rodízio cheio. ${estab.charAt(0).toUpperCase() + estab.slice(1)} manda um abraço carinhoso!`
          : 'Comeu pouquinho e ajudou a financiar a comilança descontrolada dos amigos!',
        recipientName: lanterna.name,
        recipientEmoji: lanterna.emoji,
        stat: `Apenas ${lanterna.fatias} ${lanterna.fatias === 1 ? itemSingular : itemPlural}`,
      })
    }
  }

  // 4. Dupla da Destruição (Interação de Dupla no Pódio!)
  if (ranking.length >= 2 && top1 && top2) {
    const duoTotal = top1.fatias + top2.fatias
    if (duoTotal >= 16) {
      awards.push({
        title: 'Dupla da Destruição',
        emoji: '🤝',
        description: 'Parece que estavam sem comer há 3 dias! Juntos causaram a maior devastação no buffet!',
        recipientName: `${top1.name} & ${top2.name}`,
        recipientEmoji: top1.emoji,
        stat: `${duoTotal} ${itemPlural} combinad${unitGender === 'o' ? 'os' : 'as'}`,
      })
    }
  }

  // 5. Barriga de Concreto (15+ fatias individuais)
  const monstros = ranking.filter(p => p.fatias >= 15)
  if (monstros.length > 0 && monstros[0].name !== top1.name) {
    awards.push({
      title: 'Barriga de Concreto',
      emoji: '🪨',
      description: `Rompeu a barreira de 15 ${itemPlural} sem medo do dia seguinte!`,
      recipientName: monstros[0].name,
      recipientEmoji: monstros[0].emoji,
      stat: `${monstros[0].fatias} ${itemPlural}!`,
    })
  }

  // 6. Precisão Cirúrgica (Quem cravou o empate exato)
  const fatiasParaEmpatar = Math.ceil(room.valorRodizio / (room.precoFatiaReferencia || 8.5))
  const empatadores = ranking.filter(
    p => p.fatias === fatiasParaEmpatar && p.name !== top1.name
  )
  if (empatadores.length > 0) {
    const emp = empatadores[0]
    awards.push({
      title: 'Precisão Cirúrgica',
      emoji: '🎯',
      description: 'Matemática pura: não deu nem 1 centavo de lucro pro dono, nem 1 centavo a mais!',
      recipientName: emp.name,
      recipientEmoji: emp.emoji,
      stat: `Exat${unitGender === 'o' ? 'os' : 'as'} ${emp.fatias} ${emp.fatias === 1 ? itemSingular : itemPlural}`,
    })
  }

  // 7. Goleada da Mesa (Vantagem de 5+ fatias do líder sobre o 2º)
  if (ranking.length >= 2 && top1 && top2 && top1.fatias - top2.fatias >= 5) {
    awards.push({
      title: 'Goleada Histórica',
      emoji: '🌪️',
      description: `Abriu uma vantagem humilhante de ${top1.fatias - top2.fatias} ${itemPlural} sobre o segundo colocado!`,
      recipientName: top1.name,
      recipientEmoji: top1.emoji,
      stat: `+${top1.fatias - top2.fatias} ${itemPlural} à frente`,
    })
  }

  // 8. Garfada Gourmet (Dieta no rodízio)
  const dieteiros = ranking.filter(p => p.fatias > 0 && p.fatias <= 3)
  if (dieteiros.length > 0) {
    const d = dieteiros[0]
    const isLanterna = ranking.length > 1 && ranking[ranking.length - 1].name === d.name
    if (!isLanterna) {
      awards.push({
        title: 'Garfada Gourmet',
        emoji: '🥗',
        description: 'Veio pro rodízio só pra fazer presença VIP e comer que nem passarinho!',
        recipientName: d.name,
        recipientEmoji: d.emoji,
        stat: `Apenas ${d.fatias} ${d.fatias === 1 ? itemSingular : itemPlural}`,
      })
    }
  }

  return awards
}

export function generateWhatsAppShareText(
  room: Room,
  ranking: RankedParticipant[],
  summary: TableSummary,
  brand?: TenantConfig
): string {
  const itemEmoji = brand?.item.emoji || '🍕'
  const appTitle = brand?.appName?.toUpperCase() || 'FATIA$'
  const itemPlural = brand?.item.plural || 'fatias'
  const estab = establishmentLabel(brand)

  const lines: string[] = []
  lines.push(`${itemEmoji} *${appTitle} — RESULTADO DO RODÍZIO* 🏆`)
  lines.push(`📍 *${room.name}* (Rodízio: R$ ${room.valorRodizio.toFixed(2).replace('.', ',')})`)
  lines.push('')
  lines.push('🏆 *CLASSIFICAÇÃO GERAL:*')

  ranking.forEach((p, idx) => {
    const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '▫️'
    const statusText =
      p.calculation.status === 'lucro'
        ? `(+R$ ${(p.calculation.lucro || 0).toFixed(2).replace('.', ',')} lucro)`
        : p.calculation.status === 'prejuizo'
        ? `(-R$ ${Math.abs(p.calculation.lucro || 0).toFixed(2).replace('.', ',')} prejuízo)`
        : '(empatou)'

    lines.push(
      `${medal} ${p.rank}º ${getAvatarEmoji(p.emoji)} *${p.name}*: ${p.fatias} ${itemPlural} ${statusText}`
    )
  })

  // Incluir premiações cômicas da mesa no WhatsApp
  const awards = calculateAwards(room, brand)
  if (awards.length > 0) {
    lines.push('')
    lines.push('🎖️ *PREMIAÇÕES OFICIAIS DA MESA:*')
    awards.slice(0, 4).forEach(aw => {
      lines.push(`${aw.emoji} *${aw.title}*: ${aw.recipientName} (${aw.stat})`)
    })
  }

  lines.push('')
  lines.push('📊 *BALANÇO DA MESA:*')
  lines.push(`🍽️ Total consumido: ${summary.totalFatias} ${itemPlural}`)
  lines.push(`📈 Média por pessoa: ${summary.mediaFatias} ${itemPlural}`)
  if (summary.lucroMesa > 0) {
    lines.push(
      `💸 *Prejuízo n${estab}:* R$ ${summary.lucroMesa.toFixed(2).replace('.', ',')} de prejuízo para o dono! 😂`
    )
  } else {
    lines.push(
      `🏪 *Vitória d${estab}:* Lucrou R$ ${Math.abs(summary.lucroMesa).toFixed(2).replace('.', ',')} da nossa mesa! 😅`
    )
  }

  lines.push('')
  lines.push(`🔥 Calcule seu rodízio também: ${brand?.appUrl || 'https://fatias.vercel.app/'}`)
  lines.push('⚡ Desenvolvido por alexon.dev • https://alexon.dev')
  return lines.join('\n')
}

// ── REAÇÕES FLUTUANTES EM TEMPO REAL ──────────────────────────
export interface LiveReaction {
  id: string
  emoji: string
  senderName: string
  timestamp: number
}

export async function sendRoomReaction(
  roomCode: string,
  emoji: string,
  senderName: string
): Promise<void> {
  const reactionId = 'react_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7)
  const reaction: LiveReaction = {
    id: reactionId,
    emoji,
    senderName,
    timestamp: Date.now(),
  }

  // 1. Notificar canal local e abas no mesmo navegador
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('fatia_local_reaction', { detail: reaction }))
  }
  const channel = getLocalChannel(roomCode)
  if (channel) {
    try {
      channel.postMessage({ type: 'reaction', reaction })
    } catch {
      // ignore
    }
  }

  // 2. Se Firebase estiver conectado, persistir efemeramente no banco
  if (isFirebaseConfigured && db) {
    try {
      const reactionsRef = ref(db, `rooms/${roomCode}/reactions/${reactionId}`)
      await set(reactionsRef, reaction)
    } catch (err) {
      console.warn('Erro ao enviar reação no Firebase:', err)
    }
  }
}

export function subscribeToRoomReactions(
  roomCode: string,
  onReaction: (reaction: LiveReaction) => void
): () => void {
  const seenIds = new Set<string>()

  // 1. Escuta local via CustomEvent
  const handleLocalEvent = (e: Event) => {
    const custom = e as CustomEvent<LiveReaction>
    if (custom.detail && !seenIds.has(custom.detail.id)) {
      seenIds.add(custom.detail.id)
      onReaction(custom.detail)
    }
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('fatia_local_reaction', handleLocalEvent)
  }

  // 2. Escuta via BroadcastChannel
  const channel = getLocalChannel(roomCode)
  const handleChannelMsg = (event: MessageEvent) => {
    if (event.data?.type === 'reaction' && event.data.reaction) {
      const react = event.data.reaction as LiveReaction
      if (!seenIds.has(react.id)) {
        seenIds.add(react.id)
        onReaction(react)
      }
    }
  }
  if (channel) {
    channel.addEventListener('message', handleChannelMsg)
  }

  // 3. Escuta via Firebase Realtime Database
  let offFirebase: (() => void) | null = null
  if (isFirebaseConfigured && db) {
    const reactionsRef = ref(db, `rooms/${roomCode}/reactions`)
    const unsub = onValue(reactionsRef, snapshot => {
      if (snapshot.exists()) {
        const data = snapshot.val() as Record<string, LiveReaction>
        const now = Date.now()
        Object.values(data).forEach(react => {
          // Reações dos últimos 8 segundos
          if (react && react.id && !seenIds.has(react.id) && now - react.timestamp < 8000) {
            seenIds.add(react.id)
            onReaction(react)
          }
        })
      }
    })
    offFirebase = unsub
  }

  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('fatia_local_reaction', handleLocalEvent)
    }
    if (channel) {
      channel.removeEventListener('message', handleChannelMsg)
    }
    if (offFirebase) {
      offFirebase()
    }
  }
}

