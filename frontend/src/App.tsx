import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import type { Tema } from './comum'
import { LojaPagina } from './pages/LojaPagina'

/* Painel e confirmação de e-mail fora do bundle da loja:
   quem só veio comprar não baixa o código do lojista. */
const Admin = lazy(() =>
  import('./pages/Admin').then((m) => ({ default: m.Admin })),
)
const ConfirmarEmail = lazy(() =>
  import('./pages/ConfirmarEmail').then((m) => ({ default: m.ConfirmarEmail })),
)

type Rota = 'loja' | 'admin' | 'confirmar'

function rotaAtual(): Rota {
  const hash = window.location.hash
  // Hash explícito manda: "#/" sempre volta pra loja, mesmo se o pathname
  // ainda for /confirmar-email ou /admin (link do e-mail, URL direta).
  if (hash === '#/admin') return 'admin'
  if (hash.startsWith('#/confirmar-email')) return 'confirmar'
  if (hash.startsWith('#/')) return 'loja'
  if (window.location.pathname === '/admin') return 'admin'
  if (window.location.pathname === '/confirmar-email') return 'confirmar'
  return 'loja'
}

/* Tema: ?tema=claro|escuro > escolha manual salva > preferência do sistema.
   Botão manual grava a escolha; sem escolha, acompanha o sistema. */
function temaInicial(): Tema {
  const forcado = new URLSearchParams(window.location.search).get('tema')
  if (forcado === 'claro' || forcado === 'escuro') return forcado
  const salvo = localStorage.getItem('devmode-tema')
  if (salvo === 'claro' || salvo === 'escuro') return salvo
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro'
}

export default function App() {
  const [rota, setRota] = useState<Rota>(rotaAtual)
  const [tema, setTema] = useState<Tema>(temaInicial)

  useEffect(() => {
    const ouvir = () => setRota(rotaAtual())
    window.addEventListener('hashchange', ouvir)
    window.addEventListener('popstate', ouvir)
    return () => {
      window.removeEventListener('hashchange', ouvir)
      window.removeEventListener('popstate', ouvir)
    }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.tema = tema
  }, [tema])

  // Sem escolha manual salva (e sem ?tema=), acompanha o sistema ao vivo.
  useEffect(() => {
    const midia = window.matchMedia('(prefers-color-scheme: dark)')
    const ouvir = (e: MediaQueryListEvent) => {
      if (localStorage.getItem('devmode-tema')) return
      if (new URLSearchParams(window.location.search).get('tema')) return
      setTema(e.matches ? 'escuro' : 'claro')
    }
    midia.addEventListener('change', ouvir)
    return () => midia.removeEventListener('change', ouvir)
  }, [])

  const alternarTema = useCallback(() => {
    setTema((atual) => {
      const novo: Tema = atual === 'claro' ? 'escuro' : 'claro'
      localStorage.setItem('devmode-tema', novo)
      return novo
    })
  }, [])

  if (rota === 'loja') return <LojaPagina tema={tema} alternarTema={alternarTema} />

  return (
    <Suspense
      fallback={
        <div className="pagina admin-login" aria-label="Carregando">
          <p className="conta-texto">Carregando…</p>
        </div>
      }
    >
      {rota === 'admin' ? (
        <Admin tema={tema} alternarTema={alternarTema} />
      ) : (
        <ConfirmarEmail tema={tema} alternarTema={alternarTema} />
      )}
    </Suspense>
  )
}
