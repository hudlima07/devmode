import { useEffect, useMemo, useState } from 'react'
import {
  adminApi,
  reais,
  type Faturamento,
  type PedidoAdmin,
  type PeriodoFaturamento,
  type StatusPedido,
} from '../api'
import { pedidosExemplo } from '../dados'

/* Faturamento + demandas do lojista.
   Com backend: números vêm de GET /api/admin/faturamento e /pedidos
   (calculados no servidor dos pedidos reais; cancelado fora da soma).
   Offline (demo): mesma regra aplicada sobre pedidos de demonstração
   sinalizados — nenhum valor aqui é faturamento real. */

const PERIODOS: { valor: PeriodoFaturamento; rotulo: string }[] = [
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: '7dias', rotulo: '7 dias' },
  { valor: '30dias', rotulo: '30 dias' },
  { valor: 'mes', rotulo: 'Mês atual' },
  { valor: 'personalizado', rotulo: 'Personalizado' },
]

const ROTULO_STATUS: Record<StatusPedido, string> = {
  NOVO: 'Novo',
  CONFIRMADO: 'Confirmado',
  ENVIADO: 'Enviado',
  ENTREGUE: 'Entregue',
  CANCELADO: 'Cancelado',
}

/* Mesmo ciclo que o servidor impõe: NOVO→CONFIRMADO→ENVIADO→ENTREGUE/CANCELADO. */
const PROXIMOS: Record<StatusPedido, StatusPedido[]> = {
  NOVO: ['CONFIRMADO', 'CANCELADO'],
  CONFIRMADO: ['ENVIADO', 'CANCELADO'],
  ENVIADO: ['ENTREGUE'],
  ENTREGUE: [],
  CANCELADO: [],
}

