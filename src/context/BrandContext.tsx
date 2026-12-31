import React, { createContext, useContext, useEffect, useState, useMemo } from 'react'
import type { TenantConfig } from '../types'
import { getActiveTenant, TENANT_REGISTRY } from '../config/tenantConfig'
import { establishmentLabel } from '../utils'

export type FinancialStatus = 'neutral' | 'neutro' | 'prejuizo' | 'empate' | 'lucro'

interface BrandContextType {
  brand: TenantConfig
  formatUnits: (count: number) => string
  /** "2 pizzas e 3 fatias" */
  formatWhole: (count: number) => string
  formatConsumed: (count: number) => string
  /** "a pizzaria", "o restaurante"... */
  estab: string
  setTenantId: (id: string) => void
  userFinancialStatus: FinancialStatus
  setUserFinancialStatus: (status: FinancialStatus) => void
  cascadeTotalFatias: number
  setCascadeTotalFatias: (count: number) => void
  cascadeGroupSize: number
  setCascadeGroupSize: (size: number) => void
}

const BrandContext = createContext<BrandContextType | undefined>(undefined)

export function BrandProvider({ children }: { children: React.ReactNode }) {
  const [brand, setBrand] = useState<TenantConfig>(() => getActiveTenant())
  const [userFinancialStatus, setUserFinancialStatus] = useState<FinancialStatus>('neutral')
  const [cascadeTotalFatias, setCascadeTotalFatias] = useState<number>(0)
  const [cascadeGroupSize, setCascadeGroupSize] = useState<number>(1)

  const setTenantId = (id: string) => {
    if (TENANT_REGISTRY[id]) {
      setBrand(TENANT_REGISTRY[id])
    }
  }

  // Injetar variáveis CSS dinamicamente no :root
  useEffect(() => {
    const root = document.documentElement
    const theme = brand.theme

    root.style.setProperty('--tomate', theme.primary)
    root.style.setProperty('--mesa', theme.primaryDark)
    root.style.setProperty('--massa', theme.secondary)
    root.style.setProperty('--queijo', theme.accent)
    root.style.setProperty('--prato', theme.bg)
    root.style.setProperty('--papel', theme.surface)
    root.style.setProperty('--papel-2', theme.surfaceAlt)
    root.style.setProperty('--tinta', theme.dark)
    root.style.setProperty('--tinta-2', theme.darkMid)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.primaryDark)

    // Atualizar título da página
    document.title = `${brand.appName}: ${brand.tagline.replace(/★/g, '').trim()}`
  }, [brand])

  const formatUnits = useMemo(() => {
    return (count: number) => {
      const isSingle = count === 1
      return `${count} ${isSingle ? brand.item.singular : brand.item.plural}`
    }
  }, [brand.item.singular, brand.item.plural])

  const formatWhole = useMemo(() => {
    const { singular, plural, gender, size } = brand.item.whole
    return (count: number) => {
      const whole = Math.floor(count / size)
      const rest = count % size
      if (whole === 0) return `${rest} de ${size} ${brand.item.plural} d${gender} primeir${gender} ${singular}`
      const text = `${whole} ${whole === 1 ? singular : plural}`
      return rest === 0 ? `${text} inteir${gender}${whole === 1 ? '' : 's'}` : `${text} e ${formatUnits(rest)}`
    }
  }, [brand.item, formatUnits])

  const formatConsumed = useMemo(() => {
    return (count: number) => {
      const isSingle = count === 1
      const unit = isSingle ? brand.item.singular : brand.item.plural
      const action = brand.item.unitGender === 'o' ? (isSingle ? 'comido' : 'comidos') : (isSingle ? 'comida' : 'comidas')
      return `${count} ${unit} ${action}`
    }
  }, [brand.item.singular, brand.item.plural, brand.item.unitGender])

  const value = useMemo(
    () => ({
      brand,
      formatUnits,
      formatWhole,
      formatConsumed,
      estab: establishmentLabel(brand),
      setTenantId,
      userFinancialStatus,
      setUserFinancialStatus,
      cascadeTotalFatias,
      setCascadeTotalFatias,
      cascadeGroupSize,
      setCascadeGroupSize,
    }),
    [brand, formatUnits, formatWhole, formatConsumed, userFinancialStatus, cascadeTotalFatias, cascadeGroupSize]
  )

  return <BrandContext.Provider value={value}>{children}</BrandContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useBrand(): BrandContextType {
  const context = useContext(BrandContext)
  if (!context) {
    throw new Error('useBrand deve ser utilizado dentro de um BrandProvider')
  }
  return context
}
