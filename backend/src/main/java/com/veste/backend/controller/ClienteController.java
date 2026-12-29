package com.veste.backend.controller;
import com.veste.backend.dto.Dtos.*;
import com.veste.backend.model.*;
import com.veste.backend.repository.*;
import com.veste.backend.security.Idade;
import com.veste.backend.security.Texto;
import com.veste.backend.security.TurnstileService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.Arrays;
import java.util.List;
/**
 * Área do cliente. Toda consulta filtra pelo dono (brechas 1 e 9):
 * favorito/pedido de outra conta simplesmente não existe pra quem pede.
 * Servidor manda: preço/total/estoque/idade/confirmação de e-mail são
 * sempre recalculados ou verificados aqui, nunca aceitos do navegador.
 */
@RestController
@RequestMapping("/api/cliente")
public class ClienteController {
 private final UsuarioRepository usuarios;
 private final ProdutoRepository produtos;
 private final FavoritoRepository favoritos;
 private final PedidoRepository pedidos;
 private final LojaConfigRepository loja;
 private final TurnstileService turnstile;
 public ClienteController(UsuarioRepository usuarios, ProdutoRepository produtos,
   FavoritoRepository favoritos, PedidoRepository pedidos, LojaConfigRepository loja,
   TurnstileService turnstile) {
  this.usuarios = usuarios; this.produtos = produtos;
  this.favoritos = favoritos; this.pedidos = pedidos; this.loja = loja;
  this.turnstile = turnstile;
 }
 @GetMapping("/me")
 public ClienteDto me(Authentication auth) { return ClienteDto.de(atual(auth)); }

 @GetMapping("/favoritos")
 public List<Long> listarFavoritos(Authentication auth) {
  return favoritos.findByUsuarioOrderByIdDesc(atual(auth)).stream()
   .map(f -> f.getProduto().getId()).toList();
 }
 @PostMapping("/favoritos/{produtoId}")
 public ResponseEntity<Void> favoritar(@PathVariable Long produtoId, Authentication auth) {
  Usuario cliente = atual(auth);
  exigirEmailConfirmado(cliente);
  Produto produto = produtos.findById(produtoId).filter(Produto::isAtivo)
   .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Produto não encontrado"));
  if (!favoritos.existsByUsuarioAndProdutoId(cliente, produtoId)) {
   favoritos.save(new Favorito(cliente, produto));
  }
  return ResponseEntity.status(HttpStatus.CREATED).build();
 }
 @DeleteMapping("/favoritos/{produtoId}")
 public ResponseEntity<Void> desfavoritar(@PathVariable Long produtoId, Authentication auth) {
  favoritos.deleteByUsuarioAndProdutoId(atual(auth), produtoId); // só apaga o do próprio dono
  return ResponseEntity.noContent().build();
 }

 @PostMapping("/pedidos")
 @Transactional
 public ResponseEntity<PedidoDto> criarPedido(@Valid @RequestBody PedidoRequest req,
   Authentication auth, HttpServletRequest http) {
  Usuario cliente = atual(auth);
  exigirEmailConfirmado(cliente);
  Idade.exigirMaioridade(cliente.getDataNascimento()); // revalida na compra, pelo banco
  turnstile.exigir(req.turnstileToken(), http.getRemoteAddr(), "pedido");
  // 1ª passada: resolve produto/tamanho/cor pelo banco e soma estoque por peça.
  record Linha(Produto produto, String tamanho, String cor, int quantidade) {}
  java.util.List<Linha> linhas = new java.util.ArrayList<>();
  java.util.Map<Long, Integer> quantidadePorProduto = new java.util.HashMap<>();
  for (ItemPedidoRequest item : req.itens()) {
   Produto produto = produtos.findById(item.produtoId()).filter(Produto::isAtivo)
    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
     "Uma das peças não está mais disponível"));
   // Tamanho/cor só valem se existirem na ficha do produto no banco.
   String tamanho = opcaoValida(item.tamanho(), produto.getTamanhos(), "Tamanho");
   String cor = opcaoValida(item.cor(), produto.getCores(), "Cor");
   linhas.add(new Linha(produto, tamanho, cor, item.quantidade()));
   quantidadePorProduto.merge(produto.getId(), item.quantidade(), Integer::sum);
  }
  for (Linha linha : linhas) {
   if (quantidadePorProduto.get(linha.produto().getId()) > linha.produto().getEstoque()) {
    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
     "Estoque insuficiente para " + linha.produto().getNome());
   }
  }
  // Atacado no servidor, mesma regra que o front exibe: a partir do mínimo
  // de peças elegíveis (com preço de atacado), essas peças vão pelo atacado.
  int minimoAtacado = loja.findById(1L).map(LojaConfig::getMinimoAtacado).orElse(6);
  long pecasElegiveis = linhas.stream()
   .filter(l -> l.produto().getPrecoAtacadoCentavos() != null)
   .mapToLong(Linha::quantidade).sum();
  boolean atacadoAtivo = pecasElegiveis >= minimoAtacado;
  // 2ª passada: preço vem do banco, nunca do navegador (brecha 3).
  Pedido pedido = new Pedido(cliente);
  long total = 0;
  for (Linha linha : linhas) {
   Produto produto = linha.produto();
   long precoUnitario = atacadoAtivo && produto.getPrecoAtacadoCentavos() != null
    ? produto.getPrecoAtacadoCentavos() : produto.getPrecoCentavos();
   total = Math.addExact(total,
    Math.multiplyExact(precoUnitario, (long) linha.quantidade()));
   pedido.adicionarItem(new PedidoItem(produto, linha.tamanho(), linha.cor(),
    linha.quantidade(), precoUnitario));
  }
  pedido.setTotalCentavos(total);
  return ResponseEntity.status(HttpStatus.CREATED).body(PedidoDto.de(pedidos.save(pedido)));
 }
 @GetMapping("/pedidos")
 @Transactional(readOnly = true)
 public List<PedidoDto> meusPedidos(Authentication auth) {
  return pedidos.findByUsuarioOrderByIdDesc(atual(auth)).stream().map(PedidoDto::de).toList();
 }
 @GetMapping("/pedidos/{id}")
 @Transactional(readOnly = true)
 public PedidoDto meuPedido(@PathVariable Long id, Authentication auth) {
  return pedidos.findByIdAndUsuario(id, atual(auth)).map(PedidoDto::de)
   .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Pedido não encontrado"));
 }
 private void exigirEmailConfirmado(Usuario cliente) {
  if (!cliente.isEmailConfirmado()) {
   throw new ResponseStatusException(HttpStatus.FORBIDDEN,
    "Confirme seu e-mail pra favoritar e comprar. O link foi enviado no cadastro.");
  }
 }
 private String opcaoValida(String valor, String opcoesDoProduto, String rotulo) {
  String limpo = Texto.limpar(valor, 40);
  List<String> opcoes = opcoesDoProduto == null ? List.of()
   : Arrays.stream(opcoesDoProduto.split(",")).map(String::trim).filter(o -> !o.isBlank()).toList();
  if (opcoes.isEmpty()) return limpo == null ? "" : limpo;
  return opcoes.stream().filter(o -> o.equalsIgnoreCase(limpo == null ? "" : limpo)).findFirst()
   .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
    rotulo + " inválido para esta peça"));
 }
 private Usuario atual(Authentication auth) {
  return usuarios.findByEmail(auth.getName())
   .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Faça login para continuar"));
 }
}
