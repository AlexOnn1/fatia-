import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { roomUrl } from '../utils/links'
import { Modal } from './Modal'
import ui from './ui.module.css'
import s from './QrCodeModal.module.css'

interface QrCodeModalProps {
  roomCode: string
  roomName: string
  onClose: () => void
}

export function QrCodeModal({ roomCode, roomName, onClose }: QrCodeModalProps) {
  const [src, setSrc] = useState('')
  const [feedback, setFeedback] = useState('')
  const url = roomUrl(roomCode)

  useEffect(() => {
    QRCode.toDataURL(url, { width: 640, margin: 1, color: { dark: '#2b1418', light: '#ffffff' } })
      .then(setSrc)
      .catch(() => setFeedback('Não deu para gerar o QR Code. Use o código abaixo.'))
  }, [url])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setFeedback('Link copiado')
    } catch {
      setFeedback('Não deu para copiar. Passe o código da mesa.')
    }
  }

  return (
    <Modal title={roomName} onClose={onClose}>
      <div className={ui.actions}>
        <p>Aponte a câmera do celular para sentar à mesa.</p>
        <div className={s.qr}>{src && <img src={src} alt={`QR Code da mesa ${roomCode}`} />}</div>
        <p className={s.code}>{roomCode}</p>
        <button type="button" className={ui.primary} onClick={copy}>
          Copiar link do convite
        </button>
        <p role="status" className={ui.hint}>
          {feedback}
        </p>
      </div>
    </Modal>
  )
}
