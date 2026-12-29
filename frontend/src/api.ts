// Cliente da API do backend Spring Boot.
// Se a API não responder, a loja usa os dados de exemplo (dados.ts),
// pra demonstração nunca abrir vazia. Com o backend no ar, tudo vem dele.
import { catalogoExemplo } from './dados'

const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8080'

export interface Loja {
  nome: string
  whatsapp: string
  instagram: string
  /** Mínimo de peças elegíveis pro preço de atacado (backend pode mandar). */
  minimoAtacado?: number | null
}
export interface Categoria { id: number; nome: string }
export interface Produto {
  id: number
  nome: string
  descricao: string
  precoCentavos: number
  precoAtacadoCentavos: number | null
  categoriaId: number
  categoria: string
  tamanhos: string
  cores: string
  estoque: number
  ativo: boolean
  imagemUrl: string
  /* Ficha técnica e galeria: opcionais até o backend mandar esses campos.
     Sem eles, o front usa os fallbacks da marca (ver DetalheProduto). */
  composicao?: string | null
  gramatura?: string | null
  acabamento?: string | null
  lavagem?: string | null
  imagens?: string[] | null
}
export interface Catalogo { loja: Loja; categorias: Categoria[]; produtos: Produto[] }

export class ErroApi extends Error {
  constructor(public status: number, mensagem: string) { super(mensagem) }
}

async function pedir<T>(caminho: string, opcoes: RequestInit = {}, token?: string, timeoutMs = 3000): Promise<T> {
  const controle = new AbortController()
  const timer = setTimeout(() => controle.abort(), timeoutMs)
  try {
    const resp = await fetch(`${BASE}${caminho}`, {
      ...opcoes,
      signal: controle.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(opcoes.headers ?? {}),
      },
    })
    if (!resp.ok) {
      const corpo = await resp.json().catch(() => null)
      throw new ErroApi(resp.status, corpo?.erro ?? `Erro ${resp.status}`)
    }
    return resp.status === 204 ? (undefined as T) : ((await resp.json()) as T)
  } finally {
    clearTimeout(timer)
  }
}

export async function buscarCatalogo(): Promise<{ catalogo: Catalogo; online: boolean }> {
  try {
    return { catalogo: await pedir<Catalogo>('/api/catalogo'), online: true }
  } catch {
    return { catalogo: catalogoExemplo, online: false }
  }
}

export interface Sessao {
  token: string; email: string; nome: string; papel: 'CLIENTE' | 'ADMIN'
  emailConfirmado: boolean; idade: number | null
}

/** Chave pública do Cloudflare Turnstile (a secreta fica só no servidor). */
export const TURNSTILE_SITE_KEY =
  (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) ?? ''

export async function login(email: string, senha: string, site = '', turnstileToken = ''): Promise<Sessao> {
  return pedir<Sessao>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, senha, site, turnstileToken }),
  }, undefined, 8000)
}

export async function cadastrar(
  nome: string, email: string, senha: string, dataNascimento: string, site = '', turnstileToken = '',
): Promise<Sessao> {
  return pedir<Sessao>('/api/auth/cadastro', {
    method: 'POST',
    body: JSON.stringify({ nome, email, senha, dataNascimento, site, turnstileToken }),
  }, undefined, 8000)
}

export interface MensagemConta { mensagem: string; emailConfirmado: boolean }

export async function confirmarEmail(token: string): Promise<MensagemConta> {
  return pedir<MensagemConta>('/api/auth/confirmar-email', {
    method: 'POST',
    body: JSON.stringify({ token }),
  }, undefined, 8000)
}

export async function reenviarConfirmacao(token: string): Promise<MensagemConta> {
  return pedir<MensagemConta>('/api/auth/reenviar-confirmacao', { method: 'POST' }, token, 8000)
}

export interface ItemPedido {
  produtoId: number; nome: string; tamanho: string; cor: string
  quantidade: number; precoCentavosUnitario: number
}
export interface Pedido {
  id: number; totalCentavos: number; status: string; criadoEm: string; itens: ItemPedido[]
}

export const clienteApi = {
  me: (token: string) => pedir<{ id: number; nome: string; email: string; papel: string; emailConfirmado: boolean; idade: number | null }>('/api/cliente/me', {}, token),
  favoritos: (token: string) => pedir<number[]>('/api/cliente/favoritos', {}, token),
  favoritar: (token: string, produtoId: number) =>
    pedir<void>(`/api/cliente/favoritos/${produtoId}`, { method: 'POST' }, token),
  desfavoritar: (token: string, produtoId: number) =>
    pedir<void>(`/api/cliente/favoritos/${produtoId}`, { method: 'DELETE' }, token),
  pedidos: (token: string) => pedir<Pedido[]>('/api/cliente/pedidos', {}, token),
  // Sem total no corpo: quem calcula é o servidor, pelo preço do banco.
  criarPedido: (
    token: string,
    itens: { produtoId: number; tamanho: string; cor: string; quantidade: number }[],
    turnstileToken = '',
  ) =>
    pedir<Pedido>('/api/cliente/pedidos', {
      method: 'POST', body: JSON.stringify({ itens, turnstileToken }),
    }, token, 8000),
}

export type StatusPedido = 'NOVO' | 'CONFIRMADO' | 'ENVIADO' | 'ENTREGUE' | 'CANCELADO'
export interface PedidoAdmin extends Pedido {
  clienteNome: string
  clienteEmail: string
  status: StatusPedido
}
export type PeriodoFaturamento = 'hoje' | '7dias' | '30dias' | 'mes' | 'personalizado'
export interface Faturamento {
  periodo: string
  inicio: string
  fim: string
  totalFaturadoCentavos: number
  numeroPedidos: number
  ticketMedioCentavos: number
  pedidosPendentes: number
  pedidosPorStatus: Record<string, number>
  topProdutos: { produtoId: number; nome: string; quantidade: number; receitaCentavos: number }[]
  porDia: { data: string; totalCentavos: number; pedidos: number }[]
}

export const adminApi = {
  produtos: (token: string) => pedir<Produto[]>('/api/admin/produtos', {}, token),
  criarProduto: (token: string, corpo: unknown) =>
    pedir<Produto>('/api/admin/produtos', { method: 'POST', body: JSON.stringify(corpo) }, token),
  editarProduto: (token: string, id: number, corpo: unknown) =>
    pedir<Produto>(`/api/admin/produtos/${id}`, { method: 'PUT', body: JSON.stringify(corpo) }, token),
  excluirProduto: (token: string, id: number) =>
    pedir<void>(`/api/admin/produtos/${id}`, { method: 'DELETE' }, token),
  salvarLoja: (token: string, corpo: Loja) =>
    pedir<Loja>('/api/admin/loja', { method: 'PUT', body: JSON.stringify(corpo) }, token),
  // Faturamento calculado no servidor dos pedidos reais (cancelado fora da soma).
  faturamento: (token: string, periodo: PeriodoFaturamento, inicio?: string, fim?: string) => {
    const q = new URLSearchParams({ periodo })
    if (inicio) q.set('inicio', inicio)
    if (fim) q.set('fim', fim)
    return pedir<Faturamento>(`/api/admin/faturamento?${q}`, {}, token, 8000)
  },
  pedidos: (token: string) => pedir<PedidoAdmin[]>('/api/admin/pedidos', {}, token, 8000),
  alterarStatusPedido: (token: string, id: number, status: StatusPedido) =>
    pedir<PedidoAdmin>(`/api/admin/pedidos/${id}/status`, {
      method: 'PATCH', body: JSON.stringify({ status }),
    }, token, 8000),
}

export function reais(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
