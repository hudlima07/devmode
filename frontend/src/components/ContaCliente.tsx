import { useEffect, useState } from 'react'
import {
  cadastrar as cadastrarApi,
  clienteApi,
  ErroApi,
  login as loginApi,
  reais,
  reenviarConfirmacao as reenviarConfirmacaoApi,
  TURNSTILE_SITE_KEY,
  type Pedido,
} from '../api'
import { useOverlay, type SessaoCliente } from '../comum'
import { Simbolo } from './Marca'
import { Turnstile } from './Turnstile'

/* Data de nascimento: máscara DD/MM/AAAA + idade só pra exibir.
   Quem valida de verdade (18+) é o servidor. */
function mascararData(valor: string): string {
  const digitos = valor.replace(/\D/g, '').slice(0, 8)
  return [digitos.slice(0, 2), digitos.slice(2, 4), digitos.slice(4, 8)]
    .filter(Boolean).join('/')
}
function nascimentoIso(mascarado: string): string | null {
  const m = mascarado.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (!m) return null
  const [, dd, mm, aaaa] = m
  const data = new Date(Number(aaaa), Number(mm) - 1, Number(dd))
  if (data.getFullYear() !== Number(aaaa) || data.getMonth() !== Number(mm) - 1 ||
      data.getDate() !== Number(dd)) return null
  return `${aaaa}-${mm}-${dd}`
}
function idadeExibida(iso: string | null): number | null {
  if (!iso) return null
  const hoje = new Date()
  const nasc = new Date(`${iso}T12:00:00`)
  let idade = hoje.getFullYear() - nasc.getFullYear()
  if (hoje < new Date(hoje.getFullYear(), nasc.getMonth(), nasc.getDate())) idade -= 1
  return idade
}

/* ---------------- conta do cliente ----------------
   Login/cadastro separados do painel do lojista. Com backend no ar, a conta
   é real (JWT + papel CLIENTE no servidor). Backend offline em DEV:
   demonstração local sinalizada, igual ao painel. */
