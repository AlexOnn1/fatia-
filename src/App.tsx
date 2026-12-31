import { lazy, Suspense, useState } from 'react'
import {
  FaEnvelope,
  FaGithub,
  FaGlobe,
  FaInstagram,
  FaLinkedinIn,
  FaMapMarkerAlt,
  FaLightbulb,
  FaRegLightbulb,
  FaVolumeMute,
  FaVolumeUp,
  FaWhatsapp,
} from 'react-icons/fa'
import type { SocialLink } from './types'
import { getSavedParticipant } from './services/session'
import { isSoundMuted, toggleSound } from './services/soundEffects'
import { BrandProvider, useBrand } from './context/BrandContext'
import { SoloMode } from './components/SoloMode'
import { Tablecloth } from './components/Tablecloth'
import { appPath } from './utils/links'
import { useWakeLock } from './utils/wakeLock'
import ui from './components/ui.module.css'
import s from './App.module.css'

// O Firebase só é baixado por quem abre uma mesa.
const loadRoom = () => import('./components/RoomMode')
const RoomMode = lazy(() => loadRoom().then(m => ({ default: m.RoomMode })))

const SOCIAL_ICONS: Record<SocialLink['type'], typeof FaGlobe> = {
  github: FaGithub,
  linkedin: FaLinkedinIn,
  instagram: FaInstagram,
  whatsapp: FaWhatsapp,
  website: FaGlobe,
  maps: FaMapMarkerAlt,
  email: FaEnvelope,
}

function AppContent() {
  const { brand, setCascadeTotalFatias, setCascadeGroupSize } = useBrand()
  const wake = useWakeLock()
  const [muted, setMuted] = useState(isSoundMuted)
  const [mode, setMode] = useState<'solo' | 'room'>(() =>
    new URLSearchParams(window.location.search).has('sala') || getSavedParticipant() ? 'room' : 'solo'
  )

  const changeMode = (next: 'solo' | 'room') => {
    if (next === mode) return
    setCascadeTotalFatias(0)
    setCascadeGroupSize(1)
    if (next === 'solo') window.history.replaceState(null, '', appPath())
    setMode(next)
  }

  const price = brand.appName.endsWith('$')

  return (
    <>
      <Tablecloth />
      <header className={s.header}>
        <p className={s.wordmark}>
          {brand.logoImageUrl ? (
            <img src={brand.logoImageUrl} alt={brand.appName} />
          ) : price ? (
            <>
              {brand.appName.slice(0, -1)}
              <span>$</span>
            </>
          ) : (
            brand.appName
          )}
        </p>

        <nav className={s.modes} aria-label="Modo">
          <button type="button" aria-pressed={mode === 'solo'} onClick={() => changeMode('solo')}>
            Só eu
          </button>
          <button
            type="button"
            aria-pressed={mode === 'room'}
            onClick={() => changeMode('room')}
            onPointerEnter={loadRoom}
          >
            Com a mesa
          </button>
        </nav>

        <div className={s.tools}>
          <button
            type="button"
            onClick={() => setMuted(toggleSound())}
            aria-pressed={!muted}
            aria-label="Som"
            title={muted ? 'Som desligado' : 'Som ligado'}
          >
            {muted ? <FaVolumeMute aria-hidden /> : <FaVolumeUp aria-hidden />}
          </button>
          {wake.isSupported && (
            <button
              type="button"
              onClick={wake.toggleWakeLock}
              aria-pressed={wake.isActive}
              aria-label="Manter a tela acesa"
              title={wake.isActive ? 'A tela vai ficar acesa' : 'Manter a tela acesa'}
            >
              {wake.isActive ? <FaLightbulb aria-hidden /> : <FaRegLightbulb aria-hidden />}
            </button>
          )}
        </div>
      </header>

      <main className={s.main}>
        {mode === 'solo' ? (
          <SoloMode />
        ) : (
          <Suspense fallback={<p className={ui.title}>Arrumando a mesa…</p>}>
            <RoomMode />
          </Suspense>
        )}
      </main>

      <footer className={s.footer}>
        <p>
          {brand.item.referenceNote}
          {brand.footer.showDevCredits && brand.footer.devUrl && (
            <>
              . Feito por{' '}
              <a href={brand.footer.devUrl} target="_blank" rel="noopener noreferrer">
                {brand.footer.devName}
              </a>
            </>
          )}
        </p>
        <div className={s.social}>
          {brand.footer.socialLinks?.map(link => {
            const Icon = SOCIAL_ICONS[link.type]
            return (
              <a
                key={link.type + link.url}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={link.label || link.type}
              >
                <Icon aria-hidden />
              </a>
            )
          })}
        </div>
      </footer>
    </>
  )
}

export default function App() {
  return (
    <BrandProvider>
      <AppContent />
    </BrandProvider>
  )
}
