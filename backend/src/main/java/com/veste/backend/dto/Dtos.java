package com.veste.backend.dto;
import com.veste.backend.model.*;
import com.veste.backend.security.Idade;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
/**
 * DTOs com validação estrita em tudo que entra (brecha 5).
 * Campo inesperado no JSON é rejeitado (fail-on-unknown-properties):
 * o front não inventa total, idade, papel nem confirmação — servidor manda.
 */
public class Dtos {
 /** E-mail sem espaço/aspas/ponto-e-vírgula/HTML: injection nem entra no DTO. */
 private static final String EMAIL_SEGURO = "^[^\\s'\";<>]+@[^\\s'\";<>]+\\.[^\\s'\";<>]+$";
 /** Nome de pessoa/produto: sem marcação HTML nem caracteres de controle. */
 private static final String TEXTO_SEGURO = "^[^<>\\p{Cntrl}]*$"; // vazio ok; @NotBlank cuida do obrigatório
 /** site = honeypot anti-robô (brecha 11): humano nunca preenche. */
 public record LoginRequest(
  @Email(message = "E-mail inválido") @NotBlank(message = "Informe o e-mail") @Size(max = 120)
  @Pattern(regexp = EMAIL_SEGURO, message = "E-mail inválido") String email,
  @NotBlank @Size(max = 72) String senha,
  @Size(max = 200) String site,
  @Size(max = 2048) String turnstileToken) {}
 public record CadastroRequest(
  @NotBlank @Size(min = 2, max = 80)
  @Pattern(regexp = TEXTO_SEGURO, message = "Nome inválido") String nome,
  @Email(message = "E-mail inválido") @NotBlank(message = "Informe o e-mail") @Size(max = 120)
  @Pattern(regexp = EMAIL_SEGURO, message = "E-mail inválido") String email,
  @NotBlank @Size(min = 8, max = 72, message = "A senha precisa ter pelo menos 8 caracteres") String senha,
  @NotNull(message = "Informe sua data de nascimento") LocalDate dataNascimento,
  @Size(max = 200) String site,
  @Size(max = 2048) String turnstileToken) {}
 public record ConfirmarEmailRequest(
  @NotBlank @Size(min = 32, max = 128)
  @Pattern(regexp = "[A-Za-z0-9_-]+", message = "Link de confirmação inválido") String token) {}
 public record LoginResponse(String token, String email, String nome, String papel,
  boolean emailConfirmado, Integer idade) {
  public static LoginResponse de(String token, Usuario u) {
   return new LoginResponse(token, u.getEmail(), u.getNome(), u.getPapel().name(),
    u.isEmailConfirmado(), Idade.calcular(u.getDataNascimento()));
  }
 }
 public record ClienteDto(Long id, String nome, String email, String papel,
  boolean emailConfirmado, Integer idade) {
  public static ClienteDto de(Usuario u) {
   return new ClienteDto(u.getId(), u.getNome(), u.getEmail(), u.getPapel().name(),
    u.isEmailConfirmado(), Idade.calcular(u.getDataNascimento()));
  }
 }
 public record MensagemDto(String mensagem, boolean emailConfirmado) {}
 public record ItemPedidoRequest(
  @NotNull @Positive Long produtoId,
  @Size(max = 20) @Pattern(regexp = TEXTO_SEGURO, message = "Tamanho inválido") String tamanho,
  @Size(max = 40) @Pattern(regexp = TEXTO_SEGURO, message = "Cor inválida") String cor,
  @Min(1) @Max(99) int quantidade) {}
 /**
  * Sem campo de total/preço: quem calcula é o servidor, pelo banco (brecha 3).
  * Mandar totalCentavos aqui agora é campo inesperado e a requisição é rejeitada.
  */
 public record PedidoRequest(
  @NotEmpty @Size(max = 50) List<@jakarta.validation.Valid ItemPedidoRequest> itens,
  @Size(max = 2048) String turnstileToken) {}
 public record ItemPedidoDto(Long produtoId, String nome, String tamanho, String cor,
  int quantidade, long precoCentavosUnitario) {
  public static ItemPedidoDto de(PedidoItem i) {
   return new ItemPedidoDto(i.getProduto().getId(), i.getNomeProduto(), i.getTamanho(),
    i.getCor(), i.getQuantidade(), i.getPrecoCentavosUnitario());
  }
 }
 public record PedidoDto(Long id, long totalCentavos, String status, Instant criadoEm,
  List<ItemPedidoDto> itens) {
  public static PedidoDto de(Pedido p) {
   return new PedidoDto(p.getId(), p.getTotalCentavos(), p.getStatus(), p.getCriadoEm(),
    p.getItens().stream().map(ItemPedidoDto::de).toList());
  }
 }
 public record CategoriaDto(Long id,
  @NotBlank @Size(max = 60) @Pattern(regexp = TEXTO_SEGURO, message = "Nome inválido") String nome) {
  public static CategoriaDto de(Categoria c) { return new CategoriaDto(c.getId(), c.getNome()); }
 }
 public record LojaDto(
  @NotBlank @Size(max = 60) @Pattern(regexp = TEXTO_SEGURO, message = "Nome inválido") String nome,
  @NotBlank @Pattern(regexp = "\\d{10,15}", message = "WhatsApp só com números, DDI e DDD") String whatsapp,
  @Size(max = 60) @Pattern(regexp = "@?[A-Za-z0-9._]*", message = "Instagram inválido") String instagram,
  @Min(1) @Max(999) Integer minimoAtacado) {
  public static LojaDto de(LojaConfig l) {
   return new LojaDto(l.getNome(), l.getWhatsapp(), l.getInstagram(), l.getMinimoAtacado());
  }
 }
 public record ProdutoRequest(
  @NotBlank @Size(max = 120) @Pattern(regexp = TEXTO_SEGURO, message = "Nome inválido") String nome,
  @Size(max = 1000) @Pattern(regexp = TEXTO_SEGURO, message = "Descrição inválida") String descricao,
  @Positive @Max(100_000_000) long precoCentavos,
  @Positive @Max(100_000_000) Long precoAtacadoCentavos,
  @NotNull @Positive Long categoriaId,
  @Size(max = 200) @Pattern(regexp = TEXTO_SEGURO, message = "Tamanhos inválidos") String tamanhos,
  @Size(max = 200) @Pattern(regexp = TEXTO_SEGURO, message = "Cores inválidas") String cores,
  @Min(0) @Max(100_000) int estoque,
  boolean ativo,
  @Size(max = 1000) @Pattern(regexp = "^$|(/|https://)[^\\s'\"<>]*", message = "Imagem precisa ser caminho local ou https") String imagemUrl) {}
 public record ProdutoDto(Long id, String nome, String descricao, long precoCentavos,
  Long precoAtacadoCentavos, Long categoriaId, String categoria, String tamanhos,
  String cores, int estoque, boolean ativo, String imagemUrl) {
  public static ProdutoDto de(Produto p) {
   return new ProdutoDto(p.getId(), p.getNome(), p.getDescricao(), p.getPrecoCentavos(),
    p.getPrecoAtacadoCentavos(), p.getCategoria().getId(), p.getCategoria().getNome(),
    p.getTamanhos(), p.getCores(), p.getEstoque(), p.isAtivo(), p.getImagemUrl());
  }
 }
 public record CatalogoDto(LojaDto loja, List<CategoriaDto> categorias, List<ProdutoDto> produtos) {}
 /** Troca de status pelo lojista: só os valores do ciclo de vida do pedido. */
 public record StatusPedidoRequest(
  @NotBlank @Pattern(regexp = "NOVO|CONFIRMADO|ENVIADO|ENTREGUE|CANCELADO",
   message = "Status inválido") String status) {}
 /** Pedido na visão do lojista (demanda): inclui quem comprou. */
 public record PedidoAdminDto(Long id, String clienteNome, String clienteEmail,
  long totalCentavos, String status, Instant criadoEm, List<ItemPedidoDto> itens) {
  public static PedidoAdminDto de(Pedido p) {
   return new PedidoAdminDto(p.getId(), p.getUsuario().getNome(), p.getUsuario().getEmail(),
    p.getTotalCentavos(), p.statusPedido().name(), p.getCriadoEm(),
    p.getItens().stream().map(ItemPedidoDto::de).toList());
  }
 }
 public record TopProdutoDto(Long produtoId, String nome, long quantidade, long receitaCentavos) {}
 public record FaturamentoDiaDto(String data, long totalCentavos, long pedidos) {}
 /**
  * Faturamento do período calculado dos pedidos reais do banco.
  * Regra: soma só pedidos NÃO cancelados (NOVO/CONFIRMADO/ENVIADO/ENTREGUE);
  * pedidosPorStatus conta todos, inclusive cancelados; pedidosPendentes é
  * a demanda aberta agora (NOVO/CONFIRMADO de qualquer data).
  */
 public record FaturamentoDto(String periodo, String inicio, String fim,
  long totalFaturadoCentavos, long numeroPedidos, long ticketMedioCentavos,
  long pedidosPendentes, java.util.Map<String, Long> pedidosPorStatus,
  List<TopProdutoDto> topProdutos, List<FaturamentoDiaDto> porDia) {}
 public record ErroDto(String erro) {}
}
