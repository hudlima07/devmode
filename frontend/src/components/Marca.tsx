import type { Tema } from '../comum'

export function BotaoTema({ tema, alternarTema }: { tema: Tema; alternarTema: () => void }) {
  return (
    <button
      className="btn-icone"
      onClick={alternarTema}
      aria-label={tema === 'claro' ? 'Mudar pro tema escuro' : 'Mudar pro tema claro'}
      title={tema === 'claro' ? 'Tema escuro' : 'Tema claro'}
    >
      {tema === 'claro' ? '☾' : '☀'}
    </button>
  )
}


/* ---------------- identidade DEVMODE ----------------
   Símbolo: a tag </> do código — a barra sobe e dobra virando o gancho
   do cabide. Um símbolo, três ideias: código + roupa + loja. */
export function Simbolo({ tamanho = 32 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 72 64" fill="none" aria-hidden="true" className="simbolo">
      <path d="M20 18 L7 32 L20 46" stroke="currentColor" strokeWidth="7" strokeLinecap="square" strokeLinejoin="miter" />
      <path d="M30 52 L43 17 L43 8 L34 8" stroke="var(--acento)" strokeWidth="7" strokeLinecap="square" strokeLinejoin="miter" />
      <path d="M53 18 L66 32 L53 46" stroke="currentColor" strokeWidth="7" strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  )
}

/* Wordmark: DEV em tinta, MODE no amarelo elétrico, Archivo 900 caixa-alta. */
export function Marca() {
  return (
    <span className="marca">
      <Simbolo tamanho={38} />
      <span className="marca-texto"><span className="marca-dev">DEV</span><span className="marca-mode">MODE</span></span>
    </span>
  )
}
