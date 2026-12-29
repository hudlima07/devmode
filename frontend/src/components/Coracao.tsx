import type { Produto } from '../api'

/* Coração de preenchimento limpo: amarelo elétrico quando favorito
   (verde fica só pro WhatsApp e status técnicos). */
export function Coracao({ produto, favorito, alternar }: {
  produto: Produto
  favorito: boolean
  alternar: (id: number) => void
}) {
  return (
    <button
      className={favorito ? 'btn-coracao favorito' : 'btn-coracao'}
      aria-label={favorito ? `Desfavoritar ${produto.nome}` : `Favoritar ${produto.nome}`}
      aria-pressed={favorito}
      onClick={(e) => {
        e.stopPropagation()
        alternar(produto.id)
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          className="coracao-forma"
          d="M12 20.5s-7-4.6-9.3-8.7C1.2 9 3 5.7 6 5.7c1.8 0 3.1 1 3.9 2.2L12 10l2.1-2.1c.8-1.2 2.1-2.2 3.9-2.2 3 0 4.8 3.3 3.3 6.1C19 15.9 12 20.5 12 20.5z"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  )
}
