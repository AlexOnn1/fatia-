import { useEffect, useState } from 'react'

/** Relógio que atualiza a tela de tempos em tempos ("há 3 min"). */
export function useNow(interval: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), interval)
    return () => clearInterval(timer)
  }, [interval])
  return now
}
