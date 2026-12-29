import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  buscarCatalogo,
  clienteApi,
  ErroApi,
  reais,
  TURNSTILE_SITE_KEY,
  type Catalogo,
  type Pedido,
  type Produto,
} from '../api'
import {
  minimoAtacadoDaLoja,
  precoUnitario,
  quantidadeDoProduto,
  resumirSacola,
  semMovimento,
  type ItemCarrinho,
  type SessaoCliente,
  type Tema,
} from '../comum'
import { catalogoExemplo } from '../dados'
import { CardProduto } from '../components/CardProduto'
import { CarrinhoDrawer } from '../components/CarrinhoDrawer'
import { ContaCliente } from '../components/ContaCliente'
import { DetalheProduto } from '../components/DetalheProduto'
import { BotaoTema, Marca, Simbolo } from '../components/Marca'

/* ---------------- Loja ---------------- */

export function LojaPagina({ tema, alternarTema }: { tema: Tema; alternarTema: () => void }) {
  const [catalogo, setCatalogo] = useState<Catalogo>(catalogoExemplo)
  const [carregando, setCarregando] = useState(true)
  const [categoria, setCategoria] = useState('Todas')
  const [busca, setBusca] = useState('')
  const [buscaAberta, setBuscaAberta] = useState(false)
  const [menuAberto, setMenuAberto] = useState(false)
  const [detalhe, setDetalhe] = useState<Produto | null>(null)
  const [carrinho, setCarrinho] = useState<ItemCarrinho[]>(() => {
    try {
      const salvo: unknown = JSON.parse(localStorage.getItem('devmode-carrinho') ?? '[]')
      if (!Array.isArray(salvo)) return []
      return salvo.filter(
        (i): i is ItemCarrinho =>
          !!i && typeof i === 'object' &&
          typeof i.chave === 'string' && typeof i.tamanho === 'string' &&
          typeof i.cor === 'string' && Number.isFinite(i.quantidade) && i.quantidade > 0 &&
          !!i.produto && Number.isFinite(i.produto.id) &&
          Number.isFinite(i.produto.precoCentavos) && Number.isFinite(i.produto.estoque),
      ).map((i) => ({
        ...i,
        quantidade: Math.min(Math.floor(i.quantidade), Math.max(0, i.produto.estoque)),
      })).filter((i) => i.quantidade > 0)
    } catch {
      return []
    }
  })
  const [carrinhoAberto, setCarrinhoAberto] = useState(false)
  const [aviso, setAviso] = useState('')
  const [fechando, setFechando] = useState(0) // 0 parado, >0 progresso do botão WhatsApp
  const [favoritos, setFavoritos] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('devmode-favoritos') ?? '[]')
    } catch {
      return []
    }
  })
  const [online, setOnline] = useState<boolean | null>(null)
  const [cliente, setCliente] = useState<SessaoCliente | null>(() => {
    try {
      return JSON.parse(sessionStorage.getItem('devmode-cliente') ?? 'null')
    } catch {
      return null
    }
  })
  const [contaAberta, setContaAberta] = useState(false)
  const [turnstilePedido, setTurnstilePedido] = useState('')
  const favoritosSincronizados = useRef<string | null>(null)

  const progressoRef = useRef<HTMLDivElement>(null)
  const buscaRef = useRef<HTMLInputElement>(null)
  const trilhoRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Skeleton só pelo tempo real da requisição, sem atraso artificial.
    buscarCatalogo().then(({ catalogo, online }) => {
      setCatalogo(catalogo)
      setOnline(online)
      setCarregando(false)
    })
  }, [])

  useEffect(() => {
    localStorage.setItem('devmode-favoritos', JSON.stringify(favoritos))
  }, [favoritos])

  // Sacola persistida: sobrevive ao reload; limpar/confirmar sincroniza aqui.
  useEffect(() => {
    try {
      localStorage.setItem('devmode-carrinho', JSON.stringify(carrinho))
    } catch {
      // armazenamento cheio/bloqueado: a sacola continua valendo na sessão
    }
  }, [carrinho])

  // Catálogo real chegou: reconcilia a sacola restaurada com preço/estoque
  // atuais do servidor (some item que saiu de linha, quantidade trava no estoque).
  useEffect(() => {
    if (online !== true) return
    setCarrinho((atual) => {
      const porProduto = new Map<number, number>()
      const reconciliado: ItemCarrinho[] = []
      for (const item of atual) {
        const fresco = catalogo.produtos.find((p) => p.id === item.produto.id)
        if (!fresco || !fresco.ativo) continue
        const jaContado = porProduto.get(fresco.id) ?? 0
        const quantidade = Math.min(item.quantidade, Math.max(0, fresco.estoque - jaContado))
        if (quantidade <= 0) continue
        porProduto.set(fresco.id, jaContado + quantidade)
        reconciliado.push({ ...item, produto: fresco, quantidade })
      }
      return JSON.stringify(reconciliado) === JSON.stringify(atual) ? atual : reconciliado
    })
  }, [online, catalogo])

  useEffect(() => {
    if (!cliente || cliente.demo || !cliente.emailConfirmado || online !== true) return
    if (favoritosSincronizados.current === cliente.token) return
    favoritosSincronizados.current = cliente.token
    clienteApi.favoritos(cliente.token).then(async (doServidor) => {
      const locais = favoritos
      const uniao = [...new Set([...doServidor, ...locais])]
      setFavoritos(uniao)
      await Promise.all(
        locais.filter((id) => !doServidor.includes(id))
          .map((id) => clienteApi.favoritar(cliente.token, id).catch(() => {})),
      )
    }).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cliente, online])

  function entrarCliente(sessao: SessaoCliente) {
    sessionStorage.setItem('devmode-cliente', JSON.stringify(sessao))
    favoritosSincronizados.current = null
    setCliente(sessao)
    setAviso(sessao.emailConfirmado
      ? `Olá, ${sessao.nome.split(' ')[0]}! Conta conectada.`
      : 'Conta criada. Confirme seu e-mail pra liberar favoritos e pedidos.')
    setTimeout(() => setAviso(''), 2600)
  }
  function sairCliente() {
    sessionStorage.removeItem('devmode-cliente')
    favoritosSincronizados.current = null
    setCliente(null)
    setContaAberta(false)
  }

  // Navbar sempre visível (sacola acessível). Progresso + parallax do hero.
  useEffect(() => {
    let pendente = false
    const aoRolar = () => {
      if (pendente) return
      pendente = true
      requestAnimationFrame(() => {
        pendente = false
        const y = window.scrollY
        const altura = document.documentElement.scrollHeight - window.innerHeight
        if (progressoRef.current) {
          progressoRef.current.style.transform = `scaleX(${altura > 0 ? y / altura : 0})`
        }
        document.documentElement.style.setProperty('--scroll', String(Math.min(y, 900)))
      })
    }
    window.addEventListener('scroll', aoRolar, { passive: true })
    aoRolar()
    return () => window.removeEventListener('scroll', aoRolar)
  }, [])

  // Revelar seções ao rolar.
  useEffect(() => {
    if (carregando) return
    const observador = new IntersectionObserver(
      (entradas) => entradas.forEach((e) => e.isIntersecting && e.target.classList.add('visivel')),
      { threshold: 0.12 },
    )
    document.querySelectorAll('.revelar:not(.visivel)').forEach((el) => observador.observe(el))
    return () => observador.disconnect()
  }, [carregando, categoria, busca])

  useEffect(() => {
    if (buscaAberta) buscaRef.current?.focus()
  }, [buscaAberta])

  const produtos = useMemo(
    () =>
      catalogo.produtos.filter(
        (p) =>
          (categoria === 'Todas' ||
            (categoria === 'Favoritos' ? favoritos.includes(p.id) : p.categoria === categoria)) &&
          p.nome.toLowerCase().includes(busca.toLowerCase()),
      ),
    [catalogo, categoria, busca, favoritos],
  )

  const destaques = useMemo(
    () => catalogo.produtos.filter((p) => p.precoAtacadoCentavos).slice(0, 6),
    [catalogo],
  )

  const minimoAtacado = minimoAtacadoDaLoja(catalogo.loja)
  const resumo = resumirSacola(carrinho, minimoAtacado)
  const total = resumo.total
  const qtdTotal = resumo.qtdTotal

  const alternarFavorito = useCallback((id: number) => {
    if (cliente && !cliente.demo && !cliente.emailConfirmado) {
      setAviso('Confirme seu e-mail pra favoritar na conta.')
      setContaAberta(true)
      return
    }
    setFavoritos((atual) => {
      const eraFavorito = atual.includes(id)
      // Logado: favorito mora no servidor. Visitante/demo: localStorage.
      if (cliente && !cliente.demo) {
        const chamada = eraFavorito
          ? clienteApi.desfavoritar(cliente.token, id)
          : clienteApi.favoritar(cliente.token, id)
        chamada.catch(() => {
          setFavoritos((a) => (eraFavorito ? [...new Set([...a, id])] : a.filter((f) => f !== id)))
          setAviso('Não deu pra sincronizar o favorito. Tenta de novo.')
          setTimeout(() => setAviso(''), 2600)
        })
      }
      return eraFavorito ? atual.filter((f) => f !== id) : [...atual, id]
    })
  }, [cliente])

  function adicionar(produto: Produto, tamanho: string, cor: string, quantidade: number) {
    const chave = `${produto.id}-${tamanho}-${cor}`
    const cabe = Math.max(0, produto.estoque - quantidadeDoProduto(carrinho, produto.id))
    const vaiEntrar = Math.min(quantidade, cabe)
    if (vaiEntrar <= 0) {
      setAviso(produto.estoque <= 0 ? `${produto.nome} está esgotado` : 'Você já tem todo o estoque na sacola')
      setTimeout(() => setAviso(''), 2600)
      return
    }
    setCarrinho((atual) => {
      const existe = atual.find((i) => i.chave === chave)
      if (existe) {
        return atual.map((i) => (i.chave === chave ? { ...i, quantidade: i.quantidade + vaiEntrar } : i))
      }
      return [...atual, { chave, produto, tamanho, cor, quantidade: vaiEntrar }]
    })
    setDetalhe(null)
    setAviso(`${produto.nome} entrou na sacola`)
    setTimeout(() => setAviso(''), 2600)
  }

  function alterarQuantidade(chave: string, delta: number) {
    setCarrinho((atual) =>
      atual
        .map((i) => {
          if (i.chave !== chave) return i
          const teto = Math.max(
            0,
            i.produto.estoque - (quantidadeDoProduto(atual, i.produto.id) - i.quantidade),
          )
          return { ...i, quantidade: Math.min(teto, Math.max(0, i.quantidade + delta)) }
        })
        .filter((i) => i.quantidade > 0),
    )
  }

  // Botão vira barra de progresso, registra o pedido (se logado) e abre o WhatsApp.
  // Total do pedido quem calcula é o servidor; aqui é só a mensagem.
  async function fecharWhatsApp() {
    if (fechando > 0) return
    if (cliente && !cliente.demo && !cliente.emailConfirmado) {
      setAviso('Confirme seu e-mail pra fechar pedido na conta.')
      setCarrinhoAberto(false)
      setContaAberta(true)
      return
    }
    if (cliente && !cliente.demo && TURNSTILE_SITE_KEY && !turnstilePedido) {
      setAviso('Completa a verificação anti-robô pra fechar o pedido.')
      return
    }
    // Safari/iOS bloqueia window.open depois de await: abre a aba agora,
    // ainda dentro do clique, e só troca o endereço quando o pedido voltar.
    const precisaAguardarApi = !!cliente && !cliente.demo
    const janela = precisaAguardarApi ? window.open('', '_blank') : null
    setFechando(0.6)
    let numeroPedido: number | null = null
    if (cliente) {
      try {
        if (cliente.demo) {
          const pedidosDemo: Pedido[] = JSON.parse(localStorage.getItem('devmode-pedidos-demo') ?? '[]')
          numeroPedido = pedidosDemo.length + 1
          pedidosDemo.unshift({
            id: numeroPedido, totalCentavos: total, status: 'NOVO',
            criadoEm: new Date().toISOString(),
            itens: carrinho.map((i) => ({
              produtoId: i.produto.id, nome: i.produto.nome, tamanho: i.tamanho, cor: i.cor,
              quantidade: i.quantidade,
              precoCentavosUnitario: precoUnitario(i, resumo.atacadoAtivo),
            })),
          })
          localStorage.setItem('devmode-pedidos-demo', JSON.stringify(pedidosDemo))
        } else {
          const pedido = await clienteApi.criarPedido(cliente.token, carrinho.map((i) => ({
            produtoId: i.produto.id, tamanho: i.tamanho, cor: i.cor, quantidade: i.quantidade,
          })), turnstilePedido)
          setTurnstilePedido('') // token do Turnstile é de uso único
          numeroPedido = pedido.id
        }
      } catch (e) {
        setAviso(e instanceof ErroApi ? e.message : 'Pedido não registrado, mas pode fechar no WhatsApp.')
        setTimeout(() => setAviso(''), 3200)
      }
    }
    const linhas = carrinho.map(
      (i) =>
        `• ${i.quantidade}x ${i.produto.nome} (${i.tamanho} / ${i.cor}) — ${reais(precoUnitario(i, resumo.atacadoAtivo) * i.quantidade)}`,
    )
    const mensagem = [
      `Olá, ${catalogo.loja.nome}! Quero fechar esse pedido${numeroPedido ? ` (#${numeroPedido})` : ''}:`,
      '',
      ...linhas,
      '',
      `Total: ${reais(total)}`,
      ...(resumo.atacadoAtivo
        ? [`(preço de atacado aplicado — a partir de ${minimoAtacado} peças)`]
        : []),
    ].join('\n')
    const url = `https://wa.me/${catalogo.loja.whatsapp}?text=${encodeURIComponent(mensagem)}`
    setFechando(1)
    if (janela && !janela.closed) {
      janela.location.href = url
    } else if (precisaAguardarApi) {
      // Aba bloqueada mesmo abrindo no clique: vai na mesma aba, sem perder o pedido.
      setCarrinho([])
      window.location.href = url
      return
    } else {
      window.open(url, '_blank')
    }
    // Pedido confirmado e WhatsApp aberto: sacola limpa (localStorage sincroniza).
    setCarrinho([])
    setCarrinhoAberto(false)
    setTimeout(() => setFechando(0), 400)
  }

  // Carrossel arrastável com o mouse (toque já rola nativo).
  function trilhoArrastar(e: React.PointerEvent) {
    const trilho = trilhoRef.current
    if (!trilho || e.pointerType !== 'mouse') return
    const inicioX = e.clientX
    const inicioScroll = trilho.scrollLeft
    trilho.classList.add('arrastando')
    const mover = (ev: PointerEvent) => {
      trilho.scrollLeft = inicioScroll - (ev.clientX - inicioX)
    }
    const soltar = () => {
      trilho.classList.remove('arrastando')
      window.removeEventListener('pointermove', mover)
      window.removeEventListener('pointerup', soltar)
    }
    window.addEventListener('pointermove', mover)
    window.addEventListener('pointerup', soltar)
  }

  const irProTopo = (e: React.MouseEvent) => {
    e.preventDefault()
    setMenuAberto(false)
    window.scrollTo({ top: 0, behavior: semMovimento() ? 'auto' : 'smooth' })
  }

  return (
    <div className="pagina">
      <div className="progresso-scroll" ref={progressoRef} aria-hidden="true" />

      <header className="topo">
        <a className="logo" href="#/" onClick={irProTopo} aria-label="DEVMODE — voltar ao topo">
          <Marca />
        </a>
        <nav className="topo-links">
          <a href="#destaques">Destaques</a>
          <a href="#catalogo">Catálogo</a>
          <a href="#porque">Por que tech</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className="topo-acoes">
          <BotaoTema tema={tema} alternarTema={alternarTema} />
          <button className="btn-conta" onClick={() => setContaAberta(true)}>
            {cliente ? cliente.nome.split(' ')[0] : 'Entrar'}
          </button>
          <button className="btn-carrinho" onClick={() => setCarrinhoAberto(true)}>
            Sacola {qtdTotal > 0 && <span className="badge" key={qtdTotal}>{qtdTotal}</span>}
          </button>
          <button
            className="btn-icone btn-menu"
            aria-label={menuAberto ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={menuAberto}
            onClick={() => setMenuAberto((a) => !a)}
          >
            {menuAberto ? '×' : '☰'}
          </button>
        </div>
      </header>

      {menuAberto && (
        <nav className="menu-mobile" aria-label="Menu">
          <a href="#destaques" onClick={() => setMenuAberto(false)}>Destaques</a>
          <a href="#catalogo" onClick={() => setMenuAberto(false)}>Catálogo</a>
          <a href="#porque" onClick={() => setMenuAberto(false)}>Por que tech</a>
          <a href="#faq" onClick={() => setMenuAberto(false)}>FAQ</a>
          <button onClick={() => { setMenuAberto(false); setContaAberta(true) }}>
            {cliente ? `Minha conta (${cliente.nome.split(' ')[0]})` : 'Entrar / criar conta'}
          </button>
        </nav>
      )}

      <section className="hero">
        <img className="hero-fundo" src="/produtos/moletom-canguru-tech.jpg" alt="" aria-hidden="true" />
        <span className="hero-selo"><Simbolo tamanho={18} /> Roupa tech para devs · atacado e varejo</span>
        <h1>
          <span className="hero-linha hero-linha-1">NÃO</span>
          <span className="hero-linha hero-linha-2">AMASSA<span className="ponto">.</span></span>
          <span className="hero-linha hero-linha-3">NÃO TRAVA<span className="ponto">.</span></span>
        </h1>
        <p className="hero-texto">
          Roupa tecnológica pra quem passa o dia codando: não amassa na mochila,
          não desbota na lavagem, antiodor pra daily e stretch pra 8h sentado.
          Você cuida do código. A roupa não vira bug.
        </p>
        <div className="hero-acoes">
          <a className="btn-primario" href="#catalogo">
            Ver o catálogo
          </a>
          <span className="hero-nota">Sem cadastro · fecha no WhatsApp</span>
        </div>
        <div className="marquee" aria-hidden="true">
          <span>NÃO AMASSA • ANTIODOR • STRETCH • SECA RÁPIDO • NÃO DESBOTA • DEVMODE • NÃO AMASSA • ANTIODOR • STRETCH • SECA RÁPIDO • NÃO DESBOTA • DEVMODE •&nbsp;</span>
        </div>
      </section>

      <section className="beneficios revelar" aria-label="Benefícios do tecido tech">
        {[
          ['Não amassa', 'Tirou da mochila, vestiu, entrou na call. Ferro aposentado.', 'PASSADORIA: 0%'],
          ['Antiodor', 'Tratamento antissuor pra aguentar o dia inteiro de código.', 'TRATAMENTO: ANTIODOR'],
          ['Stretch 4 vias', 'Senta, levanta, pedala: a roupa acompanha sem apertar.', 'ELASTICIDADE: 4 VIAS'],
          ['Seca rápido', 'Lavou à noite, vestiu de manhã. Rotina de quem não tem tempo.', 'SECAGEM: RÁPIDA'],
        ].map(([titulo, texto, spec], i) => (
          <article key={titulo} className="beneficio" style={{ transitionDelay: `${i * 70}ms` }}>
            <span className="beneficio-codigo" aria-hidden="true">SPEC.{String(i + 1).padStart(2, '0')} {'</>'}</span>
            <h3>{titulo}</h3>
            <p>{texto}</p>
            <span className="spec-rodape">{spec}</span>
          </article>
        ))}
      </section>

      <section id="destaques" className="secao revelar">
        <div className="secao-topo">
          <h2><span className="secao-indice">02</span> Destaques tech</h2>
          <span className="secao-dica">arrasta pro lado →</span>
        </div>
        <div className="trilho" ref={trilhoRef} onPointerDown={trilhoArrastar}>
          {destaques.map((p, i) => (
            <CardProduto
              key={p.id}
              produto={p}
              indice={i}
              favorito={favoritos.includes(p.id)}
              alternarFavorito={alternarFavorito}
              abrir={setDetalhe}
            />
          ))}
        </div>
      </section>

      <main id="catalogo" className="catalogo">
        <div className="secao-topo revelar">
          <h2><span className="secao-indice">03</span> Catálogo</h2>
          <span className="secao-dica">{produtos.length} peça{produtos.length === 1 ? '' : 's'}</span>
        </div>
        <div className="filtros">
          <div className="chips">
            {['Todas', ...catalogo.categorias.map((c) => c.nome)].map((nome) => (
              <button
                key={nome}
                className={categoria === nome ? 'chip ativo' : 'chip'}
                onClick={() => setCategoria(nome)}
              >
                {nome}
              </button>
            ))}
            <button
              className={categoria === 'Favoritos' ? 'chip favoritos ativo' : 'chip favoritos'}
              onClick={() => setCategoria('Favoritos')}
            >
              ♥ Favoritos{favoritos.length > 0 ? ` (${favoritos.length})` : ''}
            </button>
          </div>
          <div className="busca-caixa">
            <input
              ref={buscaRef}
              className={buscaAberta ? 'busca aberta' : 'busca'}
              placeholder="Buscar peça..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              aria-label="Buscar peça"
            />
            <button
              className="btn-icone"
              aria-label={buscaAberta ? 'Fechar busca' : 'Abrir busca'}
              aria-expanded={buscaAberta}
              onClick={() => {
                if (buscaAberta) setBusca('')
                setBuscaAberta((a) => !a)
              }}
            >
              {buscaAberta ? '×' : '⌕'}
            </button>
          </div>
        </div>

        {carregando ? (
          <div className="grade" aria-label="Carregando produtos">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="card esqueleto" aria-hidden="true">
                <div className="card-foto" />
                <div className="card-corpo">
                  <div className="linha-esqueleto" />
                  <div className="linha-esqueleto curta" />
                </div>
              </div>
            ))}
          </div>
        ) : produtos.length === 0 ? (
          <p className="vazio">
            {categoria === 'Favoritos'
              ? 'Nenhum favorito ainda. Toca no coração de uma peça pra guardar aqui.'
              : 'Nenhuma peça encontrada. Tenta outra busca.'}
          </p>
        ) : (
          <div className="grade">
            {produtos.map((p, i) => (
              <CardProduto
                key={p.id}
                produto={p}
                indice={i}
                favorito={favoritos.includes(p.id)}
                alternarFavorito={alternarFavorito}
                abrir={setDetalhe}
              />
            ))}
          </div>
        )}
      </main>

      <section id="porque" className="porque revelar">
        <h2><span className="secao-indice">04</span> Por que roupa tech?</h2>
        <p className="manifesto">Você otimiza tudo.<br />Menos a roupa<span className="ponto">.</span></p>
        <p className="porque-intro">
          Você otimiza código, automatiza tarefa e escolhe a melhor ferramenta pra tudo.
          Só a roupa continuava no modo manual: amassando, desbotando e pedindo ferro.
          A DEVMODE resolve isso com tecido tecnológico de verdade.
        </p>
        <div className="porque-grade">
          <article>
            <span className="beneficio-codigo" aria-hidden="true">01</span>
            <h3>Pronto pra reunião</h3>
            <p>Camisa que não amassa e camiseta que não deforma: você sai do código direto pra call com cliente, sem trocar de roupa.</p>
          </article>
          <article>
            <span className="beneficio-codigo" aria-hidden="true">02</span>
            <h3>Conforto de sprint longa</h3>
            <p>Stretch, respirabilidade e bolso tech pro celular. Feita pra quem fica sentado resolvendo problema difícil.</p>
          </article>
          <article>
            <span className="beneficio-codigo" aria-hidden="true">03</span>
            <h3>Compra sem fricção</h3>
            <p>Monta a sacola, fecha pelo WhatsApp e combina pagamento e entrega na conversa. Sem cadastro, sem checkout travando.</p>
          </article>
        </div>
      </section>

      <section id="faq" className="faq revelar">
        <h2><span className="secao-indice">05</span> Perguntas frequentes</h2>
        {[
          ['A roupa realmente não amassa?', 'As peças marcadas como tech usam tecido com acabamento antiamarrotado: lavou, pendurou, vestiu. Pra guardar na mochila, dobre sem apertar que ela volta ao caimento no corpo.'],
          ['Como funciona a troca de tamanho?', 'Chama no WhatsApp em até 30 dias com a peça sem uso e a etiqueta: a gente combina a troca pelo tamanho certo.'],
          ['Como é a entrega?', 'Pagamento e entrega são combinados direto na conversa do WhatsApp, do jeito que ficar melhor pra você.'],
          ['Tem preço de atacado?', 'Tem. Peças com preço de atacado no card têm condição especial pra revenda e pra montar kit da equipe. Chama no WhatsApp que a gente fecha.'],
          ['Qual tamanho eu pego?', 'A modelagem é regular com stretch. Se você fica entre dois tamanhos, pega o maior pra conforto sentado. Na dúvida, chama no WhatsApp com sua altura e peso.'],
        ].map(([pergunta, resposta]) => (
          <details key={pergunta} className="faq-item">
            <summary>{pergunta}</summary>
            <p>{resposta}</p>
          </details>
        ))}
      </section>

      <section id="sobre" className="sobre revelar">
        <h2>Sobre a {catalogo.loja.nome}</h2>
        <p>
          Loja de roupa tech feita pra desenvolvedor: tecido que não amassa, não desbota
          e não trava seu dia. Atendimento direto no WhatsApp, sem cadastro e sem enrolação.
          Instagram: {catalogo.loja.instagram}
        </p>
      </section>

      <footer className="rodape">
        <div className="rodape-grade">
          <div>
            <h3>{catalogo.loja.nome}</h3>
            <p>Roupa tech para devs: não amassa, não desbota, não trava. Atacado e varejo.</p>
          </div>
          <div>
            <h3>Comprar</h3>
            <a href="#destaques">Destaques</a>
            <a href="#catalogo">Catálogo completo</a>
            <button onClick={() => setCarrinhoAberto(true)} style={{ padding: 0 }}>Sua sacola</button>
          </div>
          <div>
            <h3>Falar com a loja</h3>
            <a href={`https://wa.me/${catalogo.loja.whatsapp}`} target="_blank" rel="noreferrer">WhatsApp</a>
            <p>Instagram: {catalogo.loja.instagram}</p>
            <p>Seg a sáb, 9h às 18h</p>
          </div>
          <div>
            <h3>Como funciona</h3>
            <p>1. Monta a sacola</p>
            <p>2. Fecha pelo WhatsApp</p>
            <p>3. Pagamento e entrega combinados na conversa</p>
          </div>
        </div>
        <div className="rodape-marca" aria-hidden="true"><span className="marca-dev">DEV</span><span className="marca-mode">MODE</span></div>
        <div className="rodape-fim">
          <span>© {new Date().getFullYear()} {catalogo.loja.nome} — atacado e varejo</span>
          <a href="#/admin">Área do lojista</a>
        </div>
      </footer>

      <a
        className="btn-flutuante"
        href={`https://wa.me/${catalogo.loja.whatsapp}?text=${encodeURIComponent(`Olá, ${catalogo.loja.nome}! Quero saber mais das peças.`)}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Chamar a loja no WhatsApp"
      >
        <span className="icone-whats" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.1 1c.3.2.5.3.6.4 0 .1 0 .7-.2 1.2z"/></svg>
        </span>
        <span className="texto-flutuante">Chamar no WhatsApp</span>
      </a>

      {detalhe && (
        <DetalheProduto
          key={detalhe.id}
          produto={detalhe}
          favorito={favoritos.includes(detalhe.id)}
          alternarFavorito={alternarFavorito}
          fechar={() => setDetalhe(null)}
          adicionar={adicionar}
          jaNaSacola={quantidadeDoProduto(carrinho, detalhe.id)}
          minimoAtacado={minimoAtacado}
        />
      )}

      {carrinhoAberto && (
        <CarrinhoDrawer
          carrinho={carrinho}
          minimoAtacado={minimoAtacado}
          cliente={cliente}
          fechando={fechando}
          fechar={() => setCarrinhoAberto(false)}
          alterarQuantidade={alterarQuantidade}
          limpar={() => {
            setCarrinho([])
            setAviso('Sacola limpa')
            setTimeout(() => setAviso(''), 2600)
          }}
          fecharWhatsApp={fecharWhatsApp}
          aoMudarTurnstile={setTurnstilePedido}
        />
      )}

      {contaAberta && (
        <ContaCliente
          cliente={cliente}
          online={online}
          favoritosQtd={favoritos.length}
          fechar={() => setContaAberta(false)}
          aoEntrar={entrarCliente}
          aoAtualizar={(sessao) => {
            sessionStorage.setItem('devmode-cliente', JSON.stringify(sessao))
            setCliente(sessao)
          }}
          aoSair={sairCliente}
          verFavoritos={() => {
            setContaAberta(false)
            setCategoria('Favoritos')
            document.getElementById('catalogo')?.scrollIntoView({ behavior: semMovimento() ? 'auto' : 'smooth' })
          }}
        />
      )}

      {aviso && <div className="toast" role="status">{aviso}</div>}
    </div>
  )
}

