import { useEffect, useState } from 'react'
import {
  adminApi,
  buscarCatalogo,
  ErroApi,
  login as loginApi,
  reais,
  type Loja,
  type Produto,
} from '../api'
import type { Tema } from '../comum'
import { catalogoExemplo } from '../dados'
import { BotaoSegurar } from '../components/BotaoSegurar'
import { BotaoTema, Marca } from '../components/Marca'
import { Turnstile } from '../components/Turnstile'
import { FaturamentoAdmin } from '../components/FaturamentoAdmin'

/* ---------------- Painel admin ---------------- */

const produtoVazio = {
  nome: '',
  descricao: '',
  preco: '',
  atacado: '',
  categoriaId: 1,
  tamanhos: 'P,M,G,GG',
  cores: 'Preto,Branco',
  estoque: 10,
  ativo: true,
  imagemUrl: '',
}

export function Admin({ tema, alternarTema }: { tema: Tema; alternarTema: () => void }) {
  // Demonstração local só existe em DEV: em produção, token/demo gravados
  // no navegador nunca liberam o painel sem login real no servidor.
  const [demo, setDemo] = useState(
    () => import.meta.env.DEV && sessionStorage.getItem('devmode-demo') === '1',
  )
  const [token, setToken] = useState<string | null>(() => {
    const salvo = sessionStorage.getItem('devmode-token')
    if (!import.meta.env.DEV && sessionStorage.getItem('devmode-demo') === '1') return null
    return salvo
  })
  const [email, setEmail] = useState('')
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null)
  const [senha, setSenha] = useState('')
  const [turnstileToken, setTurnstileToken] = useState('')
  const [erro, setErro] = useState('')
  const [produtos, setProdutos] = useState<Produto[]>(catalogoExemplo.produtos)
  const [categorias, setCategorias] = useState(catalogoExemplo.categorias)
  const [loja, setLoja] = useState<Loja>(catalogoExemplo.loja)
  const [form, setForm] = useState(produtoVazio)
  const [editando, setEditando] = useState<number | null>(null)
  const [aviso, setAviso] = useState('')
  const [aba, setAba] = useState<'faturamento' | 'produtos' | 'loja'>('faturamento')

  useEffect(() => {
    buscarCatalogo().then(({ online }) => setBackendOnline(online))
  }, [])

  function mostrarAviso(texto: string) {
    setAviso(texto)
    setTimeout(() => setAviso(''), 2600)
  }

  function sair() {
    sessionStorage.removeItem('devmode-token')
    sessionStorage.removeItem('devmode-demo')
    setToken(null)
    setDemo(false)
  }

  // Erro de ação do painel: toast claro; 401 = sessão expirada, sai sozinho.
  function tratarErro(err: unknown, mensagem: string) {
    if (err instanceof ErroApi && err.status === 401) {
      sair()
      setErro('Sessão expirada. Entra de novo pra continuar.')
      return
    }
    mostrarAviso(err instanceof ErroApi ? err.message : mensagem)
  }

  useEffect(() => {
    if (!token || demo) return
    adminApi.produtos(token).then(setProdutos).catch((err) => tratarErro(err, 'Não deu pra carregar os produtos.'))
    buscarCatalogo().then(({ catalogo }) => {
      setCategorias(catalogo.categorias)
      setLoja(catalogo.loja)
    })
  }, [token, demo])

  async function entrar(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    try {
      const sessao = await loginApi(email.trim(), senha, '', turnstileToken)
      if (sessao.papel !== 'ADMIN') {
        setErro('Essa conta é de cliente. O painel é só do lojista.')
        return
      }
      sessionStorage.setItem('devmode-token', sessao.token)
      sessionStorage.removeItem('devmode-demo')
      setDemo(false)
      setToken(sessao.token)
    } catch (err) {
      // Backend offline: modo demonstração com os dados de exemplo,
      // pra ver o painel funcionando. Com a API no ar, o login é o real
      // e erro de senha nunca cai pra demonstração.
      if (
        import.meta.env.DEV &&
        !(err instanceof ErroApi) &&
        email.trim() === 'admin@loja.com' &&
        senha === '123456'
      ) {
        sessionStorage.setItem('devmode-token', 'demo')
        sessionStorage.setItem('devmode-demo', '1')
        setDemo(true)
        setToken('demo')
      } else {
        setErro(err instanceof ErroApi ? err.message : 'E-mail ou senha incorretos.')
      }
    }
  }

  async function salvarProduto(e: React.FormEvent) {
    e.preventDefault()
    const categoria = categorias.find((c) => c.id === Number(form.categoriaId)) ?? categorias[0]
    const corpo = {
      nome: form.nome,
      descricao: form.descricao,
      precoCentavos: Math.round(parseFloat(form.preco.replace(',', '.')) * 100) || 0,
      precoAtacadoCentavos: form.atacado
        ? Math.round(parseFloat(form.atacado.replace(',', '.')) * 100)
        : null,
      categoriaId: categoria.id,
      tamanhos: form.tamanhos,
      cores: form.cores,
      estoque: Number(form.estoque),
      ativo: form.ativo,
      imagemUrl: form.imagemUrl,
    }
    try {
      if (demo || !token) {
        if (editando) {
          setProdutos((a) =>
            a.map((p) => (p.id === editando ? { ...p, ...corpo, categoria: categoria.nome } : p)),
          )
        } else {
          const novoId = Math.max(0, ...produtos.map((p) => p.id)) + 1
          setProdutos((a) => [...a, { id: novoId, ...corpo, categoria: categoria.nome }])
        }
      } else if (editando) {
        const atualizado = await adminApi.editarProduto(token, editando, corpo)
        setProdutos((a) => a.map((p) => (p.id === editando ? atualizado : p)))
      } else {
        const criado = await adminApi.criarProduto(token, corpo)
        setProdutos((a) => [...a, criado])
      }
    } catch (err) {
      tratarErro(err, 'Não deu pra salvar o produto. Tenta de novo.')
      return
    }
    setForm(produtoVazio)
    setEditando(null)
    mostrarAviso('Produto salvo')
  }

  function editar(p: Produto) {
    setEditando(p.id)
    setForm({
      nome: p.nome,
      descricao: p.descricao,
      preco: (p.precoCentavos / 100).toFixed(2).replace('.', ','),
      atacado: p.precoAtacadoCentavos ? (p.precoAtacadoCentavos / 100).toFixed(2).replace('.', ',') : '',
      categoriaId: p.categoriaId,
      tamanhos: p.tamanhos,
      cores: p.cores,
      estoque: p.estoque,
      ativo: p.ativo,
      imagemUrl: p.imagemUrl,
    })
    setAba('produtos')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function excluir(p: Produto) {
    try {
      if (!demo && token) await adminApi.excluirProduto(token, p.id)
    } catch (err) {
      tratarErro(err, 'Não deu pra excluir o produto.')
      return
    }
    setProdutos((a) => a.filter((x) => x.id !== p.id))
    mostrarAviso('Produto excluído')
  }

  async function alternarAtivo(p: Produto) {
    const atualizado = { ...p, ativo: !p.ativo }
    try {
      if (!demo && token) {
        await adminApi.editarProduto(token, p.id, {
          nome: p.nome, descricao: p.descricao, precoCentavos: p.precoCentavos,
          precoAtacadoCentavos: p.precoAtacadoCentavos, categoriaId: p.categoriaId,
          tamanhos: p.tamanhos, cores: p.cores, estoque: p.estoque,
          ativo: atualizado.ativo, imagemUrl: p.imagemUrl,
        })
      }
    } catch (err) {
      tratarErro(err, atualizado.ativo ? 'Não deu pra mostrar o produto.' : 'Não deu pra ocultar o produto.')
      return
    }
    setProdutos((a) => a.map((x) => (x.id === p.id ? atualizado : x)))
  }

  async function salvarLoja(e: React.FormEvent) {
    e.preventDefault()
    try {
      if (!demo && token) setLoja(await adminApi.salvarLoja(token, loja))
    } catch (err) {
      tratarErro(err, 'Não deu pra salvar os dados da loja.')
      return
    }
    mostrarAviso('Dados da loja salvos')
  }

  if (!token) {
    return (
      <div className="pagina admin-login">
        <form className="login-card" onSubmit={entrar}>
          <a className="logo" href="#/"><Marca /></a>
          <h1>Painel do lojista</h1>
          <label>E-mail
            <input value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label>Senha
            <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
          </label>
          <Turnstile acao="login" aoMudar={setTurnstileToken} />
          {erro && <p className="erro">{erro}</p>}
          <button className="btn-primario largo" type="submit">Entrar</button>
          {import.meta.env.DEV && backendOnline === false && (
            <p className="drawer-nota">Backend offline — demonstração local: admin@loja.com / 123456</p>
          )}
        </form>
      </div>
    )
  }

  return (
    <div className="pagina">
      <header className="topo">
        <a className="logo" href="#/"><Marca /></a>
        <span className="admin-titulo">Painel {demo && <em>(demonstração — backend offline)</em>}</span>
        <div className="topo-acoes">
          <BotaoTema tema={tema} alternarTema={alternarTema} />
          <button className="btn-carrinho" onClick={sair}>Sair</button>
        </div>
      </header>

      <main className="admin">
        <nav className="admin-abas" aria-label="Seções do painel">
          <button type="button" className={aba === 'faturamento' ? 'chip ativo' : 'chip'}
            onClick={() => setAba('faturamento')}>Faturamento</button>
          <button type="button" className={aba === 'produtos' ? 'chip ativo' : 'chip'}
            onClick={() => setAba('produtos')}>Produtos</button>
          <button type="button" className={aba === 'loja' ? 'chip ativo' : 'chip'}
            onClick={() => setAba('loja')}>Dados da loja</button>
        </nav>

        {aba === 'faturamento' && (
          <FaturamentoAdmin demo={demo} token={token} tratarErro={tratarErro} mostrarAviso={mostrarAviso} />
        )}

        {aba === 'produtos' && (<>
        <form className="admin-card" onSubmit={salvarProduto}>
          <h2>{editando ? 'Editar produto' : 'Novo produto'}</h2>
          <div className="form-grade">
            <label>Nome
              <input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required />
            </label>
            <label>Categoria
              <select
                value={form.categoriaId}
                onChange={(e) => setForm({ ...form, categoriaId: Number(e.target.value) })}
              >
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>{c.nome}</option>
                ))}
              </select>
            </label>
            <label>Preço (R$)
              <input value={form.preco} onChange={(e) => setForm({ ...form, preco: e.target.value })} placeholder="79,90" required />
            </label>
            <label>Preço atacado (R$, opcional)
              <input value={form.atacado} onChange={(e) => setForm({ ...form, atacado: e.target.value })} placeholder="59,90" />
            </label>
            <label>Tamanhos (separados por vírgula)
              <input value={form.tamanhos} onChange={(e) => setForm({ ...form, tamanhos: e.target.value })} />
            </label>
            <label>Cores (separadas por vírgula)
              <input value={form.cores} onChange={(e) => setForm({ ...form, cores: e.target.value })} />
            </label>
            <label>Estoque
              <input type="number" min="0" value={form.estoque}
                onChange={(e) => setForm({ ...form, estoque: Number(e.target.value) })} />
            </label>
            <label>URL da foto
              <input value={form.imagemUrl} onChange={(e) => setForm({ ...form, imagemUrl: e.target.value })} placeholder="https://..." />
            </label>
            <label className="largo-campo">Descrição
              <textarea value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} rows={2} />
            </label>
            <label className="check">
              <input type="checkbox" checked={form.ativo}
                onChange={(e) => setForm({ ...form, ativo: e.target.checked })} />
              Visível na loja
            </label>
          </div>
          <div className="form-acoes">
            <button className="btn-primario" type="submit">{editando ? 'Salvar alterações' : 'Cadastrar produto'}</button>
            {editando && (
              <button type="button" className="btn-secundario"
                onClick={() => { setEditando(null); setForm(produtoVazio) }}>
                Cancelar
              </button>
            )}
          </div>
        </form>

        <section className="admin-card">
          <h2>Produtos ({produtos.length})</h2>
          <div className="tabela">
            {produtos.map((p) => (
              <div key={p.id} className={p.ativo ? 'linha-produto' : 'linha-produto inativo'}>
                <img src={p.imagemUrl} alt="" />
                <div className="item-info">
                  <strong>{p.nome}</strong>
                  <span>{p.categoria} · estoque {p.estoque} · {p.ativo ? 'visível' : 'oculto'}</span>
                </div>
                <strong>{reais(p.precoCentavos)}</strong>
                <div className="linha-acoes">
                  <button onClick={() => editar(p)}>Editar</button>
                  <button onClick={() => alternarAtivo(p)}>{p.ativo ? 'Ocultar' : 'Mostrar'}</button>
                  <BotaoSegurar
                    rotulo="Segure p/ excluir"
                    rotuloSegurando="Soltar cancela…"
                    aoConfirmar={() => excluir(p)}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        </>)}

        {aba === 'loja' && (
        <form className="admin-card" onSubmit={salvarLoja}>
          <h2>Dados da loja</h2>
          <div className="form-grade">
            <label>Nome
              <input value={loja.nome} onChange={(e) => setLoja({ ...loja, nome: e.target.value })} />
            </label>
            <label>WhatsApp (com DDI e DDD)
              <input value={loja.whatsapp} onChange={(e) => setLoja({ ...loja, whatsapp: e.target.value })} />
            </label>
            <label>Instagram
              <input value={loja.instagram} onChange={(e) => setLoja({ ...loja, instagram: e.target.value })} />
            </label>
          </div>
          <div className="form-acoes">
            <button className="btn-primario" type="submit">Salvar dados da loja</button>
          </div>
        </form>
        )}
      </main>

      {aviso && <div className="toast">{aviso}</div>}
    </div>
  )
}
