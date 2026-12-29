import { reais, type Produto } from '../api'
import { imagensDoProduto, lista } from '../comum'
import { Coracao } from './Coracao'

export function CardProduto({ produto, indice, favorito, alternarFavorito, abrir }: {
  produto: Produto
  indice: number
  favorito: boolean
  alternarFavorito: (id: number) => void
  abrir: (p: Produto) => void
}) {
  const segundaFoto = imagensDoProduto(produto)[1]
  return (
    <article
      className="card"
      style={{ animationDelay: `${Math.min(indice, 8) * 60}ms` }}
      onClick={() => abrir(produto)}
    >
      <div className="card-foto">
        <img
          src={produto.imagemUrl}
          alt={produto.nome}
          loading="lazy"
          draggable={false}
          onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')}
        />
        {segundaFoto && (
          <img
            className="card-foto-2"
            src={segundaFoto}
            alt=""
            aria-hidden="true"
            loading="lazy"
            draggable={false}
            onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')}
          />
        )}
        {produto.estoque <= 0 ? (
          <span className="card-tag esgotado">esgotado</span>
        ) : produto.estoque <= 3 ? (
          <span className="card-tag ultimas">últimas {produto.estoque} un</span>
        ) : produto.precoAtacadoCentavos ? (
          <span className="card-tag atacado">atacado {reais(produto.precoAtacadoCentavos)}</span>
        ) : null}
        <Coracao produto={produto} favorito={favorito} alternar={alternarFavorito} />
      </div>
      <div className="card-corpo">
        <p className="card-sku">DVM-{String(produto.id).padStart(3, '0')} · {produto.categoria.toUpperCase()}</p>
        <h3>{produto.nome}</h3>
        <p className="card-tamanhos">{lista(produto.tamanhos).join(' · ')}</p>
        <div className="card-linha">
          <strong>{reais(produto.precoCentavos)}</strong>
          <span className="card-mais" aria-hidden="true">+</span>
        </div>
      </div>
    </article>
  )
}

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
