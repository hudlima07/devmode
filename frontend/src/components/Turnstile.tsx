import { useEffect, useRef } from 'react'
import { TURNSTILE_SITE_KEY } from '../api'

/* ---------------- Cloudflare Turnstile (anti-robô) ----------------
   Só aparece com VITE_TURNSTILE_SITE_KEY. O token vai pro servidor, que
   valida na Cloudflare — o front nunca decide se é robô. Sem chave
   (dev/demo), valem honeypot + rate limit do servidor. */
declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opcoes: Record<string, unknown>) => string
      remove: (id: string) => void
      reset: (id?: string) => void
    }
  }
}
let turnstileScript: Promise<void> | null = null
function carregarTurnstile(): Promise<void> {
  if (window.turnstile) return Promise.resolve()
  if (!turnstileScript) {
    turnstileScript = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.async = true
      script.onload = () => resolve()
      script.onerror = () => reject(new Error('turnstile'))
      document.head.appendChild(script)
    })
  }
  return turnstileScript
}
export function Turnstile({ acao, aoMudar }: { acao: string; aoMudar: (token: string) => void }) {
  const caixa = useRef<HTMLDivElement>(null)
  const aoMudarRef = useRef(aoMudar)
  aoMudarRef.current = aoMudar
  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !caixa.current) return
    let id: string | undefined
    let vivo = true
    carregarTurnstile().then(() => {
      if (!vivo || !caixa.current || !window.turnstile) return
      id = window.turnstile.render(caixa.current, {
        sitekey: TURNSTILE_SITE_KEY,
        action: acao,
        theme: 'auto',
        callback: (token: string) => aoMudarRef.current(token),
        'expired-callback': () => aoMudarRef.current(''),
        'error-callback': () => aoMudarRef.current(''),
      })
    }).catch(() => aoMudarRef.current(''))
    return () => {
      vivo = false
      if (id && window.turnstile) window.turnstile.remove(id)
    }
  }, [acao])
  if (!TURNSTILE_SITE_KEY) return null
  return <div className="turnstile-caixa" ref={caixa} aria-label="Verificação anti-robô" />
}

