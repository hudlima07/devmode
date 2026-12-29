package com.veste.backend;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.veste.backend.model.Usuario;
import com.veste.backend.repository.ConfirmacaoEmailRepository;
import com.veste.backend.repository.UsuarioRepository;
import com.veste.backend.service.ConfirmacaoEmailService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Idade 18+ no servidor, confirmação de e-mail (hash, expiração, uso único)
 * e tentativas de injection: o front não manda em nada.
 */
@SpringBootTest
@AutoConfigureMockMvc
class CadastroEmailSegurancaTest {
 @Autowired MockMvc mvc;
 @Autowired UsuarioRepository usuarios;
 @Autowired ConfirmacaoEmailRepository tokens;
 @Autowired ConfirmacaoEmailService confirmacao;
 private final ObjectMapper json = new ObjectMapper();

 private String emailUnico() { return "cliente-" + UUID.randomUUID() + "@teste.com"; }

 private JsonNode postJson(String rota, String corpo, String token, int status) throws Exception {
  var req = post(rota).contentType(MediaType.APPLICATION_JSON).content(corpo);
  if (token != null) req.header("Authorization", "Bearer " + token);
  MvcResult r = mvc.perform(req).andExpect(status().is(status)).andReturn();
  String texto = r.getResponse().getContentAsString();
  return texto.isBlank() ? json.createObjectNode() : json.readTree(texto);
 }

 private String cadastro(String email, String nascimento, int status) throws Exception {
  JsonNode r = postJson("/api/auth/cadastro",
   "{\"nome\":\"Cliente Teste\",\"email\":\"" + email
    + "\",\"senha\":\"senha-forte-1\",\"dataNascimento\":\"" + nascimento + "\"}", null, status);
  return status == 201 ? r.get("token").asText() : null;
 }

 private long primeiroProdutoId() throws Exception {
  MvcResult r = mvc.perform(get("/api/catalogo")).andExpect(status().isOk()).andReturn();
  return json.readTree(r.getResponse().getContentAsString())
   .get("produtos").get(0).get("id").asLong();
 }

 @Test
 void idadeEhCalculadaEExigidaNoServidor() throws Exception {
  String menor = LocalDate.now().minusYears(17).toString();
  String futuro = LocalDate.now().plusDays(1).toString();
  String absurda = LocalDate.now().minusYears(150).toString();
  cadastro(emailUnico(), menor, 400);          // 17 anos: recusado
  cadastro(emailUnico(), futuro, 400);         // futuro: recusado
  cadastro(emailUnico(), absurda, 400);        // 150 anos: recusado
  cadastro(emailUnico(), "10/05/1990", 400);   // formato errado: recusado
  // sem data de nascimento: recusado
  postJson("/api/auth/cadastro",
   "{\"nome\":\"Sem Data\",\"email\":\"" + emailUnico() + "\",\"senha\":\"senha-forte-1\"}",
   null, 400);
  // idade/maioridade inventadas pelo front são campo inesperado: rejeitado
  postJson("/api/auth/cadastro",
   "{\"nome\":\"Esperto\",\"email\":\"" + emailUnico()
    + "\",\"senha\":\"senha-forte-1\",\"dataNascimento\":\"" + menor
    + "\",\"idade\":30,\"maiorDeIdade\":true}",
   null, 400);
  // exatamente 18 hoje: aceito, idade devolvida é a calculada no servidor
  String email = emailUnico();
  JsonNode r = postJson("/api/auth/cadastro",
   "{\"nome\":\"Dezoito\",\"email\":\"" + email
    + "\",\"senha\":\"senha-forte-1\",\"dataNascimento\":\""
    + LocalDate.now().minusYears(18) + "\"}", null, 201);
  assertEquals(18, r.get("idade").asInt());
 }

 @Test
 void semConfirmarEmailNaoFavoritaNemCompra() throws Exception {
  String email = emailUnico();
  String token = cadastro(email, "1990-05-10", 201);
  long produtoId = primeiroProdutoId();
  // entra, vê a conta, mas favoritar e pedir são bloqueados no servidor
  mvc.perform(get("/api/cliente/me").header("Authorization", "Bearer " + token))
   .andExpect(status().isOk()).andExpect(jsonPath("$.emailConfirmado").value(false));
  mvc.perform(post("/api/cliente/favoritos/" + produtoId)
    .header("Authorization", "Bearer " + token))
   .andExpect(status().isForbidden());
  postJson("/api/cliente/pedidos",
   "{\"itens\":[{\"produtoId\":" + produtoId
    + ",\"tamanho\":\"M\",\"cor\":\"Preto\",\"quantidade\":1}]}", token, 403);
  // emailConfirmado inventado pelo front não libera nada
  postJson("/api/cliente/pedidos",
   "{\"emailConfirmado\":true,\"itens\":[{\"produtoId\":" + produtoId
    + ",\"tamanho\":\"M\",\"cor\":\"Preto\",\"quantidade\":1}]}", token, 400);
 }

