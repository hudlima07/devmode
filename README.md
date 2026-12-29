# DEVMODE — Não amassa. Não trava.

Roupa tech para desenvolvedores: tecido que não amassa, não desbota, antiodor,
stretch e que seca rápido. Identidade: símbolo </> com a barra virando gancho
de cabide; preto + amarelo elétrico saturado de alto contraste, verde terminal
nos detalhes de código, tipografia gigante e movimento.

Loja com catálogo online, sacola de compras e fechamento do pedido
pelo WhatsApp, mais um painel pro lojista cadastrar e editar os produtos.
Projeto de portfólio do Hudson Lima, feito com Java e React.

## O que tem

- Catálogo com filtro por categoria e busca
- Detalhe do produto com escolha de tamanho, cor e quantidade
- Sacola com total e botão que monta a mensagem do pedido no WhatsApp
- Preço de varejo e preço de atacado por produto
- Painel admin (`#/admin`) com login, faturamento e demandas (pedidos),
  cadastro/edição/exclusão de produtos,
  mostrar/ocultar peça e dados da loja (nome, WhatsApp e Instagram)
- Conta do cliente com data de nascimento (18+ calculado no servidor) e
  confirmação de e-mail por link (24h, uso único) antes de favoritar/comprar

## Stack

- Backend: Spring Boot 3.3.5 + Java 17, JPA, H2 em desenvolvimento
  (PostgreSQL em produção pelas variáveis `DB_URL`, `DB_USER`, `DB_PASSWORD`),
  login com JWT
- Frontend: React 18 + Vite + TypeScript

## Rodando localmente

Backend (porta 8080):

```bash
cd backend
mvn spring-boot:run
```

Frontend (porta 5173):

```bash
cd frontend
npm install
npm run dev
```

A loja abre em http://localhost:5173 e o painel em http://localhost:5173/#/admin

Se o backend estiver desligado, o front abre com produtos de exemplo
(iguais ao seed) só pra demonstração — com a API no ar, tudo vem dela.

## Acesso do painel

- E-mail: `admin@loja.com`
- Senha: `123456`

Troque a senha e o número de WhatsApp (hoje é um número de exemplo)
antes de usar de verdade: em produção, defina as variáveis de ambiente
`ADMIN_EMAIL` e `ADMIN_PASSWORD` (e `JWT_SECRET`) com valores fortes —
o login de demonstração acima só vale pro portfólio. O WhatsApp da loja
fica em Painel → Dados da loja.

## API

| Método | Rota | Acesso | Descrição |
| --- | --- | --- | --- |
| GET | `/api/catalogo` | público | loja + categorias + produtos ativos |
| GET | `/api/produtos/{id}` | público | detalhe de um produto |
| POST | `/api/auth/login` | público | login do lojista (JWT) |
| GET/POST/PUT/DELETE | `/api/admin/produtos` | admin | CRUD de produtos |
| GET/POST/PUT/DELETE | `/api/admin/categorias` | admin | CRUD de categorias |
| GET/PUT | `/api/admin/loja` | admin | nome, WhatsApp e Instagram da loja |

Preços trafegam em centavos (`precoCentavos`, `precoAtacadoCentavos`).

## Conta do cliente e segurança

- Cadastro/login de cliente separados do painel: papéis `CLIENTE` e `ADMIN`
  verificados no servidor em toda rota privada (`/api/cliente/**`, `/api/admin/**`).
- **Idade**: cadastro pede data de nascimento e o servidor calcula a idade —
  menor de 18, data futura ou absurda é recusado no servidor (o front só exibe).
  A maioridade é revalidada pelo banco na hora do pedido.
- **Confirmação de e-mail**: no cadastro vai um link válido por 24h e de uso
  único (no banco fica só o hash SHA-256 do token). A conta pode entrar sem
  confirmar, mas **só favorita e compra depois de confirmar**. Reenvio tem
  rate limit (3/hora) e invalida o link anterior.
- **Cloudflare Turnstile** (anti-robô): widget no cadastro, login e fechamento
  do pedido; o token é validado **no servidor** na API da Cloudflare. Com a
  chave secreta definida, token ausente/inválido é recusado sempre. Sem chave
  (dev/demo), valem honeypot + rate limit.
- Favoritos do cliente ficam no servidor; visitante usa o aparelho e, ao entrar
  com e-mail confirmado, os favoritos locais são sincronizados pra conta.
- Ao fechar pelo WhatsApp logado e confirmado, o pedido é registrado e o
  **total é calculado no servidor** pelo preço do banco — o front nem manda total.
- **Servidor manda (anti-injection)**: só consultas JPA parametrizadas (nenhuma
  query concatenada), DTOs com validação estrita (tamanhos, padrões, e-mail sem
  aspas/espaço), campo inesperado no JSON rejeita a requisição (total, idade,
  papel ou `emailConfirmado` inventados pelo front não entram), tamanho/cor do
  pedido precisam existir na ficha do produto, e o React escapa toda saída
  (nada de `dangerouslySetInnerHTML` com dado de usuário).
- Proteções (package de 18 brechas): rate limit em login/cadastro/reenvio,
  honeypot anti-robô, validação/sanitização de entrada, CORS fechado por
  `CORS_ALLOWED_ORIGINS`, headers de segurança (CSP, nosniff, frame deny),
  IDOR travado (pedido/favorito de outra conta retorna 404), log de ações do
  admin, erro sem stack trace e senha com hash BCrypt. Sem upload de arquivo
  (imagem é URL validada) e sem webhook — esses dois itens não se aplicam hoje.
