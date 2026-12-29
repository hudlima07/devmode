package com.veste.backend.controller;
import com.veste.backend.dto.Dtos.*;
import com.veste.backend.model.*;
import com.veste.backend.repository.*;
import com.veste.backend.security.*;
import com.veste.backend.service.ConfirmacaoEmailService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.Duration;
@RestController
@RequestMapping("/api/auth")
public class AuthController {
 private final UsuarioRepository repo;
 private final AdminLogRepository logs;
 private final PasswordEncoder encoder;
 private final JwtService jwt;
 private final RateLimitService limite;
 private final TurnstileService turnstile;
 private final ConfirmacaoEmailService confirmacao;
 private final String hashIsca; // iguala o tempo de resposta quando o e-mail não existe
 public AuthController(UsuarioRepository repo, AdminLogRepository logs, PasswordEncoder encoder,
   JwtService jwt, RateLimitService limite, TurnstileService turnstile,
   ConfirmacaoEmailService confirmacao) {
  this.repo = repo; this.logs = logs; this.encoder = encoder; this.jwt = jwt;
  this.limite = limite; this.turnstile = turnstile; this.confirmacao = confirmacao;
  this.hashIsca = encoder.encode("isca-de-tempo");
 }
 @PostMapping("/cadastro")
 public ResponseEntity<LoginResponse> cadastro(@Valid @RequestBody CadastroRequest req,
   HttpServletRequest http) {
  barrarRobo(req.site());
  String email = Texto.email(req.email());
  if (!limite.permitir("cadastro:" + http.getRemoteAddr() + ":" + email, 5, Duration.ofHours(1))) {
   throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
    "Muitas tentativas. Espera um pouco e tenta de novo.");
  }
  turnstile.exigir(req.turnstileToken(), http.getRemoteAddr(), "cadastro");
  Idade.exigirMaioridade(req.dataNascimento()); // servidor calcula, front só exibe
  if (repo.findByEmail(email).isPresent()) {
   throw new ResponseStatusException(HttpStatus.CONFLICT,
    "Esse e-mail já tem conta. Tenta entrar.");
  }
  Usuario cliente = new Usuario(email, encoder.encode(req.senha()),
   Texto.limpar(req.nome(), 80), Papel.CLIENTE);
  cliente.setDataNascimento(req.dataNascimento());
  cliente.setEmailConfirmado(false);
  cliente = repo.save(cliente);
  confirmacao.gerarEEnviar(cliente);
  return ResponseEntity.status(HttpStatus.CREATED).body(resposta(cliente));
 }
 @PostMapping("/login")
 public LoginResponse login(@Valid @RequestBody LoginRequest req, HttpServletRequest http) {
  barrarRobo(req.site());
  String email = Texto.email(req.email());
  if (!limite.permitir("login:" + http.getRemoteAddr() + ":" + email, 10, Duration.ofMinutes(15))) {
   throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
    "Muitas tentativas de login. Espera 15 minutos e tenta de novo.");
  }
  turnstile.exigir(req.turnstileToken(), http.getRemoteAddr(), "login");
  Usuario usuario = repo.findByEmail(email).orElse(null);
  boolean senhaOk = encoder.matches(req.senha(), usuario == null ? hashIsca : usuario.getSenha());
  if (usuario == null || !senhaOk) {
   throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "E-mail ou senha incorretos");
  }
  if (usuario.getPapel() == Papel.ADMIN) {
   logs.save(new AdminLog(usuario.getEmail(), "LOGIN_ADMIN", "Login do painel"));
  }
  // Pode entrar sem confirmar o e-mail; favoritar/comprar só depois de confirmar.
  return resposta(usuario);
 }
 /** Link do e-mail: token de uso único, hash no banco, expira em 24h. */
 @PostMapping("/confirmar-email")
 public MensagemDto confirmarEmail(@Valid @RequestBody ConfirmarEmailRequest req,
   HttpServletRequest http) {
  if (!limite.permitir("confirmar:" + http.getRemoteAddr(), 20, Duration.ofHours(1))) {
   throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
    "Muitas tentativas. Espera um pouco e tenta de novo.");
  }
  confirmacao.confirmar(req.token());
  return new MensagemDto("E-mail confirmado. Conta liberada pra favoritar e comprar.", true);
 }
 /** Reenvio autenticado, com rate limit; invalida o link anterior. */
 @PostMapping("/reenviar-confirmacao")
 public MensagemDto reenviarConfirmacao(Authentication auth, HttpServletRequest http) {
  Usuario usuario = repo.findByEmail(auth.getName())
   .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Faça login para continuar"));
  if (usuario.isEmailConfirmado()) {
   return new MensagemDto("Seu e-mail já está confirmado.", true);
  }
  if (!limite.permitir("reenviar:" + http.getRemoteAddr() + ":" + usuario.getEmail(),
    3, Duration.ofHours(1))) {
   throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
    "Muitos reenvios. Espera 1 hora e tenta de novo.");
  }
  confirmacao.gerarEEnviar(usuario);
  return new MensagemDto("Enviamos um novo link de confirmação pro seu e-mail.", false);
 }
 private LoginResponse resposta(Usuario u) {
  return LoginResponse.de(jwt.gerarToken(u.getEmail()), u);
 }
 private void barrarRobo(String honeypot) {
  if (honeypot != null && !honeypot.isBlank()) {
   throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Não foi possível concluir");
  }
 }
}
