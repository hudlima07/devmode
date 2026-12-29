import { useEffect, useId, useRef } from 'react'
import type { Loja, Produto, Sessao } from './api'

export type Tema = 'claro' | 'escuro'
export type SessaoCliente = Sessao & { demo?: boolean }

export interface ItemCarrinho {
  chave: string
  produto: Produto
  tamanho: string
  cor: string
  quantidade: number
}

export function lista(texto: string): string[] {
  return texto.split(',').map((t) => t.trim()).filter(Boolean)
}

export const semMovimento = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* Atacado: a partir de MINIMO_ATACADO peças elegíveis (com preço de atacado)
   na sacola, o preço de atacado vale pra essas peças. A loja pode mudar o
   mínimo via catalogo.loja.minimoAtacado quando o backend mandar.
   O servidor aplica a mesma regra ao registrar o pedido (PedidoItem com
   preço de atacado), então total exibido = total registrado. */
export const MINIMO_ATACADO = 6

export function minimoAtacadoDaLoja(loja: Loja): number {
  const m = loja.minimoAtacado
  return typeof m === 'number' && m > 0 ? Math.floor(m) : MINIMO_ATACADO
}

export interface ResumoSacola {
  qtdTotal: number
  qtdElegivel: number
  atacadoAtivo: boolean
  faltamAtacado: number
  subtotalVarejo: number
  total: number
  economia: number
}

export function precoUnitario(item: ItemCarrinho, atacadoAtivo: boolean): number {
  return atacadoAtivo && item.produto.precoAtacadoCentavos != null
    ? item.produto.precoAtacadoCentavos
    : item.produto.precoCentavos
}

export function resumirSacola(carrinho: ItemCarrinho[], minimo = MINIMO_ATACADO): ResumoSacola {
  const qtdTotal = carrinho.reduce((s, i) => s + i.quantidade, 0)
  const qtdElegivel = carrinho
    .filter((i) => i.produto.precoAtacadoCentavos != null)
    .reduce((s, i) => s + i.quantidade, 0)
  const atacadoAtivo = qtdElegivel >= minimo
  const subtotalVarejo = carrinho.reduce((s, i) => s + i.produto.precoCentavos * i.quantidade, 0)
  const total = carrinho.reduce((s, i) => s + precoUnitario(i, atacadoAtivo) * i.quantidade, 0)
  return {
    qtdTotal,
    qtdElegivel,
    atacadoAtivo,
    faltamAtacado: Math.max(0, minimo - qtdElegivel),
    subtotalVarejo,
    total,
    economia: subtotalVarejo - total,
  }
}

export function quantidadeDoProduto(carrinho: ItemCarrinho[], produtoId: number): number {
  return carrinho.filter((i) => i.produto.id === produtoId).reduce((s, i) => s + i.quantidade, 0)
}

/* Fotos do produto: imagens[] (quando o backend mandar) com imagemUrl
   sempre como capa. Sem imagens, é só a capa — compatível com hoje. */
export function imagensDoProduto(produto: Produto): string[] {
  const extras = (produto.imagens ?? []).filter(Boolean)
  return [...new Set([produto.imagemUrl, ...extras].filter(Boolean))]
}

/* Overlay acessível: Escape fecha (só o de cima, se empilhar) e o scroll
   do fundo trava enquanto qualquer overlay estiver aberto. */
const pilhaOverlays: string[] = []
let overflowOriginal = ''

export function useOverlay(fechar: () => void) {
  const id = useId()
  const fecharRef = useRef(fechar)
  fecharRef.current = fechar
  useEffect(() => {
    if (pilhaOverlays.length === 0) overflowOriginal = document.body.style.overflow
    pilhaOverlays.push(id)
    document.body.style.overflow = 'hidden'
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && pilhaOverlays[pilhaOverlays.length - 1] === id) {
        fecharRef.current()
      }
    }
    window.addEventListener('keydown', aoTeclar)
    return () => {
      window.removeEventListener('keydown', aoTeclar)
      const i = pilhaOverlays.indexOf(id)
      if (i >= 0) pilhaOverlays.splice(i, 1)
      if (pilhaOverlays.length === 0) document.body.style.overflow = overflowOriginal
    }
  }, [id])
}
