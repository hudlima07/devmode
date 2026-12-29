package com.veste.backend;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.veste.backend.model.*;
import com.veste.backend.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import java.time.*;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Faturamento do lojista: soma dos pedidos reais (cancelado fora),
 * demandas/status só do ADMIN e atacado aplicado no servidor.
 */
@SpringBootTest
@AutoConfigureMockMvc
class FaturamentoAdminTest {
 @Autowired MockMvc mvc;
 @Autowired UsuarioRepository usuarios;
 @Autowired ProdutoRepository produtos;
 @Autowired PedidoRepository pedidos;
 @Autowired AdminLogRepository logs;
 private final ObjectMapper json = new ObjectMapper();

 private JsonNode postJson(String rota, String corpo, String token, int status) throws Exception {
  var req = post(rota).contentType(MediaType.APPLICATION_JSON).content(corpo);
  if (token != null) req.header("Authorization", "Bearer " + token);
  MvcResult r = mvc.perform(req).andExpect(status().is(status)).andReturn();
  String texto = r.getResponse().getContentAsString();
  return texto.isBlank() ? json.createObjectNode() : json.readTree(texto);
 }
 private JsonNode getJson(String rota, String token) throws Exception {
  MvcResult r = mvc.perform(get(rota).header("Authorization", "Bearer " + token))
   .andExpect(status().isOk()).andReturn();
  return json.readTree(r.getResponse().getContentAsString());
 }
 private String cadastrarCliente() throws Exception {
  String email = "fat-" + UUID.randomUUID() + "@teste.com";
  JsonNode r = postJson("/api/auth/cadastro",
   "{\"nome\":\"Cliente Fat\",\"email\":\"" + email
    + "\",\"senha\":\"senha-forte-1\",\"dataNascimento\":\"1990-05-10\"}", null, 201);
  var usuario = usuarios.findByEmail(email).orElseThrow();
  usuario.setEmailConfirmado(true);
  usuarios.save(usuario);
  return r.get("token").asText();
 }
 private String loginAdmin() throws Exception {
  return postJson("/api/auth/login",
   "{\"email\":\"admin@loja.com\",\"senha\":\"123456\"}", null, 200).get("token").asText();
 }
 private JsonNode produtoPorNome(String nome) throws Exception {
  MvcResult r = mvc.perform(get("/api/catalogo")).andExpect(status().isOk()).andReturn();
  for (JsonNode p : json.readTree(r.getResponse().getContentAsString()).get("produtos")) {
   if (nome.equals(p.get("nome").asText())) return p;
  }
  throw new AssertionError("produto não achado: " + nome);
 }
 private JsonNode criarPedido(String cliente, String itens) throws Exception {
  return postJson("/api/cliente/pedidos", "{\"itens\":[" + itens + "]}", cliente, 201);
 }
 private String item(long produtoId, String tamanho, String cor, int qtd) {
  return "{\"produtoId\":" + produtoId + ",\"tamanho\":\"" + tamanho
   + "\",\"cor\":\"" + cor + "\",\"quantidade\":" + qtd + "}";
 }

