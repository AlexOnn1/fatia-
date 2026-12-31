import type { Participant } from './types'

export interface Duel {
  rival: Participant
  text: string
  /** Disputa a uma unidade de distância ou empatada. */
  hot: boolean
}

/** O rival que importa agora: quem está logo à frente ou, para quem lidera, quem vem atrás. */
export function findDuel(ranking: Participant[], myId: string, units: (n: number) => string): Duel | null {
  const index = ranking.findIndex(p => p.id === myId)
  const me = ranking[index]
  const rival = ranking[index === 0 ? 1 : index - 1]
  if (!me || !rival) return null
  const gap = Math.abs(rival.fatias - me.fatias)
  if (gap === 0) return { rival, hot: me.fatias > 0, text: `Empate com ${rival.name}. A próxima decide.` }
  if (index === 0) return { rival, hot: gap === 1, text: `Você lidera. ${rival.name} está ${units(gap)} atrás.` }
  return {
    rival,
    hot: gap === 1,
    text: `Mais ${units(gap + 1)} e você passa ${rival.name}.`,
  }
}
