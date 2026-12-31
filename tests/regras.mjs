/* Confere database.rules.json no emulador, sem tocar no banco real:
   npx firebase-tools emulators:exec --only database --project demo-fatia "node tests/regras.mjs" */
const HOST = 'http://127.0.0.1:9000'
const code = 'T' + Math.random().toString(36).slice(2, 12).toUpperCase().padEnd(4, 'X').slice(0, 4)
const now = Date.now()

async function call(method, path, body) {
  const res = await fetch(`${HOST}/${path}.json?ns=demo-fatia-default-rtdb`, { method, body: body === undefined ? undefined : JSON.stringify(body) })
  return res.ok
}
let failed = 0
async function expect(allowed, name, method, path, body) {
  const ok = (await call(method, path, body)) === allowed
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${allowed ? 'permite' : 'nega'}: ${name}`)
}
const person = (id, over) => ({ id, name: 'Bia', emoji: 'avatar_09', fatias: 0, isHost: false, joinedAt: now, updatedAt: now, ...over })
const act = (id, over) => ({ id, timestamp: now, kind: 'join', participantId: 'p_bia', participantName: 'Bia', participantEmoji: 'avatar_09', text: 'entrou', ...over })
const room = {
  id: code, code, name: 'Sexta', valorRodizio: 69.9, precoFatiaReferencia: 8.5, createdAt: now, status: 'active',
  participants: { p_alex: person('p_alex', { name: 'Alex', isHost: true }) },
  activities: { act_1: act('act_1') },
}
const R = `rooms/${code}`

await expect(false, 'participante em sala que não existe', 'PATCH', `${R}/participants/p_bia`, person('p_bia'))
await expect(false, 'sala com campo desconhecido', 'PUT', R, { ...room, lixo: 'x'.repeat(5000) })
await expect(false, 'sala com preço em texto', 'PUT', R, { ...room, valorRodizio: 'abc' })
await expect(true, 'abrir mesa', 'PUT', R, room)
await expect(true, 'ler a mesa pelo código', 'GET', R)
await expect(true, 'entrar', 'PATCH', `${R}/participants/p_bia`, person('p_bia'))
await expect(true, 'registrar lance', 'PUT', `${R}/activities/act_2`, act('act_2'))
await expect(true, 'comer, com lance junto', 'PATCH', R, {
  'participants/p_bia/fatias': 3, 'participants/p_bia/updatedAt': now, 'participants/p_bia/streak': 1,
  'participants/p_bia/streakAt': now, 'activities/act_3': act('act_3', { kind: 'pass', participant2Id: 'p_alex', participant2Name: 'Alex', participant2Emoji: 'avatar_02', value: 3 }),
})
await expect(true, 'contar como a versão antiga do app', 'PATCH', R, {
  'participants/p_bia/fatias': 4, 'participants/p_bia/updatedAt': now, 'participants/p_bia/name': 'Bia', 'participants/p_bia/emoji': 'avatar_09',
})
await expect(true, 'marcar presença', 'PUT', `${R}/participants/p_bia/online`, true)
await expect(true, 'reagir', 'PUT', `${R}/reactions/react_1_a`, { id: 'react_1_a', emoji: '🔥', senderName: 'Bia', timestamp: now })
await expect(true, 'encerrar', 'PATCH', R, { status: 'finished' })
await expect(true, 'reabrir', 'PATCH', R, { status: 'active' })

await expect(false, 'listar todas as salas', 'GET', 'rooms')
await expect(false, 'ler a raiz', 'GET', '')
await expect(false, 'apagar tudo', 'DELETE', 'rooms')
await expect(false, 'apagar a mesa', 'DELETE', R)
await expect(false, 'sobrescrever a mesa', 'PUT', R, room)
await expect(false, 'apagar uma pessoa', 'DELETE', `${R}/participants/p_bia`)
await expect(false, 'apagar as pessoas', 'DELETE', `${R}/participants`)
await expect(false, 'apagar a contagem', 'DELETE', `${R}/participants/p_bia/fatias`)
await expect(false, 'trocar o nome de alguém', 'PUT', `${R}/participants/p_bia/name`, 'Outra')
await expect(false, 'virar dono da mesa', 'PUT', `${R}/participants/p_bia/isHost`, true)
await expect(false, 'entrar já como dono', 'PATCH', `${R}/participants/p_mau`, person('p_mau', { isHost: true }))
await expect(false, 'entrar pela metade', 'PUT', `${R}/participants/p_mau/online`, true)
await expect(false, 'contagem negativa', 'PUT', `${R}/participants/p_bia/fatias`, -5)
await expect(false, 'contagem absurda', 'PUT', `${R}/participants/p_bia/fatias`, 1e9)
await expect(false, 'contagem em texto', 'PUT', `${R}/participants/p_bia/fatias`, 'mil')
await expect(false, 'mudar o preço da mesa', 'PUT', `${R}/valorRodizio`, 1)
await expect(false, 'status inventado', 'PUT', `${R}/status`, 'hackeada')
await expect(false, 'reescrever um lance', 'PUT', `${R}/activities/act_2`, act('act_2', { text: 'mentira' }))
await expect(false, 'lance gigante', 'PUT', `${R}/activities/act_9`, act('act_9', { text: 'x'.repeat(5000) }))
await expect(false, 'gravar fora das salas', 'PUT', 'outra', 1)

console.log(failed ? `${failed} falharam` : 'Todas passaram')
process.exitCode = failed ? 1 : 0
