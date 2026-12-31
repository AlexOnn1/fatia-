import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import createConfetti from 'canvas-confetti'
import { toBlob } from 'html-to-image'
import type { Room, RankedParticipant, TableSummary, PodiumAward } from '../types'
import {
  calculateAwards,
  generateWhatsAppShareText,
  reopenRoom,
} from '../services/roomService'
import { formatBRL } from '../utils'
import { AvatarImg } from './AvatarImg'
import { PodiumStage } from './PodiumStage'
import { ShareCards } from './ShareCards'
import { useBrand } from '../context/BrandContext'
import {
  playBronzeReveal,
  playSilverReveal,
  playSuspenseDrumRoll,
  playChampionReveal,
  triggerHaptic,
  isSoundMuted,
  toggleSound,
} from '../services/soundEffects'
import ui from './ui.module.css'
import s from './PodiumModal.module.css'

interface PodiumModalProps {
  room: Room
  ranking: RankedParticipant[]
  summary: TableSummary
  isHost: boolean
  onClose: () => void
  onLeaveRoom: () => void
}

export function PodiumModal({
  room,
  ranking,
  summary,
  isHost,
  onClose,
  onLeaveRoom,
}: PodiumModalProps) {
  const { brand, estab, formatUnits } = useBrand()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const confettiRef = useRef<ReturnType<typeof createConfetti.create> | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const calm = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const [generatingImages, setGeneratingImages] = useState(false)
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null)
  const awards: PodiumAward[] = useMemo(() => calculateAwards(room, brand), [room, brand])

  // Estados para animação de revelação estilo Kahoot
  // 0: Suspense inicial
  // 1: Revela 3º lugar
  // 2: Revela 2º lugar
  // 3: Suspense para o 1º lugar
  // 4: Revela 1º lugar (coroa + explosão)
  // 5: Revelação concluída (mostra prêmios, balanço e botões)
  const [revealStep, setRevealStep] = useState<number>(calm ? 5 : 0)
  const [isRevealing, setIsRevealing] = useState<boolean>(!calm)
  const [soundMuted, setSoundMuted] = useState<boolean>(isSoundMuted())

  const top1 = ranking[0]
  const top2 = ranking[1]
  const top3 = ranking[2]

  const handleToggleSound = () => {
    const newMuted = toggleSound()
    setSoundMuted(newMuted)
  }

  const skipAnimation = () => {
    setRevealStep(5)
    setIsRevealing(false)
  }

  const replayAnimation = () => {
    setRevealStep(0)
    setIsRevealing(true)
  }

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  // Disparo de confetes temáticos de cada etapa
  const fireConfetti = (type: 'bronze' | 'silver' | 'gold') => {
    // O <dialog> fica acima de tudo, então o confete precisa do próprio canvas aqui dentro.
    const canvas = canvasRef.current
    if (!canvas) return
    confettiRef.current ??= createConfetti.create(canvas, { resize: true, disableForReducedMotion: true })
    const confetti = confettiRef.current
    try {
      if (type === 'bronze') {
        confetti({
          particleCount: 55,
          angle: 60,
          spread: 60,
          origin: { x: 0.75, y: 0.7 },
          colors: ['#E8A87C', '#C38D64', '#FFD166'],
        })
      } else if (type === 'silver') {
        confetti({
          particleCount: 70,
          angle: 120,
          spread: 60,
          origin: { x: 0.25, y: 0.65 },
          colors: ['#E0E0E0', '#BDBDBD', '#4A90E2', '#FFFFFF'],
        })
      } else if (type === 'gold') {
        // Explosão central maciça de vitória
        confetti({
          particleCount: 160,
          spread: 100,
          origin: { x: 0.5, y: 0.55 },
          colors: ['#FFD166', '#FF6B6B', '#06D6A0', '#F4A261', '#E76F51', '#FFB703'],
        })

        // Tenta soltar emojis voadores se OffscreenCanvas estiver disponível
        try {
          if (typeof createConfetti.shapeFromText === 'function') {
            const pizzaShape = createConfetti.shapeFromText({ text: brand.item.emoji, scalar: 2 })
            const crownShape = createConfetti.shapeFromText({ text: '👑', scalar: 2 })
            const starShape = createConfetti.shapeFromText({ text: '⭐', scalar: 2 })
            confetti({
              shapes: [pizzaShape, crownShape, starShape],
              particleCount: 25,
              spread: 85,
              origin: { x: 0.5, y: 0.5 },
              scalar: 2,
            })
          }
        } catch {
          // ignore
        }

        // Canhões cruzados laterais logo após o impacto
        setTimeout(() => {
          confetti({
            particleCount: 80,
            angle: 60,
            spread: 75,
            origin: { x: 0.1, y: 0.6 },
            colors: ['#FFD166', '#FF6B6B', '#F4A261'],
          })
          confetti({
            particleCount: 80,
            angle: 120,
            spread: 75,
            origin: { x: 0.9, y: 0.6 },
            colors: ['#FFD166', '#06D6A0', '#FFB703'],
          })
        }, 320)
      }
    } catch {
      // ignore
    }
  }

  // Sequenciador automático da revelação estilo Kahoot
  useEffect(() => {
    if (!isRevealing) return

    const timers: ReturnType<typeof setTimeout>[] = []
    const has3 = ranking.length >= 3 && !!top3
    const has2 = ranking.length >= 2 && !!top2
    const has1 = ranking.length >= 1 && !!top1

    let currentTime = 900

    // 1. Revelar 3º lugar (Bronze)
    if (has3) {
      timers.push(
        setTimeout(() => {
          setRevealStep(1)
          playBronzeReveal()
          triggerHaptic([60, 40])
          fireConfetti('bronze')
        }, currentTime)
      )
      currentTime += 1800
    }

    // 2. Revelar 2º lugar (Prata)
    if (has2) {
      timers.push(
        setTimeout(() => {
          setRevealStep(2)
          playSilverReveal()
          triggerHaptic([80, 50, 80])
          fireConfetti('silver')
        }, currentTime)
      )
      currentTime += 1800
    }

    // 3. Suspense dramático para o Campeão com Rufar Autêntico de Tambores
    if (has1) {
      timers.push(
        setTimeout(() => {
          setRevealStep(3)
          playSuspenseDrumRoll()
          // Padrão de vibração tátil sincronizado com as baquetas rufando no tambor
          triggerHaptic([
            50, 150, 50, 130, 40, 110, 40, 90, 35, 75, 30, 60, 25, 45, 25, 35,
            20, 25, 20, 25, 20, 25, 20, 25, 20, 25, 120,
          ])
        }, currentTime)
      )
      currentTime += 2350 // Duração perfeita para o rufar crescer, estalar o rimshot e criar o silêncio de ouro

      // 4. Revelação do 1º lugar (Ouro)
      timers.push(
        setTimeout(() => {
          setRevealStep(4)
          playChampionReveal()
          triggerHaptic([120, 60, 120, 60, 250, 100, 300])
          fireConfetti('gold')
        }, currentTime)
      )
      currentTime += 2400
    }

    // 5. Finalizar sequência e liberar restante da tela
    timers.push(
      setTimeout(() => {
        setRevealStep(5)
        setIsRevealing(false)
      }, currentTime)
    )

    return () => {
      timers.forEach(clearTimeout)
    }
    // A sequência depende só de quantas pessoas há; mudanças na sala não podem reiniciá-la.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRevealing, ranking.length])

  const podiumRef = useRef<HTMLDivElement>(null)
  const rankingRef = useRef<HTMLDivElement>(null)

  const [cachedImages, setCachedImages] = useState<{
    podiumBlob: Blob
    rankingBlob: Blob
    podiumFile: File
    rankingFile: File
    cleanTitle: string
  } | null>(null)

  // Função auxiliar para gerar blobs e arquivos de imagem em alta definição
  const generateImagesAsync = useCallback(async () => {
    const podium = podiumRef.current
    const list = rankingRef.current
    if (!podium || !list) return null

    try {
      await document.fonts?.ready
    } catch {
      // ignore
    }

    const podiumBlob = await toBlob(podium, { quality: 0.95, pixelRatio: 2 })
    const rankingBlob = await toBlob(list, { quality: 0.95, pixelRatio: 2 })
    if (!podiumBlob || !rankingBlob) return null

    const cleanTitle = (room.name || room.code).replace(/[^a-zA-Z0-9]/g, '_').toLowerCase()
    const podiumFile = new File([podiumBlob], `${brand.slug}_${cleanTitle}_podio.png`, {
      type: 'image/png',
    })
    const rankingFile = new File([rankingBlob], `${brand.slug}_${cleanTitle}_ranking.png`, {
      type: 'image/png',
    })

    return { podiumBlob, rankingBlob, podiumFile, rankingFile, cleanTitle }
  }, [room.name, room.code, brand.slug])

  // Prepara as imagens uma vez, depois da revelação, para o compartilhamento não perder o toque.
  useEffect(() => {
    if (revealStep !== 5) return
    let active = true
    const timer = setTimeout(async () => {
      try {
        const res = await generateImagesAsync()
        if (res && active) {
          setCachedImages(res)
        }
      } catch (err) {
        console.warn('Pré-renderização de imagens:', err)
      }
    }, 450)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [revealStep, ranking, generateImagesAsync])

  // Função para salvar blob na pasta Downloads do dispositivo
  const saveBlobToDownloads = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.style.display = 'none'
    document.body.appendChild(a)
    a.click()
    setTimeout(() => {
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    }, 3000)
  }

  // Baixar as duas imagens em sequência com pequeno delay
  const triggerDownloadBoth = (pBlob: Blob, rBlob: Blob, prefix: string) => {
    saveBlobToDownloads(pBlob, `${brand.slug}_${prefix}_podio.png`)
    setTimeout(() => {
      saveBlobToDownloads(rBlob, `${brand.slug}_${prefix}_ranking.png`)
    }, 350)
  }

  // Abrir o WhatsApp (app nativo no mobile ou WhatsApp Web no desktop)
  const openWhatsAppUrl = (text: string) => {
    const encoded = encodeURIComponent(text)
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
    if (isMobile) {
      window.location.href = `whatsapp://send?text=${encoded}`
    } else {
      window.open(`https://api.whatsapp.com/send?text=${encoded}`, '_blank')
    }
  }

  // Compartilhar apenas texto no WhatsApp
  const handleShareWhatsAppTextOnly = () => {
    const text = generateWhatsAppShareText(room, ranking, summary, brand)
    navigator.clipboard?.writeText(text)
    setStatusFeedback('Texto copiado. Abrindo o WhatsApp…')

    setTimeout(() => {
      openWhatsAppUrl(text)
    }, 400)
  }

  // Compartilhar com imagens (Salva em Downloads e engatilha no WhatsApp)
  const handleShareWithImages = async () => {
    setGeneratingImages(true)
    setStatusFeedback('Preparando as imagens…')

    try {
      let images = cachedImages
      if (!images) {
        images = await generateImagesAsync()
      }

      if (!images) {
        throw new Error('Falha ao renderizar imagens do pódio e ranking.')
      }

      const { podiumBlob, rankingBlob, podiumFile, rankingFile, cleanTitle } = images
      const text = generateWhatsAppShareText(room, ranking, summary, brand)

      // Verificar suporte nativo de compartilhamento de múltiplos arquivos (celulares modernos via HTTPS)
      const canShareFiles =
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [podiumFile, rankingFile] })

      if (canShareFiles) {
        try {
          // 1. Aciona o Web Share imediatamente no clique do usuário (para não expirar o gesto)
          const sharePromise = navigator.share({
            title: `Resultado do rodízio: ${room.name}`,
            text,
            files: [podiumFile, rankingFile],
          })

          // 2. Dispara o download automático para a pasta Downloads do aparelho
          setTimeout(() => {
            triggerDownloadBoth(podiumBlob, rankingBlob, cleanTitle)
          }, 250)

          await sharePromise
          setStatusFeedback('Imagens compartilhadas e salvas em Downloads.')
          return
        } catch (shareErr) {
          if (shareErr instanceof Error && shareErr.name === 'AbortError') {
            setStatusFeedback('Imagens salvas em Downloads.')
            return
          }
          console.warn('Web Share falhou ou foi cancelado:', shareErr)
        }
      }

      // Fallback para desktop ou navegadores sem envio nativo direto de arquivos:
      // 1. Salva automaticamente as duas imagens na pasta Downloads
      triggerDownloadBoth(podiumBlob, rankingBlob, cleanTitle)

      // 2. Copia o resumo em texto para a área de transferência
      navigator.clipboard?.writeText(text)
      setStatusFeedback('Imagens salvas em Downloads. Anexe na conversa que vai abrir.')

      // 3. Abre o WhatsApp com o texto pronto
      setTimeout(() => {
        openWhatsAppUrl(text)
      }, 700)
    } catch (err) {
      console.error('Erro ao compartilhar imagens:', err)
      setStatusFeedback('As imagens falharam. Abrindo o WhatsApp só com o texto…')
      handleShareWhatsAppTextOnly()
    } finally {
      setGeneratingImages(false)
      setTimeout(() => setStatusFeedback(null), 5000)
    }
  }

  // Baixar diretamente as duas imagens avulsas
  const handleDownloadImages = async () => {
    setGeneratingImages(true)
    setStatusFeedback('Preparando as imagens…')

    try {
      let images = cachedImages
      if (!images) {
        images = await generateImagesAsync()
      }

      if (images) {
        triggerDownloadBoth(images.podiumBlob, images.rankingBlob, images.cleanTitle)
        setStatusFeedback('Pódio e placar salvos em Downloads.')
      }
    } catch (err) {
      console.error(err)
      setStatusFeedback('Não deu para gerar as imagens. Tente de novo.')
    } finally {
      setGeneratingImages(false)
      setTimeout(() => setStatusFeedback(null), 3500)
    }
  }

  const handleReopen = async () => {
    await reopenRoom(room.code)
    onClose()
  }

  const line = [
    'Hora de contar as caixas',
    `3º lugar: ${top3?.name ?? ''}`,
    `2º lugar: ${top2?.name ?? ''}`,
    'E quem comeu mais foi…',
    `${top1?.name ?? ''} levou a mesa!`,
    `${top1?.name ?? ''} levou a mesa!`,
  ][revealStep]

  return (
    <dialog
      ref={dialogRef}
      className={s.podium}
      aria-labelledby="podio-titulo"
      onCancel={e => {
        e.preventDefault()
        onClose()
      }}
    >
      <canvas ref={canvasRef} className={s.confetti} aria-hidden="true" />
      <div className={s.bar}>
        <p>{room.name}</p>
        <button type="button" className={ui.ghost} onClick={handleToggleSound}>
          {soundMuted ? 'Ligar som' : 'Desligar som'}
        </button>
        <button type="button" className={ui.ghost} onClick={isRevealing ? skipAnimation : replayAnimation}>
          {isRevealing ? 'Pular' : 'Rever'}
        </button>
        <button type="button" className={ui.close} onClick={onClose} aria-label="Fechar o pódio">
          ×
        </button>
      </div>

      <div className={s.scene} data-done={revealStep === 5}>
        <h2 id="podio-titulo" className={ui.title} aria-live="polite">
          {line}
        </h2>
        <PodiumStage ranking={ranking} step={revealStep} />
      </div>

      {revealStep === 5 && (
        <div className={s.after}>
          <div className={s.share}>
            <p className={s.verdict}>
              {formatUnits(summary.totalFatias)} na mesa.{' '}
              {summary.lucroMesa >= 0 ? (
                <>
                  Vocês deram <b>{formatBRL(summary.lucroMesa)}</b> de prejuízo pr{estab}.
                </>
              ) : (
                <>
                  Dessa vez {estab} ganhou <b>{formatBRL(-summary.lucroMesa)}</b>.
                </>
              )}
            </p>
            <button
              type="button"
              className={ui.secondary}
              onClick={handleShareWithImages}
              disabled={generatingImages}
            >
              Mandar no WhatsApp
            </button>
            <div className={s.minor}>
              <button
                type="button"
                className={ui.ghost}
                onClick={handleDownloadImages}
                disabled={generatingImages}
              >
                Baixar imagens
              </button>
              <button type="button" className={ui.ghost} onClick={handleShareWhatsAppTextOnly}>
                Mandar só texto
              </button>
            </div>
            <p role="status">{statusFeedback}</p>
          </div>

          {awards.length > 0 && (
            <section className={`${ui.paper} ${s.awards}`} aria-labelledby="premios">
              <h3 id="premios" className={ui.paperTitle}>
                Prêmios da noite
              </h3>
              <ul>
                {awards.map(aw => (
                  <li key={aw.title}>
                    <AvatarImg avatarId={aw.recipientEmoji} alt="" className={s.avatar} />
                    <div>
                      <b>
                        {aw.title}: {aw.recipientName}
                      </b>
                      <p>{aw.description}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className={s.minor}>
            {isHost && (
              <button type="button" className={ui.ghost} onClick={handleReopen}>
                Reabrir a mesa
              </button>
            )}
            <button type="button" className={ui.ghost} onClick={onLeaveRoom}>
              Sair da mesa
            </button>
          </div>
        </div>
      )}

      <ShareCards
        podiumRef={podiumRef}
        rankingRef={rankingRef}
        room={room}
        ranking={ranking}
        summary={summary}
        awards={awards}
      />
    </dialog>
  )
}
