# DEVMODE — regras.md (sistema de design)

> Método: referências reais premiadas → padrões extraídos → regras → geração.
> Referências estudadas (padrões, nunca cópia de layout/texto/foto):
> **Stone Island (R/GA)** — LAB/LIFE, linguagem minimalista utilitária, navegação
> como manual de instrução, produto como inovação técnica;
> **ACRONYM** — minimalismo sci-fi/militar, função escondida sob superfície limpa,
> vocabulário de especificação; **Arc'teryx Veilance** — respiro, monocromia,
> quieto e preciso; **Stone Island Shadow Project** — manual técnico, grade de
> pilares, diagramas, tipografia precisa; **Awwwards (fashion/e-commerce)** —
> tipografia editorial gigante ocupando a viewport, foto full-bleed com texto
> sobre a imagem, hierarquia por escala extrema, um único acento de cor.

## Conceito
Laboratório de roupa para dev. A loja é uma **ficha técnica viva**: cada seção é
um módulo numerado (`01 / FICHA TÉCNICA`), cada produto tem SKU, especificação e
índice — como manual de equipamento, não vitrine genérica de e-commerce.
Slogan: **Não amassa. Não trava.** Símbolo: tag `</>` com a barra virando gancho
de cabide (código + roupa + loja num desenho só).

## Cores (disciplina: 95% monocromia, 1 acento)
| Token | Valor | Uso |
|---|---|---|
| `--preto-lab` | `#101010` | hero, faixas, footer, tinta |
| `--acento` | `#FFE500` | único acento: CTA, selo, ponto final, hover |
| `--terminal` | `#00C853` | só detalhe de código: `</>`, coração, spec ok |
| `--papel` | `#E8E8E6` | fundo dia (off-white frio) |
| `--grafite` | `#16181B` | cartão noite |
| `--tinta` | `#101114` / `#EDEDEA` | texto dia / noite |

Regra: amarelo é pontuação, não preenchimento de área grande (exceto marquee e
selo). Verde nunca compete com amarelo: verde = código/status, amarelo = ação.

## Tipografia (2 famílias + mono de sistema)
- **Archivo 900** — display: caixa-alta, letter-spacing `-0.03em`, line-height
  `0.88–0.95`. Escala dramática: hero `clamp(64px, 13vw, 176px)`, seção
  `clamp(40px, 6vw, 72px)`. Hierarquia é escala, não enfeite.
- **Inter 400–700** — corpo/UI: 16–18px, line-height 1.55.
- **Mono do sistema** (`ui-monospace`) — metadado técnico: SKU, índice, spec,
  coordenadas. 11–13px, caixa-alta, letter-spacing `0.08–0.14em`.
- Contraste de escala é obrigatório: metadado de 11px ao lado de display de
  120px+. Sem escala dramática, vira genérico.

## Espaçamento e forma
- Grade de **8 pontos**: todo espaçamento múltiplo de 8px (4px só meio-passo).
- Container editorial `1240px`; hero e faixas **full-bleed** ponta a ponta.
- Raios: editorial = **0–4px** nos blocos de conteúdo (manual técnico não tem
  canto fofo); pílula só em chip/coração/flutuante. Sombra = deslocamento duro
  (`8px 8px 0`), nunca sombra difusa de template.
- Linhas de grade blueprint de fundo (1px, 6–8% de opacidade) no catálogo.
- Grid quebrado com intenção: título deslocado, número outline atrás da seção,
  card destaque ocupando 2 colunas, imagem sangrando a borda.

## Composição (regras anti-genérico)
1. Texto sobre a foto (overlay editorial), não foto dentro de card com moldura.
2. Cada seção tem índice mono (`01`, `02`…) + nome técnico + linha de régua.
3. Produto = ficha: SKU `DVM-001`, categoria, tamanhos, spec rápida no hover.
4. Benefício = especificação de laboratório (tabela/barra), não ícone fofo.
5. Um gesto tipográfico por tela (outline, deslocamento, corte na borda).
6. Respiro é material: seção sem respiro de 64px+ está errada.
7. Nada de depoimento/número inventado: prova é especificação e produto.

## Movimento
- Curvas: `--suave cubic-bezier(0.22,1,0.36,1)`, `--mola cubic-bezier(0.22,1.4,0.36,1)`.
- Durações: micro 200–300ms, reveal 600ms com stagger de 60ms, marquee 22s.
- Reveal: sobe 24px + fade, uma vez, ao entrar (IntersectionObserver).
- Parallax sutil só no hero (foto anda menos que o texto), via `--scroll`.
- Hover de produto: foto dessaturada → cor + zoom 1.06 + ficha desliza de baixo.
- Cursor anel `mix-blend-difference` só em `pointer: fine`.
- `prefers-reduced-motion`: tudo desliga, conteúdo visível sem animação.

## Mobile (390px, igualmente premiado)
- Display continua gigante (clamp), deslocamento reduzido, sem overflow-x.
- Grade 2 colunas, ficha do card vira toque (abre detalhe), chips roláveis.
- Metadado mono continua — é a assinatura, não some no celular.

## O que nunca fazer
- Card genérico com sombra difusa e raio 16px em tudo.
- Gradiente roxo/azul de template, emoji como ícone, eyebrow decorativo.
- Copiar layout, texto ou foto de referência. Padrão sim, cópia não.