function isoLocal(d: Date): string {
  const dois = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`
}

function janela(periodo: PeriodoFaturamento, inicio: string, fim: string): [string, string] {
  const hoje = new Date()
  const atras = (dias: number) => {
    const d = new Date(hoje)
    d.setDate(d.getDate() - dias)
    return isoLocal(d)
  }
  switch (periodo) {
    case 'hoje': return [isoLocal(hoje), isoLocal(hoje)]
    case '7dias': return [atras(6), isoLocal(hoje)]
    case 'mes': return [isoLocal(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), isoLocal(hoje)]
    case 'personalizado': return [inicio, fim]
    default: return [atras(29), isoLocal(hoje)]
  }
}

/* Espelho da regra do servidor, só pro modo demonstração offline. */
function faturamentoDemo(
  pedidos: PedidoAdmin[], periodo: PeriodoFaturamento, inicio: string, fim: string,
): Faturamento {
  const [de, ate] = janela(periodo, inicio, fim)
  const porStatus: Record<string, number> = {
    NOVO: 0, CONFIRMADO: 0, ENVIADO: 0, ENTREGUE: 0, CANCELADO: 0,
  }
  const dias = new Map<string, { totalCentavos: number; pedidos: number }>()
  for (let d = new Date(`${de}T12:00:00`); isoLocal(d) <= ate; d.setDate(d.getDate() + 1)) {
    dias.set(isoLocal(d), { totalCentavos: 0, pedidos: 0 })
  }
  const top = new Map<number, { produtoId: number; nome: string; quantidade: number; receitaCentavos: number }>()
  let total = 0
  let numero = 0
  for (const p of pedidos) {
    const dia = isoLocal(new Date(p.criadoEm))
    if (dia < de || dia > ate) continue
    porStatus[p.status] = (porStatus[p.status] ?? 0) + 1
    if (p.status === 'CANCELADO') continue
    total += p.totalCentavos
    numero++
    const acumulado = dias.get(dia) ?? { totalCentavos: 0, pedidos: 0 }
    acumulado.totalCentavos += p.totalCentavos
    acumulado.pedidos++
    dias.set(dia, acumulado)
    for (const i of p.itens) {
      const t = top.get(i.produtoId) ?? { produtoId: i.produtoId, nome: i.nome, quantidade: 0, receitaCentavos: 0 }
      t.quantidade += i.quantidade
      t.receitaCentavos += i.precoCentavosUnitario * i.quantidade
      top.set(i.produtoId, t)
    }
  }
  return {
    periodo, inicio: de, fim: ate,
    totalFaturadoCentavos: total,
    numeroPedidos: numero,
    ticketMedioCentavos: numero === 0 ? 0 : Math.floor(total / numero),
    pedidosPendentes: pedidos.filter((p) => p.status === 'NOVO' || p.status === 'CONFIRMADO').length,
    pedidosPorStatus: porStatus,
    topProdutos: [...top.values()].sort((a, b) => b.receitaCentavos - a.receitaCentavos).slice(0, 5),
    porDia: [...dias.entries()].map(([data, v]) => ({ data, ...v })),
  }
}

interface Props {
  demo: boolean
  token: string | null
  tratarErro: (err: unknown, mensagem: string) => void
  mostrarAviso: (texto: string) => void
}

export function FaturamentoAdmin({ demo, token, tratarErro, mostrarAviso }: Props) {
  const [periodo, setPeriodo] = useState<PeriodoFaturamento>('30dias')
  const [inicio, setInicio] = useState(() => janela('30dias', '', '')[0])
  const [fim, setFim] = useState(() => isoLocal(new Date()))
  const [aplicado, setAplicado] = useState(0) // personalizado só busca ao aplicar
  const [pedidos, setPedidos] = useState<PedidoAdmin[]>(() => (demo ? pedidosExemplo() : []))
  const [fatServidor, setFatServidor] = useState<Faturamento | null>(null)
  const [carregando, setCarregando] = useState(false)

  useEffect(() => {
    if (demo || !token) return
    let vivo = true
    setCarregando(true)
    Promise.all([
      adminApi.faturamento(token, periodo, periodo === 'personalizado' ? inicio : undefined,
        periodo === 'personalizado' ? fim : undefined),
      adminApi.pedidos(token),
    ])
      .then(([fat, lista]) => {
        if (!vivo) return
        setFatServidor(fat)
        setPedidos(lista)
      })
      .catch((err) => { if (vivo) tratarErro(err, 'Não deu pra carregar o faturamento.') })
      .finally(() => { if (vivo) setCarregando(false) })
    return () => { vivo = false }
    // inicio/fim entram via `aplicado`, pra não buscar a cada tecla
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, token, periodo, aplicado])

  const fat = useMemo(
    () => (demo ? faturamentoDemo(pedidos, periodo, inicio, fim) : fatServidor),
    [demo, pedidos, periodo, inicio, fim, fatServidor],
  )

  async function mudarStatus(pedido: PedidoAdmin, status: StatusPedido) {
    try {
      const atualizado = demo || !token
        ? { ...pedido, status }
        : await adminApi.alterarStatusPedido(token, pedido.id, status)
      setPedidos((a) => a.map((p) => (p.id === pedido.id ? atualizado : p)))
      mostrarAviso(`Pedido #${pedido.id}: ${ROTULO_STATUS[status]}`)
      if (!demo && token) {
        setFatServidor(await adminApi.faturamento(token, periodo,
          periodo === 'personalizado' ? inicio : undefined,
          periodo === 'personalizado' ? fim : undefined))
      }
    } catch (err) {
      tratarErro(err, 'Não deu pra mudar o status do pedido.')
    }
  }

  const maiorDia = Math.max(1, ...(fat?.porDia.map((d) => d.totalCentavos) ?? [1]))
  const passoRotulo = Math.max(1, Math.ceil((fat?.porDia.length ?? 1) / 10))

  return (
    <>
      <section className="admin-card">
        <h2>Faturamento {demo && <em className="fat-demo">(demonstração — backend offline)</em>}</h2>
        <div className="fat-periodos" role="group" aria-label="Período do faturamento">
          {PERIODOS.map((p) => (
            <button
              key={p.valor}
              type="button"
              className={periodo === p.valor ? 'chip ativo' : 'chip'}
              onClick={() => setPeriodo(p.valor)}
            >
              {p.rotulo}
            </button>
          ))}
          {periodo === 'personalizado' && (
            <span className="fat-datas">
              <input type="date" value={inicio} max={fim} aria-label="Data inicial"
                onChange={(e) => setInicio(e.target.value)} />
              <input type="date" value={fim} min={inicio} aria-label="Data final"
                onChange={(e) => setFim(e.target.value)} />
              <button type="button" className="btn-secundario" onClick={() => setAplicado((n) => n + 1)}>
                Aplicar
              </button>
            </span>
          )}
        </div>

        {carregando && !fat && <p className="drawer-nota">Carregando faturamento…</p>}
        {fat && (
          <>
            <div className="fat-cards">
              <div className="fat-card destaque">
                <span>Faturado no período</span>
                <strong>{reais(fat.totalFaturadoCentavos)}</strong>
                <small>pedidos não cancelados</small>
              </div>
              <div className="fat-card">
                <span>Pedidos</span>
                <strong>{fat.numeroPedidos}</strong>
                <small>{fat.inicio.split('-').reverse().join('/')} a {fat.fim.split('-').reverse().join('/')}</small>
              </div>
              <div className="fat-card">
                <span>Ticket médio</span>
                <strong>{reais(fat.ticketMedioCentavos)}</strong>
                <small>por pedido válido</small>
              </div>
              <div className="fat-card">
                <span>Pendentes</span>
                <strong>{fat.pedidosPendentes}</strong>
                <small>novos + confirmados, demanda aberta</small>
              </div>
            </div>

            <div className="fat-status" aria-label="Pedidos por status no período">
              {(Object.keys(ROTULO_STATUS) as StatusPedido[]).map((s) => (
                <span key={s} className={`fat-selo status-${s.toLowerCase()}`}>
                  {ROTULO_STATUS[s]} <strong>{fat.pedidosPorStatus[s] ?? 0}</strong>
                </span>
              ))}
            </div>

            <h3 className="fat-subtitulo">Faturamento por dia</h3>
            <div className="fat-grafico" role="img"
              aria-label={`Gráfico de barras: faturamento diário de ${fat.inicio} a ${fat.fim}, total ${reais(fat.totalFaturadoCentavos)}`}>
              {fat.porDia.map((d, i) => (
                <div key={d.data} className="fat-barra-caixa"
                  title={`${d.data.split('-').reverse().join('/')}: ${reais(d.totalCentavos)} · ${d.pedidos} pedido(s)`}>
                  <div
                    className={d.totalCentavos > 0 ? 'fat-barra' : 'fat-barra vazia'}
                    style={{ height: `${Math.max(3, (d.totalCentavos / maiorDia) * 100)}%` }}
                  />
                  <span>{i % passoRotulo === 0 ? d.data.slice(8) + '/' + d.data.slice(5, 7) : ''}</span>
                </div>
              ))}
            </div>

            <h3 className="fat-subtitulo">Top produtos por receita</h3>
            {fat.topProdutos.length === 0 ? (
              <p className="drawer-nota">Nenhuma venda válida no período.</p>
            ) : (
              <ol className="fat-top">
                {fat.topProdutos.map((t) => (
                  <li key={t.produtoId}>
                    <span>{t.nome}</span>
                    <small>{t.quantidade} un</small>
                    <strong>{reais(t.receitaCentavos)}</strong>
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
      </section>

      <section className="admin-card">
        <h2>Pedidos / demandas ({pedidos.length})</h2>
        {pedidos.length === 0 ? (
          <p className="drawer-nota">Nenhum pedido ainda. Quando um cliente fechar pelo WhatsApp logado, a demanda cai aqui.</p>
        ) : (
          <div className="tabela">
            {pedidos.map((p) => (
              <div key={p.id} className={p.status === 'CANCELADO' ? 'linha-pedido cancelado' : 'linha-pedido'}>
                <div className="item-info">
                  <strong>#{p.id} · {p.clienteNome}</strong>
                  <span>{p.clienteEmail} · {new Date(p.criadoEm).toLocaleString('pt-BR')}</span>
                  <span>
                    {p.itens.map((i) => `${i.quantidade}× ${i.nome} (${i.tamanho}/${i.cor})`).join(' · ')}
                  </span>
                </div>
                <strong>{reais(p.totalCentavos)}</strong>
                <span className={`fat-selo status-${p.status.toLowerCase()}`}>{ROTULO_STATUS[p.status]}</span>
                {PROXIMOS[p.status].length > 0 && (
                  <select
                    className="fat-status-select"
                    aria-label={`Mudar status do pedido ${p.id}`}
                    value=""
                    onChange={(e) => {
                      if (e.target.value) mudarStatus(p, e.target.value as StatusPedido)
                    }}
                  >
                    <option value="">Avançar status…</option>
                    {PROXIMOS[p.status].map((s) => (
                      <option key={s} value={s}>{ROTULO_STATUS[s]}</option>
                    ))}
                  </select>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  )
}
