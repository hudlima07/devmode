package com.veste.backend;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.veste.backend.repository.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Segurança do login de cliente + admin (package 18 brechas):
 * papel no servidor, IDOR travado, total do pedido calculado no servidor.
 * Admin do seed local: admin@loja.com (senha definida no DataSeeder/ambiente de teste).
 */
@SpringBootTest
@AutoConfigureMockMvc
class AuthClienteSecurityTest {
 @Autowired MockMvc mvc;
 @Autowired UsuarioRepository usuarios;
 private final ObjectMapper json = new ObjectMapper();

 private String emailUnico() { return "cliente-" + UUID.randomUUID() + "@teste.com"; }

 private JsonNode postJson(String rota, String corpo, String token, int statusEsperado) throws Exception {
  var req = post(rota).contentType(MediaType.APPLICATION_JSON).content(corpo);
  if (token != null) req.header("Authorization", "Bearer " + token);
  MvcResult r = mvc.perform(req).andExpect(status().is(statusEsperado)).andReturn();
  String texto = r.getResponse().getContentAsString();
  return texto.isBlank() ? json.createObjectNode() : json.readTree(texto);
 }

 private String cadastrarCliente(String email) throws Exception {
  JsonNode r = postJson("/api/auth/cadastro",
   "{\"nome\":\"Cliente Teste\",\"email\":\"" + email
    + "\",\"senha\":\"senha-forte-1\",\"dataNascimento\":\"1990-05-10\"}", null, 201);
  assertEquals("CLIENTE", r.get("papel").asText());
  assertFalse(r.get("emailConfirmado").asBoolean());
  // Simula o clique no link do e-mail (fluxo real é testado à parte).
  var usuario = usuarios.findByEmail(email).orElseThrow();
  usuario.setEmailConfirmado(true);
  usuarios.save(usuario);
  return r.get("token").asText();
 }

 private String loginAdmin() throws Exception {
  JsonNode r = postJson("/api/auth/login",
   "{\"email\":\"admin@loja.com\",\"senha\":\"123456\"}", null, 200);
  assertEquals("ADMIN", r.get("papel").asText());
  return r.get("token").asText();
 }

 private long primeiroProdutoId() throws Exception {
  MvcResult r = mvc.perform(get("/api/catalogo")).andExpect(status().isOk()).andReturn();
  return json.readTree(r.getResponse().getContentAsString())
   .get("produtos").get(0).get("id").asLong();
 }
 private long primeiroProdutoPreco() throws Exception {
  MvcResult r = mvc.perform(get("/api/catalogo")).andExpect(status().isOk()).andReturn();
  return json.readTree(r.getResponse().getContentAsString())
   .get("produtos").get(0).get("precoCentavos").asLong();
 }

 @Test
 void cadastroELoginDeClienteFuncionamESenhaErradaFalha() throws Exception {
  String email = emailUnico();
  cadastrarCliente(email);
  JsonNode login = postJson("/api/auth/login",
   "{\"email\":\"" + email + "\",\"senha\":\"senha-forte-1\"}", null, 200);
  assertFalse(login.get("token").asText().isBlank());
  postJson("/api/auth/login",
   "{\"email\":\"" + email + "\",\"senha\":\"senha-errada\"}", null, 401);
  // e-mail duplicado e senha curta são recusados
  postJson("/api/auth/cadastro",
   "{\"nome\":\"Outro\",\"email\":\"" + email
    + "\",\"senha\":\"senha-forte-1\",\"dataNascimento\":\"1990-05-10\"}", null, 409);
  postJson("/api/auth/cadastro",
   "{\"nome\":\"Curto\",\"email\":\"" + emailUnico()
    + "\",\"senha\":\"123\",\"dataNascimento\":\"1990-05-10\"}", null, 400);
 }

