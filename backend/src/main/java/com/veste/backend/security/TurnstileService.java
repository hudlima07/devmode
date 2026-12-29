package com.veste.backend.security;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import java.time.Duration;
/**
 * Cloudflare Turnstile (anti-robô): o front só entrega o token do widget;
 * quem decide é o servidor, validando na API siteverify da Cloudflare.
 * Com TURNSTILE_SECRET_KEY definida, token ausente/inválido = recusado, sempre.
 * Sem a chave (dev/demo), mantém honeypot + rate limit e não bloqueia.
 */
@Service
public class TurnstileService {
 private static final Logger log = LoggerFactory.getLogger(TurnstileService.class);
 private static final String SITEVERIFY =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";
 private final String secretKey;
 private final RestClient http;
 @Autowired
 public TurnstileService(@Value("${app.turnstile.secret-key:}") String secretKey) {
  this.secretKey = secretKey == null ? "" : secretKey.trim();
  SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
  factory.setConnectTimeout(Duration.ofSeconds(5));
  factory.setReadTimeout(Duration.ofSeconds(5));
  this.http = RestClient.builder().requestFactory(factory).build();
 }
 public boolean ativo() { return !secretKey.isBlank(); }
 /** Lança 400 se a verificação falhar. Sem chave configurada, não faz nada (dev/demo). */
 public void exigir(String token, String ip, String acaoEsperada) {
  if (!ativo()) return;
  if (token == null || token.isBlank() || token.length() > 2048) {
   throw recusado();
  }
  RespostaSiteverify resposta;
  try {
   resposta = consultarCloudflare(token, ip);
  } catch (Exception e) {
   log.warn("Turnstile siteverify indisponível: {}", e.getClass().getSimpleName());
   throw recusado();
  }
  if (resposta == null || !resposta.success()) throw recusado();
  if (acaoEsperada != null && resposta.action() != null && !resposta.action().isBlank()
   && !acaoEsperada.equals(resposta.action())) {
   throw recusado();
  }
 }
 /** Separado pra teste unitário sem rede. */
 protected RespostaSiteverify consultarCloudflare(String token, String ip) {
  MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
  form.add("secret", secretKey);
  form.add("response", token);
  if (ip != null && !ip.isBlank()) form.add("remoteip", ip);
  return http.post().uri(SITEVERIFY)
   .contentType(MediaType.APPLICATION_FORM_URLENCODED)
   .body(form)
   .retrieve()
   .body(RespostaSiteverify.class);
 }
 private ResponseStatusException recusado() {
  return new ResponseStatusException(HttpStatus.BAD_REQUEST,
   "Verificação anti-robô falhou. Recarrega a página e tenta de novo.");
 }
 @JsonIgnoreProperties(ignoreUnknown = true)
 public record RespostaSiteverify(boolean success, String action, String hostname) {}
}
