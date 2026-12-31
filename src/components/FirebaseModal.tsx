import { useState } from 'react'
import {
  isFirebaseConfigured,
  activeFirebaseConfig,
  saveCustomFirebaseConfig,
  clearCustomFirebaseConfig,
  type FirebaseConfigData,
} from '../services/firebase'
import { Modal } from './Modal'
import ui from './ui.module.css'
import s from './FirebaseModal.module.css'

interface FirebaseModalProps {
  onClose: () => void
}

export function FirebaseModal({ onClose }: FirebaseModalProps) {
  const [apiKey, setApiKey] = useState(activeFirebaseConfig.apiKey || '')
  const [authDomain, setAuthDomain] = useState(activeFirebaseConfig.authDomain || '')
  const [databaseURL, setDatabaseURL] = useState(activeFirebaseConfig.databaseURL || '')
  const [projectId, setProjectId] = useState(activeFirebaseConfig.projectId || '')
  const [storageBucket, setStorageBucket] = useState(activeFirebaseConfig.storageBucket || '')
  const [messagingSenderId, setMessagingSenderId] = useState(activeFirebaseConfig.messagingSenderId || '')
  const [appId, setAppId] = useState(activeFirebaseConfig.appId || '')
  const [jsonInput, setJsonInput] = useState('')
  const [jsonError, setJsonError] = useState(false)
  const [copiedRules, setCopiedRules] = useState(false)

  const handleJsonPaste = () => {
    try {
      // Procurar por objeto JSON ou propriedades soltas
      const jsonMatch = jsonInput.match(/\{[\s\S]*\}/)
      const targetStr = jsonMatch ? jsonMatch[0] : jsonInput
      // Limpar se tiver const firebaseConfig =
      const cleaned = targetStr
        .replace(/(['"])?([a-zA-Z0-9_]+)(['"])?:/g, '"$2":')
        .replace(/'/g, '"')

      const parsed = JSON.parse(cleaned)
      if (parsed.apiKey) setApiKey(parsed.apiKey)
      if (parsed.authDomain) setAuthDomain(parsed.authDomain)
      if (parsed.databaseURL) setDatabaseURL(parsed.databaseURL)
      if (parsed.projectId) setProjectId(parsed.projectId)
      if (parsed.storageBucket) setStorageBucket(parsed.storageBucket)
      if (parsed.messagingSenderId) setMessagingSenderId(parsed.messagingSenderId)
      if (parsed.appId) setAppId(parsed.appId)
      setJsonError(false)
    } catch {
      setJsonError(true)
    }
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    const config: FirebaseConfigData = {
      apiKey: apiKey.trim(),
      authDomain: authDomain.trim(),
      databaseURL: databaseURL.trim(),
      projectId: projectId.trim(),
      storageBucket: storageBucket.trim(),
      messagingSenderId: messagingSenderId.trim(),
      appId: appId.trim(),
    }
    saveCustomFirebaseConfig(config)
  }

  const handleClear = () => {
    if (confirm('Deseja remover a configuração personalizada do Firebase?')) {
      clearCustomFirebaseConfig()
    }
  }

  const copyRules = () => {
    const rules = `{\n  "rules": {\n    "rooms": {\n      ".read": true,\n      ".write": true\n    }\n  }\n}`
    navigator.clipboard?.writeText(rules)
    setCopiedRules(true)
    setTimeout(() => setCopiedRules(false), 2000)
  }

  const fields = [
    { id: 'fb-key', label: 'API Key', value: apiKey, set: setApiKey, required: true },
    { id: 'fb-db', label: 'Database URL', value: databaseURL, set: setDatabaseURL, required: true, type: 'url' },
    { id: 'fb-project', label: 'Project ID', value: projectId, set: setProjectId, required: true },
    { id: 'fb-auth', label: 'Auth Domain (opcional)', value: authDomain, set: setAuthDomain },
  ]

  return (
    <Modal title="Conectar outros celulares" onClose={onClose}>
      <div className={ui.actions}>
        <p>A mesa ao vivo usa um banco gratuito do Firebase. Leva uns dois minutos:</p>
        <ol className={s.steps}>
          <li>
            Crie um projeto no{' '}
            <a href="https://console.firebase.google.com" target="_blank" rel="noreferrer">
              Firebase Console
            </a>
            .
          </li>
          <li>Em Build, abra Realtime Database e crie o banco.</li>
          <li>
            Na aba Regras, libere as salas.{' '}
            <button type="button" className={s.inline} onClick={copyRules}>
              {copiedRules ? 'Regras copiadas' : 'Copiar regras'}
            </button>
          </li>
          <li>Nas configurações do projeto, adicione um app Web e traga as credenciais.</li>
        </ol>

        <details>
          <summary>Colar o bloco firebaseConfig inteiro</summary>
          <div className={ui.actions}>
            <textarea
              className={ui.input}
              aria-label="Bloco firebaseConfig"
              value={jsonInput}
              onChange={e => setJsonInput(e.target.value)}
              rows={4}
            />
            {jsonError && (
              <p className={ui.error} role="alert">
                Não deu para ler esse bloco. Preencha os campos abaixo.
              </p>
            )}
            <button type="button" className={ui.secondary} onClick={handleJsonPaste}>
              Preencher os campos
            </button>
          </div>
        </details>

        <form onSubmit={handleSave} className={ui.actions}>
          {fields.map(f => (
            <div key={f.id} className={ui.field}>
              <label className={ui.label} htmlFor={f.id}>
                {f.label}
              </label>
              <input
                id={f.id}
                className={ui.input}
                type={f.type ?? 'text'}
                value={f.value}
                onChange={e => f.set(e.target.value)}
                required={f.required}
                autoComplete="off"
              />
            </div>
          ))}
          <button type="submit" className={ui.primary}>
            Salvar e conectar
          </button>
          {isFirebaseConfigured && (
            <button type="button" className={ui.ghost} onClick={handleClear}>
              Remover configuração
            </button>
          )}
        </form>
      </div>
    </Modal>
  )
}
