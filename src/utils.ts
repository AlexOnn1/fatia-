import type { AppState, Calculation, TenantConfig } from './types'

/**
 * Preço médio de uma fatia de pizza avulsa no Brasil — 2026.
 * Base: pizza média ~R$68 dividida por 8 fatias = ~R$8,50/fatia.
 * Fonte: CNN Brasil / VR (gasto médio R$64–72/pedido, 2024-2025).
 */
export const PRECO_FATIA_REFERENCIA = 8.5

export function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  })
}

/** Para a fonte de título, em que o espaço comum depois de "R$" abre um buraco. */
export function headlineBRL(value: number): string {
  return formatBRL(value).replace('\u00a0', '\u2009')
}

export function calcular(
  { valorRodizio, fatias }: AppState,
  precoReferencia: number = PRECO_FATIA_REFERENCIA
): Calculation {
  const valorPago = valorRodizio
  const ref = precoReferencia > 0 ? precoReferencia : PRECO_FATIA_REFERENCIA

  if (valorPago <= 0) {
    return {
      porFatia: null,
      valorConsumido: null,
      lucro: null,
      fatiasParaEmpatar: null,
      status: 'neutro',
    }
  }

  const fatiasParaEmpatar = Math.ceil(valorPago / ref)

  if (fatias === 0) {
    return {
      porFatia: null,
      valorConsumido: 0,
      lucro: -valorPago,
      fatiasParaEmpatar,
      status: 'prejuizo',
    }
  }

  const porFatia = valorPago / fatias
  const valorConsumido = fatias * ref
  const lucro = valorConsumido - valorPago

  let status: Calculation['status']
  if (Math.abs(lucro) < 0.01) {
    status = 'empate'
  } else if (lucro > 0) {
    status = 'lucro'
  } else {
    status = 'prejuizo'
  }

  return { porFatia, valorConsumido, lucro, fatiasParaEmpatar, status }
}

/** Lê "69,90", "69.90", "R$ 1.234,50" ou "120". Devolve 0 quando não há valor. */
export function parseBRL(text: string): number {
  const clean = text.replace(/[^\d.,]/g, '')
  const decimal = clean.match(/[.,](\d{1,2})$/)
  const whole = (decimal ? clean.slice(0, decimal.index) : clean).replace(/\D/g, '')
  const value = Number(`${whole || '0'}.${decimal?.[1] ?? '0'}`)
  return Number.isFinite(value) ? Math.min(value, 9999.99) : 0
}

export function formatDecimal(value: number): string {
  return value.toFixed(2).replace('.', ',')
}

/** Estabelecimento com artigo: "a pizzaria", "o restaurante". */
export function establishmentLabel(brand?: TenantConfig): string {
  const type = brand?.establishmentType
  if (type === 'pizzaria' || type === 'churrascaria' || type === 'hamburgueria') return `a ${type}`
  return 'o restaurante'
}