 @Test
 void clienteNaoAcessaAdminESemTokenNaoAcessaNadaPrivado() throws Exception {
  String cliente = cadastrarCliente(emailUnico());
  mvc.perform(get("/api/admin/produtos").header("Authorization", "Bearer " + cliente))
   .andExpect(status().isForbidden());
  mvc.perform(get("/api/admin/produtos")).andExpect(status().isUnauthorized());
  mvc.perform(get("/api/cliente/me")).andExpect(status().isUnauthorized());
  mvc.perform(get("/api/cliente/me").header("Authorization", "Bearer " + cliente))
   .andExpect(status().isOk()).andExpect(jsonPath("$.papel").value("CLIENTE"));
  mvc.perform(get("/api/admin/produtos").header("Authorization", "Bearer " + loginAdmin()))
   .andExpect(status().isOk());
 }

 @Test
 void totalDoPedidoEhCalculadoNoServidor() throws Exception {
  String cliente = cadastrarCliente(emailUnico());
  long produtoId = primeiroProdutoId();
  long preco = primeiroProdutoPreco();
  // front tenta mandar total de 1 centavo: campo inesperado, requisição rejeitada
  postJson("/api/cliente/pedidos",
   "{\"totalCentavos\":1,\"itens\":[{\"produtoId\":" + produtoId
    + ",\"tamanho\":\"M\",\"cor\":\"Preto\",\"quantidade\":2}]}", cliente, 400);
  JsonNode pedido = postJson("/api/cliente/pedidos",
   "{\"itens\":[{\"produtoId\":" + produtoId
    + ",\"tamanho\":\"M\",\"cor\":\"Preto\",\"quantidade\":2}]}", cliente, 201);
  assertEquals(preco * 2, pedido.get("totalCentavos").asLong());
  assertEquals(preco, pedido.get("itens").get(0).get("precoCentavosUnitario").asLong());
 }

 @Test
 void idorPedidoEFavoritoDeOutroClienteNaoVaza() throws Exception {
  String clienteA = cadastrarCliente(emailUnico());
  String clienteB = cadastrarCliente(emailUnico());
  long produtoId = primeiroProdutoId();
  JsonNode pedido = postJson("/api/cliente/pedidos",
   "{\"itens\":[{\"produtoId\":" + produtoId + ",\"tamanho\":\"M\",\"cor\":\"Preto\",\"quantidade\":1}]}",
   clienteA, 201);
  long pedidoId = pedido.get("id").asLong();
  // B não vê o pedido de A trocando o id na URL
  mvc.perform(get("/api/cliente/pedidos/" + pedidoId).header("Authorization", "Bearer " + clienteB))
   .andExpect(status().isNotFound());
  mvc.perform(get("/api/cliente/pedidos").header("Authorization", "Bearer " + clienteB))
   .andExpect(status().isOk()).andExpect(content().string("[]"));
  // favoritos: A favorita, B não vê e o DELETE de B não apaga o de A
  mvc.perform(post("/api/cliente/favoritos/" + produtoId).header("Authorization", "Bearer " + clienteA))
   .andExpect(status().isCreated());
  mvc.perform(get("/api/cliente/favoritos").header("Authorization", "Bearer " + clienteB))
   .andExpect(status().isOk()).andExpect(content().string("[]"));
  mvc.perform(delete("/api/cliente/favoritos/" + produtoId).header("Authorization", "Bearer " + clienteB))
   .andExpect(status().isNoContent());
  mvc.perform(get("/api/cliente/favoritos").header("Authorization", "Bearer " + clienteA))
   .andExpect(status().isOk()).andExpect(content().string("[" + produtoId + "]"));
 }

 @Test
 void limiteDeTentativasDeLogin() throws Exception {
  String email = emailUnico();
  cadastrarCliente(email);
  int ultimoStatus = 0;
  for (int i = 0; i < 12; i++) {
   ultimoStatus = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
     .content("{\"email\":\"" + email + "\",\"senha\":\"errada-" + i + "\"}"))
    .andReturn().getResponse().getStatus();
  }
  assertEquals(429, ultimoStatus);
 }

 @Test
 void cabecalhosDeSegurancaPresentes() throws Exception {
  mvc.perform(get("/api/catalogo"))
   .andExpect(status().isOk())
   .andExpect(header().string("X-Content-Type-Options", "nosniff"))
   .andExpect(header().string("X-Frame-Options", "DENY"))
   .andExpect(header().exists("Referrer-Policy"))
   .andExpect(header().exists("Content-Security-Policy"));
 }
}
