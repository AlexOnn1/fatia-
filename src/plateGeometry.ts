export const MAX_PIECES = 40
const DEFAULT_PIECES = 8

/** Em quantos pedaços a comida é cortada e quantos já saíram do prato. */
export function platePieces(goal: number | null, eaten: number): { pieces: number; gone: number } {
  if (!goal || goal < 1) return { pieces: DEFAULT_PIECES, gone: Math.min(eaten, DEFAULT_PIECES) }
  const pieces = Math.min(goal, MAX_PIECES)
  if (eaten >= goal) return { pieces, gone: pieces }
  // Com metas acima do limite, um pedaço vale mais de uma unidade; o último só sai no empate.
  return { pieces, gone: Math.min(pieces - 1, Math.floor((eaten / goal) * pieces)) }
}

/** Fatia de um círculo, a partir do topo, no sentido horário. */
export function wedgePath(index: number, total: number, cx: number, cy: number, r: number): string {
  if (total === 1) return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`
  const point = (i: number) => {
    const a = (i / total) * Math.PI * 2 - Math.PI / 2
    return `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`
  }
  return `M${cx} ${cy}L${point(index)}A${r} ${r} 0 0 1 ${point(index + 1)}Z`
}
