package com.veste.backend.service;
import com.veste.backend.model.ConfirmacaoEmail;
import com.veste.backend.model.Usuario;
import com.veste.backend.repository.ConfirmacaoEmailRepository;
import com.veste.backend.repository.UsuarioRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
/**
 * Confirmação de e-mail: token aleatório de 32 bytes, hash SHA-256 no banco,
 * expiração de 24h, uso único e reenvio invalida o link anterior.
 * Conta pode entrar sem confirmar, mas só favorita/compra depois de confirmar
 * (regra aplicada no ClienteController, no servidor).
 */
@Service
public class ConfirmacaoEmailService {
 static final Duration VALIDADE = Duration.ofHours(24);
 private final ConfirmacaoEmailRepository tokens;
 private final UsuarioRepository usuarios;
 private final EmailService email;
 private final String frontendUrl;
 private final SecureRandom aleatorio = new SecureRandom();
 public ConfirmacaoEmailService(ConfirmacaoEmailRepository tokens, UsuarioRepository usuarios,
   EmailService email, @Value("${app.frontend-url:http://localhost:5173}") String frontendUrl) {
  this.tokens = tokens; this.usuarios = usuarios; this.email = email;
  this.frontendUrl = frontendUrl == null ? "http://localhost:5173"
   : frontendUrl.trim().replaceAll("/+$", "");
 }
 /** Gera um token novo (invalida os anteriores) e envia o link. Devolve o token puro só pra teste interno. */
 @Transactional
 public String gerarEEnviar(Usuario usuario) {
  tokens.deleteByUsuario(usuario);
  byte[] bytes = new byte[32];
  aleatorio.nextBytes(bytes);
  String puro = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
  tokens.save(new ConfirmacaoEmail(usuario, hash(puro), Instant.now().plus(VALIDADE)));
  email.enviarConfirmacao(usuario.getEmail(), usuario.getNome(),
   frontendUrl + "/confirmar-email?token=" + puro);
  return puro;
 }
 @Transactional
 public Usuario confirmar(String tokenPuro) {
  if (tokenPuro == null || !tokenPuro.matches("[A-Za-z0-9_-]{32,128}")) {
   throw invalido();
  }
  ConfirmacaoEmail registro = tokens.findByTokenHash(hash(tokenPuro)).orElseThrow(this::invalido);
  if (registro.getUsadoEm() != null || registro.getExpiraEm().isBefore(Instant.now())) {
   throw invalido();
  }
  registro.setUsadoEm(Instant.now());
  tokens.save(registro);
  Usuario usuario = registro.getUsuario();
  usuario.setEmailConfirmado(true);
  return usuarios.save(usuario);
 }
 private ResponseStatusException invalido() {
  return new ResponseStatusException(HttpStatus.BAD_REQUEST,
   "Link de confirmação inválido ou expirado. Entra na conta e pede um novo.");
 }
 static String hash(String tokenPuro) {
  try {
   byte[] digest = MessageDigest.getInstance("SHA-256")
    .digest(tokenPuro.getBytes(StandardCharsets.UTF_8));
   return HexFormat.of().formatHex(digest);
  } catch (Exception e) {
   throw new IllegalStateException("SHA-256 indisponível", e);
  }
 }
}
