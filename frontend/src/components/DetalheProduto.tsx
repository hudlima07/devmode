import { useEffect, useState } from 'react'
import { reais, type Produto } from '../api'
import { imagensDoProduto, lista, MINIMO_ATACADO, useOverlay } from '../comum'
import { Coracao } from './Coracao'

/* Guia de medidas em cm. Tamanhos numéricos (calça) usam cintura. */
const MEDIDAS_LETRA = [
  { tamanho: 'P', torax: 96, comprimento: 68 },
  { tamanho: 'M', torax: 102, comprimento: 70 },
  { tamanho: 'G', torax: 108, comprimento: 72 },
  { tamanho: 'GG', torax: 114, comprimento: 74 },
]
const MEDIDAS_NUMERO = [
  { tamanho: '38', torax: 76, comprimento: 102 },
  { tamanho: '40', torax: 80, comprimento: 104 },
  { tamanho: '42', torax: 84, comprimento: 106 },
  { tamanho: '44', torax: 88, comprimento: 108 },
]

export function DetalheProduto({
  produto,
  favorito,
  alternarFavorito,
  fechar,
  adicionar,
  jaNaSacola,
  minimoAtacado = MINIMO_ATACADO,
}: {
  produto: Produto
  favorito: boolean
  alternarFavorito: (id: number) => void
  fechar: () => void
  adicionar: (p: Produto, tamanho: string, cor: string, qtd: number) => void
  /** Quantidade deste produto que já está na sacola (desconta do estoque). */
  jaNaSacola: number
  minimoAtacado?: number
}) {
  const tamanhos = lista(produto.tamanhos)
  const cores = lista(produto.cores)
  const fotos = imagensDoProduto(produto)
  const [tamanho, setTamanho] = useState(tamanhos[0] ?? 'Único')
  const [cor, setCor] = useState(cores[0] ?? '')
  const [quantidade, setQuantidade] = useState(1)
  const [foto, setFoto] = useState(0)

  useOverlay(fechar)

  const esgotado = produto.estoque <= 0
  const disponivel = Math.max(0, produto.estoque - jaNaSacola)
  const ultimas = !esgotado && produto.estoque <= 3

  // Nunca deixar selecionar acima do estoque disponível.
  useEffect(() => {
    setQuantidade((q) => Math.min(Math.max(1, q), Math.max(1, disponivel)))
  }, [disponivel])

  const medidas = tamanhos.some((t) => /^\d+$/.test(t)) ? MEDIDAS_NUMERO : MEDIDAS_LETRA
  const rotuloMedida = medidas === MEDIDAS_NUMERO ? 'Cintura' : 'Tórax'

  return (
    <div className="overlay" onClick={fechar}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={produto.nome}>
        <button className="btn-fechar modal-fechar" onClick={fechar} aria-label="Fechar detalhe">×</button>
        <div className="modal-foto">
          {fotos.length <= 1 && (
            <span className="modal-vertical" aria-hidden="true">DEVMODE LAB — FICHA DO PRODUTO</span>
          )}
          <img
            src={fotos[foto]}
            alt={produto.nome}
            onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')}
          />
          <Coracao produto={produto} favorito={favorito} alternar={alternarFavorito} />
          {fotos.length > 1 && (
            <>
              <button
                type="button"
                className="galeria-seta anterior"
                aria-label="Foto anterior"
                onClick={() => setFoto((f) => (f - 1 + fotos.length) % fotos.length)}
              >
                ‹
              </button>
              <button
                type="button"
                className="galeria-seta proxima"
                aria-label="Próxima foto"
                onClick={() => setFoto((f) => (f + 1) % fotos.length)}
              >
                ›
              </button>
              <div className="galeria-miniaturas">
                {fotos.map((src, i) => (
                  <button
                    key={src}
                    type="button"
                    className={i === foto ? 'miniatura ativa' : 'miniatura'}
                    aria-label={`Ver foto ${i + 1} de ${produto.nome}`}
                    aria-pressed={i === foto}
                    onClick={() => setFoto(i)}
                  >
                    <img src={src} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="modal-corpo">
          <span className="modal-cat">{produto.categoria}</span>
          <h2>{produto.nome}</h2>
          <p>{produto.descricao}</p>
          <p className="modal-preco">
            {reais(produto.precoCentavos)}
            {produto.precoAtacadoCentavos && (
              <small className="atacado-condicao">
                atacado {reais(produto.precoAtacadoCentavos)} (a partir de {minimoAtacado} peças)
              </small>
            )}
          </p>

          <label className="rotulo">Tamanho</label>
          <div className="opcoes">
            {tamanhos.map((t) => (
              <button key={t} className={tamanho === t ? 'opcao ativa' : 'opcao'} onClick={() => setTamanho(t)}>
                {t}
              </button>
            ))}
          </div>

          <details className="guia-medidas">
            <summary>Guia de medidas</summary>
            <table>
              <thead>
                <tr>
                  <th scope="col">Tamanho</th>
                  <th scope="col">{rotuloMedida} (cm)</th>
                  <th scope="col">Comprimento (cm)</th>
                </tr>
              </thead>
              <tbody>
                {medidas.map((m) => (
                  <tr key={m.tamanho} className={m.tamanho === tamanho ? 'medida-atual' : undefined}>
                    <th scope="row">{m.tamanho}</th>
                    <td>{m.torax}</td>
                    <td>{m.comprimento}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="guia-caimento">
              Modelagem regular com stretch · Modelo veste G (1,80m / 78kg)
            </p>
          </details>

          <label className="rotulo">Cor</label>
          <div className="opcoes">
            {cores.map((c) => (
              <button key={c} className={cor === c ? 'opcao ativa' : 'opcao'} onClick={() => setCor(c)}>
                {c}
              </button>
            ))}
          </div>

          <label className="rotulo">Quantidade</label>
          <div className="item-qtd">
            <button
              aria-label="Diminuir quantidade"
              disabled={quantidade <= 1}
              onClick={() => setQuantidade(Math.max(1, quantidade - 1))}
            >
              −
            </button>
            <span>{quantidade}</span>
            <button
              aria-label="Aumentar quantidade"
              disabled={quantidade >= disponivel}
              onClick={() => setQuantidade(Math.min(disponivel, quantidade + 1))}
            >
              +
            </button>
          </div>
          {esgotado ? (
            <p className="estoque-aviso esgotado">● esgotado no momento</p>
          ) : disponivel === 0 ? (
            <p className="estoque-aviso esgotado">● você já tem todo o estoque na sacola</p>
          ) : ultimas ? (
            <p className="estoque-aviso ultimas">● últimas {produto.estoque} un</p>
          ) : jaNaSacola > 0 ? (
            <p className="estoque-aviso">{jaNaSacola} já na sacola · {disponivel} disponíveis</p>
          ) : null}

          <button
            className="btn-primario largo"
            disabled={disponivel === 0}
            onClick={() => adicionar(produto, tamanho, cor, quantidade)}
          >
            {esgotado
              ? 'Esgotado'
              : disponivel === 0
                ? 'Estoque todo na sacola'
                : `Adicionar à sacola — ${reais(produto.precoCentavos * quantidade)}`}
          </button>
          <dl className="modal-spec">
            <div><dt>SKU</dt><dd>DVM-{String(produto.id).padStart(3, '0')}</dd></div>
            <div><dt>Categoria</dt><dd>{produto.categoria}</dd></div>
            <div><dt>Composição</dt><dd>{produto.composicao ?? 'Poliamida + Elastano Tech'}</dd></div>
            {produto.gramatura && (
              <div><dt>Gramatura</dt><dd>{produto.gramatura}</dd></div>
            )}
            <div>
              <dt>Acabamento</dt>
              <dd>{produto.acabamento ?? 'Antiamarrotado · Antiodor · Stretch 4 vias'}</dd>
            </div>
            <div><dt>Lavagem</dt><dd>{produto.lavagem ?? 'Máquina frio · Não precisa passar'}</dd></div>
            <div><dt>Estoque</dt><dd>{produto.estoque} un</dd></div>
            <div>
              <dt>Status</dt>
              {esgotado ? (
                <dd className="spec-esgotado">● esgotado</dd>
              ) : ultimas ? (
                <dd className="spec-alerta">● últimas {produto.estoque} un</dd>
              ) : (
                <dd className="spec-ok">● disponível</dd>
              )}
            </div>
          </dl>
        </div>
      </div>
    </div>
  )
}