- Produção: definir `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `JWT_SECRET` fortes,
  `CORS_ALLOWED_ORIGINS` com o domínio real do front, `FORCE_HTTPS=true` e
  `APP_ENV=prod`. O aviso de demonstração só aparece com o backend offline.

### Ativando e-mail (SMTP) em produção

Sem SMTP, em dev o link de confirmação aparece no log do servidor (pra testar);
em produção (`APP_ENV=prod`) ele **não** é logado nem devolvido pela API.
Pra enviar de verdade, defina no backend:

```bash
MAIL_HOST=smtp.seuprovedor.com
MAIL_PORT=587
MAIL_USER=usuario-do-smtp
MAIL_PASSWORD=senha-ou-chave-do-smtp
MAIL_FROM=loja@seudominio.com
APP_FRONTEND_URL=https://seudominio.com   # link do e-mail aponta pra cá
APP_ENV=prod
```

(`MAIL_SMTP_AUTH` e `MAIL_STARTTLS` são `true` por padrão; ajuste se o
provedor pedir outro modo, ex. porta 465 com SSL implícito.)

### Ativando o Cloudflare Turnstile em produção

1. No painel da Cloudflare → Turnstile → Add widget, cadastre o domínio do front.
2. Front (build): `VITE_TURNSTILE_SITE_KEY=<site key pública>`.
3. Backend: `TURNSTILE_SECRET_KEY=<secret key>` (nunca vai pro front nem pro git).

Com a secret definida, cadastro/login/pedido sem token válido são recusados
pelo servidor, mesmo chamando a API direto sem passar pelo site.

| Método | Rota | Acesso | Descrição |
| --- | --- | --- | --- |
| POST | `/api/auth/cadastro` | público | cadastro de cliente 18+ (JWT, e-mail a confirmar) |
| POST | `/api/auth/confirmar-email` | público | confirma pelo token do link |
| POST | `/api/auth/reenviar-confirmacao` | cliente | reenvia o link (3/hora) |
| GET | `/api/cliente/me` | cliente | dados da conta (idade e confirmação) |
| GET/POST/DELETE | `/api/cliente/favoritos` | cliente confirmado | favoritos no servidor |
| GET/POST | `/api/cliente/pedidos` | cliente confirmado | meus pedidos / registrar pedido |
| GET | `/api/admin/pedidos` | admin | demandas: pedidos de todos os clientes |
| PATCH | `/api/admin/pedidos/{id}/status` | admin | avança status (NOVO→CONFIRMADO→ENVIADO→ENTREGUE/CANCELADO) |
| GET | `/api/admin/faturamento?periodo=hoje\|7dias\|30dias\|mes\|personalizado&inicio=&fim=` | admin | faturamento dos pedidos reais |

### Faturamento do lojista (sem API financeira externa)

Calculado no servidor dos pedidos do banco, fuso `America/Sao_Paulo`:
**soma só pedidos não cancelados** (NOVO/CONFIRMADO/ENVIADO/ENTREGUE)
criados no período, pelo total registrado na compra. Resposta traz total,
nº de pedidos, ticket médio, pedidos por status (cancelado aparece aqui,
fora da soma), top 5 produtos por receita, série por dia pra gráfico e
`pedidosPendentes` (demanda aberta agora: NOVO/CONFIRMADO de qualquer data).
No painel, aba **Faturamento** com cards, gráfico de barras, top produtos
e tabela de demandas com troca de status; offline, os números são de
demonstração sinalizada.

## Front: atacado, Open Graph e campos opcionais

- **Atacado transparente:** a partir de 6 peças elegíveis (com preço de
  atacado) na sacola, o front aplica o `precoAtacadoCentavos` no total
  exibido e na mensagem do WhatsApp, mostrando quantas peças faltam antes
  de ativar. O mínimo pode vir de `loja.minimoAtacado` no catálogo.
  O servidor aplica a **mesma regra** ao registrar o pedido
  (`minimoAtacado` da `LojaConfig`, padrão 6): `PedidoItem` grava o preço
  de atacado nas peças elegíveis, então total exibido = total registrado
  = base do faturamento.
- **Open Graph absoluto:** no build do front, defina
  `VITE_SITE_URL=https://seu-dominio.com.br` (sem barra no fim, ver
  `frontend/.env.example`) pra `og:image`/`twitter:image` virarem URL
  absoluta e o preview no WhatsApp carregar. Sem a variável, o fallback é
  o caminho relativo `/og-devmode.jpg`.
- **Campos opcionais do produto** (front pronto, backend ainda não manda):
  `composicao`, `gramatura`, `acabamento`, `lavagem` (ficha técnica do
  tecido, com fallbacks da marca) e `imagens: string[]` (galeria no detalhe
  + segunda foto no hover do card; `imagemUrl` continua sendo a capa).
- **Data de nascimento** no cadastro é exigência da API (regra 18+); o
  campo só sai do front se a regra sair do backend (TODO marcado no código).
- Sacola persiste em `localStorage` (`devmode-carrinho`) e é reconciliada
  com preço/estoque do catálogo quando a API responde.
