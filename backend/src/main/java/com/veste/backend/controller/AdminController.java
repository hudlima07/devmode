package com.veste.backend.controller;
import com.veste.backend.dto.Dtos.*;
import com.veste.backend.model.*;
import com.veste.backend.repository.*;
import com.veste.backend.security.Texto;
import com.veste.backend.service.FaturamentoService;
import org.springframework.web.server.ResponseStatusException;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import java.util.List;
@RestController
@RequestMapping("/api/admin")
public class AdminController {
 private final ProdutoRepository produtos;
 private final CategoriaRepository categorias;
 private final LojaConfigRepository loja;
 private final AdminLogRepository logs;
 private final PedidoRepository pedidos;
 private final FaturamentoService faturamento;
 public AdminController(ProdutoRepository produtos, CategoriaRepository categorias,
   LojaConfigRepository loja, AdminLogRepository logs, PedidoRepository pedidos,
   FaturamentoService faturamento) {
  this.produtos = produtos; this.categorias = categorias; this.loja = loja; this.logs = logs;
  this.pedidos = pedidos; this.faturamento = faturamento;
 }
 private void registrar(Authentication auth, String acao, String detalhe) {
  logs.save(new AdminLog(auth.getName(), acao, Texto.limpar(detalhe, 300)));
 }
 @GetMapping("/produtos")
 @Transactional(readOnly = true)
 public List<ProdutoDto> listarProdutos() {
  return produtos.findAll().stream().map(ProdutoDto::de).toList();
 }
 @PostMapping("/produtos")
 public ResponseEntity<ProdutoDto> criarProduto(@Valid @RequestBody ProdutoRequest req, Authentication auth) {
  return categorias.findById(req.categoriaId())
   .map(cat -> { Produto salvo = salvar(new Produto(), req, cat);
     registrar(auth, "CRIAR_PRODUTO", salvo.getId() + " " + salvo.getNome());
     return ResponseEntity.status(HttpStatus.CREATED).body(ProdutoDto.de(salvo)); })
   .orElse(ResponseEntity.badRequest().build());
 }
 @PutMapping("/produtos/{id}")
 public ResponseEntity<ProdutoDto> editarProduto(@PathVariable Long id, @Valid @RequestBody ProdutoRequest req, Authentication auth) {
  var produto = produtos.findById(id);
  var categoria = categorias.findById(req.categoriaId());
  if (produto.isEmpty() || categoria.isEmpty()) return ResponseEntity.notFound().build();
  Produto salvo = salvar(produto.get(), req, categoria.get());
  registrar(auth, "EDITAR_PRODUTO", salvo.getId() + " " + salvo.getNome());
  return ResponseEntity.ok(ProdutoDto.de(salvo));
 }
 @DeleteMapping("/produtos/{id}")
 public ResponseEntity<Void> excluirProduto(@PathVariable Long id, Authentication auth) {
  if (!produtos.existsById(id)) return ResponseEntity.notFound().build();
  produtos.deleteById(id);
  registrar(auth, "EXCLUIR_PRODUTO", String.valueOf(id));
  return ResponseEntity.noContent().build();
 }
 private Produto salvar(Produto p, ProdutoRequest req, Categoria cat) {
  p.setNome(Texto.limpar(req.nome(), 120)); p.setDescricao(Texto.limpar(req.descricao(), 1000));
  p.setPrecoCentavos(req.precoCentavos()); p.setPrecoAtacadoCentavos(req.precoAtacadoCentavos());
  p.setCategoria(cat); p.setTamanhos(Texto.limpar(req.tamanhos(), 200)); p.setCores(Texto.limpar(req.cores(), 200));
  p.setEstoque(req.estoque()); p.setAtivo(req.ativo()); p.setImagemUrl(req.imagemUrl());
  return produtos.save(p);
 }
 /** Demandas do lojista: pedidos de todos os clientes, recentes primeiro. */
 @GetMapping("/pedidos")
 @Transactional(readOnly = true)
 public List<PedidoAdminDto> listarPedidos() {
  return pedidos.findAllByOrderByIdDesc().stream().map(PedidoAdminDto::de).toList();
 }
 /** Avança o status seguindo o ciclo NOVO->CONFIRMADO->ENVIADO->ENTREGUE/CANCELADO. */
 @PatchMapping("/pedidos/{id}/status")
 @Transactional
 public PedidoAdminDto alterarStatusPedido(@PathVariable Long id,
   @Valid @RequestBody StatusPedidoRequest req, Authentication auth) {
  Pedido pedido = pedidos.findById(id)
   .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Pedido não encontrado"));
  StatusPedido atual = pedido.statusPedido();
  StatusPedido proximo = StatusPedido.valueOf(req.status());
  if (atual == proximo) return PedidoAdminDto.de(pedido);
  if (!atual.podeAvancarPara(proximo)) {
   throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
    "Pedido " + atual + " não pode virar " + proximo);
  }
  pedido.setStatus(proximo.name());
  Pedido salvo = pedidos.save(pedido);
  registrar(auth, "ALTERAR_STATUS_PEDIDO", salvo.getId() + " " + atual + "->" + proximo);
  return PedidoAdminDto.de(salvo);
 }
 /**
  * Faturamento dos pedidos reais: ?periodo=hoje|7dias|30dias|mes|personalizado
  * (personalizado pede &inicio=AAAA-MM-DD&fim=AAAA-MM-DD). Cancelado fora da soma.
  */
 @GetMapping("/faturamento")
 public FaturamentoDto verFaturamento(
   @RequestParam(required = false) String periodo,
   @RequestParam(required = false) String inicio,
   @RequestParam(required = false) String fim) {
  return faturamento.calcular(periodo, inicio, fim);
 }
 @GetMapping("/categorias")
 public List<CategoriaDto> listarCategorias() {
  return categorias.findAll().stream().map(CategoriaDto::de).toList();
 }
 @PostMapping("/categorias")
 public ResponseEntity<CategoriaDto> criarCategoria(@Valid @RequestBody CategoriaDto req, Authentication auth) {
  Categoria salva = categorias.save(new Categoria(Texto.limpar(req.nome(), 60)));
  registrar(auth, "CRIAR_CATEGORIA", salva.getId() + " " + salva.getNome());
  return ResponseEntity.status(HttpStatus.CREATED).body(CategoriaDto.de(salva));
 }
 @PutMapping("/categorias/{id}")
 public ResponseEntity<CategoriaDto> editarCategoria(@PathVariable Long id, @Valid @RequestBody CategoriaDto req, Authentication auth) {
  return categorias.findById(id).map(c -> {
   c.setNome(Texto.limpar(req.nome(), 60));
   registrar(auth, "EDITAR_CATEGORIA", c.getId() + " " + c.getNome());
   return ResponseEntity.ok(CategoriaDto.de(categorias.save(c)));
  }).orElse(ResponseEntity.notFound().build());
 }
 @DeleteMapping("/categorias/{id}")
 public ResponseEntity<Void> excluirCategoria(@PathVariable Long id, Authentication auth) {
  if (!categorias.existsById(id)) return ResponseEntity.notFound().build();
  categorias.deleteById(id);
  registrar(auth, "EXCLUIR_CATEGORIA", String.valueOf(id));
  return ResponseEntity.noContent().build();
 }
 @GetMapping("/loja")
 public LojaDto verLoja() {
  return loja.findById(1L).map(LojaDto::de)
   .orElse(new LojaDto("DEVMODE", "5561999999999", "@devmode.loja", 6));
 }
 @PutMapping("/loja")
 public LojaDto salvarLoja(@Valid @RequestBody LojaDto req, Authentication auth) {
  LojaConfig config = loja.findById(1L).orElseGet(LojaConfig::new);
  config.setNome(Texto.limpar(req.nome(), 60)); config.setWhatsapp(req.whatsapp());
  config.setInstagram(Texto.limpar(req.instagram(), 60));
  if (req.minimoAtacado() != null) config.setMinimoAtacado(req.minimoAtacado());
  LojaDto salva = LojaDto.de(loja.save(config));
  registrar(auth, "EDITAR_LOJA", salva.nome());
  return salva;
 }
}
