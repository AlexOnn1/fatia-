export interface SoloState {
  valorRodizio: number
  fatias: number
  /** Preço da unidade avulsa usado na conta. */
  referencia: number
}

const KEY = 'fatia_solo_'
// Um rodízio dura uma noite; depois disso a conta começa do zero.
const MAX_AGE = 12 * 60 * 60 * 1000

export function loadSolo(brandId: string, now = Date.now()): SoloState | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY + brandId) ?? 'null')
    if (!saved || now - saved.savedAt > MAX_AGE) return null
    const { valorRodizio, fatias, referencia } = saved
    if (![valorRodizio, fatias, referencia].every(Number.isFinite)) return null
    return { valorRodizio, fatias, referencia }
  } catch {
    return null
  }
}

export function saveSolo(brandId: string, state: SoloState): void {
  try {
    localStorage.setItem(KEY + brandId, JSON.stringify({ ...state, savedAt: Date.now() }))
  } catch {
    // Sem armazenamento, a conta só não sobrevive a um recarregamento.
  }
}
