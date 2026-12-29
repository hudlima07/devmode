import { reais } from '../api'
import {
  precoUnitario,
  quantidadeDoProduto,
  resumirSacola,
  useOverlay,
  type ItemCarrinho,
  type SessaoCliente,
} from '../comum'
import { BotaoSegurar } from './BotaoSegurar'
import { Turnstile } from './Turnstile'

export function CarrinhoDrawer({
  carrinho,
  minimoAtacado,
  cliente,
  fechando,
  fechar,
  alterarQuantidade,
  limpar,
  fecharWhatsApp,
  aoMudarTurnstile,
}: {
  carrinho: ItemCarrinho[]
  minimoAtacado: number
  cliente: SessaoCliente | null
  fechando: number
  fechar: () => void
  alterarQuantidade: (chave: string, delta: number) => void
  limpar: () => void
  fecharWhatsApp: () => void
  aoMudarTurnstile: (token: string) => void
}) {
  useOverlay(fechar)
  const resumo = resumirSacola(carrinho, minimoAtacado)

  return (
    <div className="overlay" onClick={fechar}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()} aria-label="Sua sacola">
        <div className="drawer-topo">
          <h2>Sua sacola</h2>
          <button className="btn-fechar" onClick={fechar} aria-label="Fechar sacola">×</button>
        </div>
        {carrinho.length === 0 ? (
          <p className="vazio">Sacola vazia por enquanto. Bora escolher uma peça?</p>
        ) : (
          <>
            {carrinho.map((i) => {
              const unitario = precoUnitario(i, resumo.atacadoAtivo)
              const noAtacado = resumo.atacadoAtivo && i.produto.precoAtacadoCentavos != null
              const noLimite = quantidadeDoProduto(carrinho, i.produto.id) >= i.produto.estoque
              return (
                <div key={i.chave} className="item-carrinho">
                  <img src={i.produto.imagemUrl} alt="" />
                  <div className="item-info">
                    <strong>{i.produto.nome}</strong>
                    <span>{i.tamanho} · {i.cor}</span>
                    <span>
                      {noAtacado && (
                        <s className="preco-riscado">
                          {reais(i.produto.precoCentavos * i.quantidade)}
                        </s>
                      )}{' '}
                      {reais(unitario * i.quantidade)}
                      {noAtacado && <em className="item-atacado"> atacado</em>}
                    </span>
                  </div>
                  <div className="item-qtd">
                    <button
                      aria-label="Diminuir quantidade"
                      onClick={() => alterarQuantidade(i.chave, -1)}
                    >
                      −
                    </button>
                    <span>{i.quantidade}</span>
                    <button
                      aria-label="Aumentar quantidade"
                      disabled={noLimite}
                      title={noLimite ? 'Estoque máximo na sacola' : undefined}
                      onClick={() => alterarQuantidade(i.chave, 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
              )
            })}

            {resumo.qtdElegivel > 0 && (
              <div
                className={resumo.atacadoAtivo ? 'sacola-atacado ativo' : 'sacola-atacado'}
                role="status"
              >
                {resumo.atacadoAtivo ? (
                  <>
                    <strong>Atacado ativado</strong> — você economiza {reais(resumo.economia)}.
                    <span>A loja confirma a condição final na conversa do WhatsApp.</span>
                  </>
                ) : (
                  <>
                    Faltam <strong>{resumo.faltamAtacado}</strong>{' '}
                    {resumo.faltamAtacado === 1 ? 'peça' : 'peças'} com preço de atacado pra
                    ativar o atacado (a partir de {minimoAtacado} peças).
                  </>
                )}
              </div>
            )}

            {resumo.economia > 0 && (
              <>
                <div className="drawer-linha-total">
                  <span>Subtotal varejo</span>
                  <s className="preco-riscado">{reais(resumo.subtotalVarejo)}</s>
                </div>
                <div className="drawer-linha-total desconto">
                  <span>Desconto atacado</span>
                  <span>−{reais(resumo.economia)}</span>
                </div>
              </>
            )}
            <div className="drawer-total">
              <span>Total</span>
              <strong>{reais(resumo.total)}</strong>
            </div>
            {cliente && !cliente.demo && !cliente.emailConfirmado && (
              <p className="confirmar-aviso">
                Confirme seu e-mail pra registrar o pedido na conta.
              </p>
            )}
            {cliente && !cliente.demo && cliente.emailConfirmado && (
              <Turnstile acao="pedido" aoMudar={aoMudarTurnstile} />
            )}
            <button className="btn-whats" onClick={fecharWhatsApp} disabled={fechando > 0}>
              <span
                className="progresso"
                style={{ transform: `scaleX(${fechando})` }}
                aria-hidden="true"
              />
              <span className="rotulo-btn">
                {fechando > 0 ? 'Preparando seu pedido…' : 'Fechar pelo WhatsApp'}
              </span>
            </button>
            <BotaoSegurar
              rotulo="Segure para limpar a sacola"
              rotuloSegurando="Soltar cancela…"
              aoConfirmar={limpar}
            />
            <p className="drawer-nota">Você confirma pagamento e entrega direto com a loja na conversa.</p>
          </>
        )}
      </aside>
    </div>
  )
}
