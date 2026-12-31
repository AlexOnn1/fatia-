/** Porções inteiras já comidas e quantos pedaços saíram da que está no prato agora. */
export function platePieces(eaten: number, size: number): { whole: number; gone: number } {
  return { whole: Math.floor(eaten / size), gone: eaten % size }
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