 @Test
 void clienteNaoVeFaturamentoNemPedidosDoAdmin() throws Exception {
  String cliente = cadastrarCliente();
  mvc.perform(get("/api/admin/faturamento").header("Authorization", "Bearer " + cliente))
   .andExpect(status().isForbidden());
  mvc.perform(get("/api/admin/pedidos").header("Authorization", "Bearer " + cliente))
   .andExpect(status().isForbidden());
  mvc.perform(patch("/api/admin/pedidos/1/status")
    .header("Authorization", "Bearer " + cliente)
    .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"CONFIRMADO\"}"))
   .andExpect(status().isForbidden());
  mvc.perform(get("/api/admin/faturamento")).andExpect(status().isUnauthorized());
  mvc.perform(get("/api/admin/faturamento").header("Authorization", "Bearer " + loginAdmin()))
   .andExpect(status().isOk());
 }

 @Test
 void atacadoNoServidorIgualAoExibidoNoFront() throws Exception {
  String cliente = cadastrarCliente();
  JsonNode camiseta = produtoPorNome("Camiseta Antiodor NullPointer"); // 8990 / atacado 6490
  long id = camiseta.get("id").asLong();
  // 5 peças: ainda varejo
  JsonNode varejo = criarPedido(cliente, item(id, "M", "Preto", 5));
  assertEquals(8990L * 5, varejo.get("totalCentavos").asLong());
  assertEquals("NOVO", varejo.get("status").asText());
  // 6 peças elegíveis: atacado no item e no total registrado
  JsonNode atacado = criarPedido(cliente, item(id, "M", "Preto", 6));
  assertEquals(6490L * 6, atacado.get("totalCentavos").asLong());
  assertEquals(6490L, atacado.get("itens").get(0).get("precoCentavosUnitario").asLong());
  // misto: elegível vai de atacado, peça sem atacado continua varejo
  JsonNode oxford = produtoPorNome("Camisa Oxford Tech"); // 16990, sem atacado
  JsonNode misto = criarPedido(cliente,
   item(id, "M", "Preto", 6) + "," + item(oxford.get("id").asLong(), "M", "Azul", 1));
  assertEquals(6490L * 6 + 16990L, misto.get("totalCentavos").asLong());
 }

 @Test
 void lojistaAvancaStatusSeguindoOCiclo() throws Exception {
  String cliente = cadastrarCliente();
  String admin = loginAdmin();
  long produtoId = produtoPorNome("Camiseta Antiodor NullPointer").get("id").asLong();
  long pedidoId = criarPedido(cliente, item(produtoId, "M", "Preto", 1)).get("id").asLong();
  // aparece nas demandas do lojista com o cliente
  boolean achou = false;
  for (JsonNode p : getJson("/api/admin/pedidos", admin)) {
   if (p.get("id").asLong() == pedidoId) {
    achou = true;
    assertEquals("NOVO", p.get("status").asText());
    assertFalse(p.get("clienteEmail").asText().isBlank());
   }
  }
  assertTrue(achou);
  // pular etapa não pode
  mvc.perform(patch("/api/admin/pedidos/" + pedidoId + "/status")
    .header("Authorization", "Bearer " + admin)
    .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"ENTREGUE\"}"))
   .andExpect(status().isBadRequest());
  for (String proximo : new String[] {"CONFIRMADO", "ENVIADO", "ENTREGUE"}) {
   MvcResult r = mvc.perform(patch("/api/admin/pedidos/" + pedidoId + "/status")
     .header("Authorization", "Bearer " + admin)
     .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"" + proximo + "\"}"))
    .andExpect(status().isOk()).andReturn();
   assertEquals(proximo,
    json.readTree(r.getResponse().getContentAsString()).get("status").asText());
  }
  // entregue é final; status inventado nem entra no DTO
  mvc.perform(patch("/api/admin/pedidos/" + pedidoId + "/status")
    .header("Authorization", "Bearer " + admin)
    .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"CANCELADO\"}"))
   .andExpect(status().isBadRequest());
  mvc.perform(patch("/api/admin/pedidos/" + pedidoId + "/status")
    .header("Authorization", "Bearer " + admin)
    .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"VOANDO\"}"))
   .andExpect(status().isBadRequest());
  assertTrue(logs.findAll().stream()
   .anyMatch(l -> "ALTERAR_STATUS_PEDIDO".equals(l.getAcao())));
 }

 @Test
 void faturamentoSomaSoNaoCanceladosNoPeriodo() throws Exception {
  String admin = loginAdmin();
  cadastrarCliente();
  Usuario cliente = usuarios.findAll().stream()
   .filter(u -> u.getPapel() == Papel.CLIENTE).findFirst().orElseThrow();
  var lista = produtos.findAll();
  Produto p1 = lista.get(0);
  Produto p2 = lista.get(1);
  ZoneId fuso = ZoneId.of("America/Sao_Paulo");
  // Janela isolada em 2020: nenhum outro teste cria pedido lá.
  semear(cliente, p1, 2, 5000, 10000, "CONFIRMADO",
   LocalDate.of(2020, 1, 10).atTime(12, 0).atZone(fuso).toInstant());
  semear(cliente, p1, 9, 11111, 99999, "CANCELADO",
   LocalDate.of(2020, 1, 10).atTime(13, 0).atZone(fuso).toInstant());
  semear(cliente, p2, 3, 10000, 30000, "ENTREGUE",
   LocalDate.of(2020, 1, 20).atTime(12, 0).atZone(fuso).toInstant());

  JsonNode fat = getJson(
   "/api/admin/faturamento?periodo=personalizado&inicio=2020-01-01&fim=2020-01-31", admin);
  assertEquals(40000, fat.get("totalFaturadoCentavos").asLong()); // cancelado fora
  assertEquals(2, fat.get("numeroPedidos").asLong());
  assertEquals(20000, fat.get("ticketMedioCentavos").asLong());
  assertEquals(1, fat.get("pedidosPorStatus").get("CONFIRMADO").asLong());
  assertEquals(1, fat.get("pedidosPorStatus").get("ENTREGUE").asLong());
  assertEquals(1, fat.get("pedidosPorStatus").get("CANCELADO").asLong());
  assertEquals(31, fat.get("porDia").size());
  assertEquals("2020-01-10", fat.get("porDia").get(9).get("data").asText());
  assertEquals(10000, fat.get("porDia").get(9).get("totalCentavos").asLong());
  assertEquals(1, fat.get("porDia").get(9).get("pedidos").asLong());
  assertEquals(30000, fat.get("topProdutos").get(0).get("receitaCentavos").asLong());
  assertEquals(3, fat.get("topProdutos").get(0).get("quantidade").asLong());

  // períodos prontos respondem; inválido e personalizado sem data são 400
  for (String periodo : new String[] {"hoje", "7dias", "30dias", "mes"}) {
   JsonNode f = getJson("/api/admin/faturamento?periodo=" + periodo, admin);
   assertEquals(periodo, f.get("periodo").asText());
   assertTrue(f.get("porDia").size() >= 1);
  }
  mvc.perform(get("/api/admin/faturamento?periodo=ano")
    .header("Authorization", "Bearer " + admin)).andExpect(status().isBadRequest());
  mvc.perform(get("/api/admin/faturamento?periodo=personalizado")
    .header("Authorization", "Bearer " + admin)).andExpect(status().isBadRequest());
 }

 private void semear(Usuario cliente, Produto produto, int qtd, long unitario, long total,
   String status, Instant quando) {
  Pedido pedido = new Pedido(cliente);
  pedido.adicionarItem(new PedidoItem(produto, "M", "Preto", qtd, unitario));
  pedido.setTotalCentavos(total);
  pedido.setStatus(status);
  pedido.setCriadoEm(quando);
  pedidos.save(pedido);
 }
}
