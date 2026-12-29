import { useEffect, useState } from 'react'
import { confirmarEmail as confirmarEmailApi, ErroApi } from '../api'
import type { Tema } from '../comum'
import { BotaoTema, Marca, Simbolo } from '../components/Marca'

/* Página do link do e-mail: /confirmar-email?token=... */
export function ConfirmarEmail({ tema, alternarTema }: { tema: Tema; alternarTema: () => void }) {
  const [estado, setEstado] = useState<'confirmando' | 'ok' | 'erro'>('confirmando')
  const [mensagem, setMensagem] = useState('Confirmando seu e-mail…')
  useEffect(() => {
    const daBusca = new URLSearchParams(window.location.search).get('token')
    const doHash = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('token')
    const token = daBusca ?? doHash ?? ''
    // Tira o token da barra de endereço pra não ficar no histórico/print.
    window.history.replaceState(null, '', window.location.pathname)
    if (!token) {
      setEstado('erro')
      setMensagem('Link sem token. Entra na sua conta e pede um novo link de confirmação.')
      return
    }
    confirmarEmailApi(token)
      .then((r) => { setEstado('ok'); setMensagem(r.mensagem) })
      .catch((e) => {
        setEstado('erro')
        setMensagem(e instanceof ErroApi ? e.message
          : 'Não deu pra confirmar agora. Entra na conta e pede um novo link.')
      })
  }, [])
  const voltarPraLoja = () => {
    // Limpa o pathname: sem isso, rotaAtual() continua vendo
    // /confirmar-email e o usuário fica preso nesta página.
    window.history.pushState(null, '', '/')
    window.dispatchEvent(new PopStateEvent('popstate'))
  }
  return (
    <div className="pagina admin-login">
      <div className="login-card confirmar-card">
        <button type="button" className="logo" onClick={voltarPraLoja} aria-label="DEVMODE — voltar pra loja"><Marca /></button>
        <span className="conta-selo"><Simbolo tamanho={18} /> DEVMODE LAB — E-MAIL</span>
        <h1>{estado === 'ok' ? 'E-mail confirmado' : estado === 'erro' ? 'Link inválido' : 'Confirmando…'}</h1>
        <p className="conta-texto">{mensagem}</p>
        {estado === 'ok' && <p className="spec-ok">● conta liberada pra favoritar e comprar</p>}
        <button type="button" className="btn-primario largo confirmar-voltar" onClick={voltarPraLoja}>Voltar pra loja</button>
        <BotaoTema tema={tema} alternarTema={alternarTema} />
      </div>
    </div>
  )
}

/* ---------------- Loja ---------------- */