export function ContaCliente({ cliente, online, favoritosQtd, fechar, aoEntrar, aoAtualizar, aoSair, verFavoritos }: {
  cliente: SessaoCliente | null
  online: boolean | null
  favoritosQtd: number
  fechar: () => void
  aoEntrar: (s: SessaoCliente) => void
  aoAtualizar: (s: SessaoCliente) => void
  aoSair: () => void
  verFavoritos: () => void
}) {
  const [modo, setModo] = useState<'entrar' | 'criar'>('entrar')
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [nascimento, setNascimento] = useState('')
  const [site, setSite] = useState('') // honeypot anti-robô: humano não vê nem preenche
  const [turnstileToken, setTurnstileToken] = useState('')
  const [erro, setErro] = useState('')
  const [recado, setRecado] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [reenviando, setReenviando] = useState(false)
  const nascimentoIsoValor = nascimentoIso(nascimento)
  const idade = idadeExibida(nascimentoIsoValor)
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null)

  useOverlay(fechar)

  useEffect(() => {
    if (!cliente) return
    if (cliente.demo) {
      try { setPedidos(JSON.parse(localStorage.getItem('devmode-pedidos-demo') ?? '[]')) }
      catch { setPedidos([]) }
      return
    }
    clienteApi.pedidos(cliente.token).then(setPedidos).catch(() => setPedidos([]))
  }, [cliente])

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setRecado('')
    if (modo === 'criar') {
      if (!nascimentoIsoValor) {
        setErro('Informe sua data de nascimento no formato DD/MM/AAAA.')
        return
      }
      if (idade === null || idade < 18) {
        setErro('Pra comprar na DEVMODE precisa ter 18 anos ou mais.')
        return
      }
      if (idade > 120) {
        setErro('Confira sua data de nascimento.')
        return
      }
    }
    if (TURNSTILE_SITE_KEY && online !== false && !turnstileToken) {
      setErro('Completa a verificação anti-robô pra continuar.')
      return
    }
    setEnviando(true)
    try {
      const sessao = modo === 'criar'
        ? await cadastrarApi(nome.trim(), email.trim(), senha, nascimentoIsoValor!, site, turnstileToken)
        : await loginApi(email.trim(), senha, site, turnstileToken)
      if (sessao.papel !== 'CLIENTE') {
        setErro('Essa é a conta do lojista. Entra pelo Painel.')
        return
      }
      aoEntrar(sessao)
    } catch (err) {
      if (err instanceof ErroApi) {
        setErro(err.message)
      } else if (import.meta.env.DEV) {
        // Backend offline em DEV: demonstração local sinalizada (nada sai
        // do aparelho). Em produção, sem API não existe conta fake.
        const nomeDemo = modo === 'criar' && nome.trim()
          ? nome.trim()
          : email.split('@')[0].replace(/[._-]+/g, ' ')
        aoEntrar({
          token: 'demo', email: email.trim(), papel: 'CLIENTE', demo: true,
          emailConfirmado: true, idade: modo === 'criar' ? idade : null,
          nome: nomeDemo.charAt(0).toUpperCase() + nomeDemo.slice(1),
        })
      } else {
        setErro('Não deu pra conectar agora. Tenta de novo em instantes.')
      }
    } finally {
      setEnviando(false)
    }
  }

  async function reenviar() {
    if (!cliente || cliente.demo) return
    setErro('')
    setRecado('')
    setReenviando(true)
    try {
      const r = await reenviarConfirmacaoApi(cliente.token)
      setRecado(r.mensagem)
      if (r.emailConfirmado) aoAtualizar({ ...cliente, emailConfirmado: true })
    } catch (err) {
      setErro(err instanceof ErroApi ? err.message : 'Não deu pra reenviar agora.')
    } finally {
      setReenviando(false)
    }
  }

  async function jaConfirmei() {
    if (!cliente || cliente.demo) return
    setErro('')
    try {
      const me = await clienteApi.me(cliente.token)
      aoAtualizar({ ...cliente, emailConfirmado: me.emailConfirmado, idade: me.idade })
      setRecado(me.emailConfirmado
        ? 'E-mail confirmado. Conta liberada!'
        : 'Ainda não consta a confirmação. Clica no link do e-mail e tenta de novo.')
    } catch {
      setErro('Não deu pra conferir agora.')
    }
  }

  return (
    <div className="overlay" onClick={fechar}>
      <div className="conta-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Minha conta">
        <button className="btn-fechar modal-fechar" onClick={fechar} aria-label="Fechar conta">×</button>
        <span className="conta-selo"><Simbolo tamanho={18} /> DEVMODE LAB — CONTA</span>
        {!cliente ? (
          <>
            <h2>{modo === 'criar' ? 'Criar conta' : 'Entrar'}</h2>
            <p className="conta-texto">
              Favoritos salvos na conta e pedidos registrados quando você fecha no WhatsApp.
              Comprar sem conta continua valendo.
            </p>
            <div className="conta-abas" role="tablist">
              <button className={modo === 'entrar' ? 'ativa' : ''} onClick={() => setModo('entrar')}>Entrar</button>
              <button className={modo === 'criar' ? 'ativa' : ''} onClick={() => setModo('criar')}>Criar conta</button>
            </div>
            <form className="conta-form" onSubmit={enviar}>
              {modo === 'criar' && (
                <label>Nome
                  <input value={nome} onChange={(e) => setNome(e.target.value)} required
                    autoComplete="name" maxLength={80} placeholder="Seu nome" />
                </label>
              )}
              <label>E-mail
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
                  autoComplete="email" maxLength={120} placeholder="voce@email.com" />
              </label>
              {modo === 'criar' && (
                /* TODO(backend): dataNascimento é exigida pela API (regra 18+
                   pedida pelo lojista). Se um dia a regra sair do backend,
                   remover este campo e a validação daqui também. */
                <label>Data de nascimento
                  <input value={nascimento} required inputMode="numeric" autoComplete="bday"
                    onChange={(e) => setNascimento(mascararData(e.target.value))}
                    maxLength={10} placeholder="DD/MM/AAAA" aria-describedby="idade-ajuda" />
                  <small className="campo-ajuda" id="idade-ajuda">
                    {idade === null
                      ? 'Precisa ter 18 anos ou mais pra comprar.'
                      : idade < 18
                        ? `${idade} anos — precisa ter 18 anos ou mais pra comprar.`
                        : `${idade} anos · maioridade confirmada no servidor.`}
                  </small>
                </label>
              )}
              <label>Senha
                <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required
                  autoComplete={modo === 'criar' ? 'new-password' : 'current-password'}
                  minLength={modo === 'criar' ? 8 : undefined} maxLength={72}
                  placeholder={modo === 'criar' ? 'Pelo menos 8 caracteres' : 'Sua senha'} />
              </label>
              <input className="honeypot" value={site} onChange={(e) => setSite(e.target.value)}
                tabIndex={-1} autoComplete="off" aria-hidden="true" />
              <Turnstile acao={modo === 'criar' ? 'cadastro' : 'login'} aoMudar={setTurnstileToken} />
              {erro && <p className="erro">{erro}</p>}
              {recado && <p className="recado">{recado}</p>}
              {online === false && import.meta.env.DEV && (
                <p className="drawer-nota">Backend offline: entra em modo demonstração local.</p>
              )}
              <button className="btn-primario largo" type="submit" disabled={enviando}>
                {enviando ? 'Conectando…' : modo === 'criar' ? 'Criar conta' : 'Entrar'}
              </button>
            </form>
          </>
        ) : (
          <>
            <h2>Olá, {cliente.nome.split(' ')[0]}</h2>
            <p className="conta-texto">
              {cliente.email}
              {cliente.idade !== null && <> · {cliente.idade} anos</>}
              {cliente.demo && <> · <em>demonstração — backend offline</em></>}
            </p>
            {!cliente.demo && !cliente.emailConfirmado && (
              <div className="confirmar-caixa" role="status">
                <strong>Confirme seu e-mail</strong>
                <p>
                  Enviamos um link pra {cliente.email}. Favoritos e pedidos só liberam
                  depois da confirmação. O link vale por 24 horas.
                </p>
                {erro && <p className="erro">{erro}</p>}
                {recado && <p className="recado">{recado}</p>}
                <div className="confirmar-acoes">
                  <button className="btn-conta-acao" onClick={reenviar} disabled={reenviando}>
                    {reenviando ? 'Reenviando…' : 'Reenviar link'}
                  </button>
                  <button className="btn-conta-acao" onClick={jaConfirmei}>
                    Já confirmei
                  </button>
                </div>
              </div>
            )}
            <button className="btn-conta-acao" onClick={verFavoritos}>
              ♥ Meus favoritos ({favoritosQtd})
            </button>
            <h3 className="conta-sub">Meus pedidos</h3>
            {pedidos === null ? (
              <p className="conta-texto">Carregando…</p>
            ) : pedidos.length === 0 ? (
              <p className="conta-texto">Nenhum pedido ainda. Fecha uma sacola pelo WhatsApp que ele aparece aqui.</p>
            ) : (
              <ul className="lista-pedidos">
                {pedidos.map((pedido) => (
                  <li key={pedido.id}>
                    <div className="pedido-topo">
                      <strong>Pedido #{pedido.id}</strong>
                      <span>{new Date(pedido.criadoEm).toLocaleDateString('pt-BR')}</span>
                    </div>
                    <span className="pedido-itens">
                      {pedido.itens.map((i) => `${i.quantidade}x ${i.nome}`).join(' · ')}
                    </span>
                    <div className="pedido-rodape">
                      <span className="spec-ok">● aguardando WhatsApp</span>
                      <strong>{reais(pedido.totalCentavos)}</strong>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <button className="btn-conta-acao sair" onClick={aoSair}>Sair da conta</button>
          </>
        )}
      </div>
    </div>
  )
}