 @Test
 void confirmacaoUsoUnicoHashNoBancoEExpiracao() throws Exception {
  String email = emailUnico();
  String token = cadastro(email, "1990-05-10", 201);
  Usuario usuario = usuarios.findByEmail(email).orElseThrow();
  // no banco só existe hash de 64 hex, nunca o token puro
  var registro = tokens.findAll().stream()
   .filter(t -> t.getUsuario().getId().equals(usuario.getId())).findFirst().orElseThrow();
  assertTrue(registro.getTokenHash().matches("[0-9a-f]{64}"));
  // token novo (como o do e-mail) confirma uma vez só
  String puro = confirmacao.gerarEEnviar(usuario);
  assertNotEquals(puro, tokens.findAll().stream()
   .filter(t -> t.getUsuario().getId().equals(usuario.getId()))
   .findFirst().orElseThrow().getTokenHash());
  postJson("/api/auth/confirmar-email", "{\"token\":\"" + puro + "\"}", null, 200);
  assertTrue(usuarios.findByEmail(email).orElseThrow().isEmailConfirmado());
  postJson("/api/auth/confirmar-email", "{\"token\":\"" + puro + "\"}", null, 400); // reuso
  // depois de confirmar, favoritar libera
  mvc.perform(post("/api/cliente/favoritos/" + primeiroProdutoId())
    .header("Authorization", "Bearer " + token))
   .andExpect(status().isCreated());
  // token expirado não confirma
  String email2 = emailUnico();
  cadastro(email2, "1990-05-10", 201);
  Usuario usuario2 = usuarios.findByEmail(email2).orElseThrow();
  String puro2 = confirmacao.gerarEEnviar(usuario2);
  var registro2 = tokens.findAll().stream()
   .filter(t -> t.getUsuario().getId().equals(usuario2.getId())).findFirst().orElseThrow();
  registro2.setExpiraEm(Instant.now().minusSeconds(60));
  tokens.save(registro2);
  postJson("/api/auth/confirmar-email", "{\"token\":\"" + puro2 + "\"}", null, 400);
  assertFalse(usuarios.findByEmail(email2).orElseThrow().isEmailConfirmado());
  // token com cara de injection é recusado na validação
  postJson("/api/auth/confirmar-email", "{\"token\":\"' OR 1=1 --\"}", null, 400);
 }

 @Test
 void reenvioTemRateLimitEInvalidaLinkAnterior() throws Exception {
  String email = emailUnico();
  String token = cadastro(email, "1990-05-10", 201);
  Usuario usuario = usuarios.findByEmail(email).orElseThrow();
  String linkAntigo = confirmacao.gerarEEnviar(usuario);
  postJson("/api/auth/reenviar-confirmacao", "{}", token, 200);
  // link anterior morreu com o reenvio
  postJson("/api/auth/confirmar-email", "{\"token\":\"" + linkAntigo + "\"}", null, 400);
  postJson("/api/auth/reenviar-confirmacao", "{}", token, 200);
  postJson("/api/auth/reenviar-confirmacao", "{}", token, 200);
  postJson("/api/auth/reenviar-confirmacao", "{}", token, 429); // 3/hora
  // sem login não reenvia
  mvc.perform(post("/api/auth/reenviar-confirmacao")).andExpect(status().isUnauthorized());
 }

 @Test
 void tentativasDeInjectionSaoNeutralizadas() throws Exception {
  // SQL injection no e-mail: nem passa na validação
  postJson("/api/auth/login",
   "{\"email\":\"' OR 1=1 --\",\"senha\":\"qualquer\"}", null, 400);
  postJson("/api/auth/cadastro",
   "{\"nome\":\"Teste\",\"email\":\"a@b.com' OR '1'='1\",\"senha\":\"senha-forte-1\","
    + "\"dataNascimento\":\"1990-05-10\"}", null, 400);
  // script no nome: recusado, nada é guardado
  String emailScript = emailUnico();
  postJson("/api/auth/cadastro",
   "{\"nome\":\"<script>alert(1)</script>\",\"email\":\"" + emailScript
    + "\",\"senha\":\"senha-forte-1\",\"dataNascimento\":\"1990-05-10\"}", null, 400);
  assertTrue(usuarios.findByEmail(emailScript).isEmpty());
  // nome com aspas de SQL é texto comum: cadastra, mas não vira consulta
  String email = emailUnico();
  JsonNode r = postJson("/api/auth/cadastro",
   "{\"nome\":\"Robert'); DROP TABLE usuario;--\",\"email\":\"" + email
    + "\",\"senha\":\"senha-forte-1\",\"dataNascimento\":\"1990-05-10\"}", null, 201);
  String token = r.get("token").asText();
  // tabela continua de pé e o login injection não entra
  mvc.perform(get("/api/catalogo")).andExpect(status().isOk());
  postJson("/api/auth/login",
   "{\"email\":\"" + email + "\",\"senha\":\"' OR '1'='1\"}", null, 401);
  // tamanho/cor fora da ficha do produto (ex.: script) não entra no pedido
  var usuario = usuarios.findByEmail(email).orElseThrow();
  usuario.setEmailConfirmado(true);
  usuarios.save(usuario);
  long produtoId = primeiroProdutoId();
  postJson("/api/cliente/pedidos",
   "{\"itens\":[{\"produtoId\":" + produtoId
    + ",\"tamanho\":\"<script>\",\"cor\":\"Preto\",\"quantidade\":1}]}", token, 400);
  postJson("/api/cliente/pedidos",
   "{\"itens\":[{\"produtoId\":" + produtoId
    + ",\"tamanho\":\"M' OR 1=1 --\",\"cor\":\"Preto\",\"quantidade\":1}]}", token, 400);
  // papel inventado no cadastro é campo inesperado: rejeitado, ninguém vira ADMIN
  String emailAdmin = emailUnico();
  postJson("/api/auth/cadastro",
   "{\"nome\":\"Invasor\",\"email\":\"" + emailAdmin
    + "\",\"senha\":\"senha-forte-1\",\"dataNascimento\":\"1990-05-10\",\"papel\":\"ADMIN\"}",
   null, 400);
  assertTrue(usuarios.findByEmail(emailAdmin).isEmpty());
 }
}
