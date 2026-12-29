package com.veste.backend;
import com.veste.backend.security.TurnstileService;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;

/**
 * Turnstile: com chave secreta, token ausente/inválido/ação errada é recusado
 * no servidor. Sem chave (dev/demo), honeypot + rate limit continuam valendo.
 * A consulta à Cloudflare é substituída aqui pra não depender de rede.
 */
class TurnstileServiceTest {

 private TurnstileService comResposta(String secret, TurnstileService.RespostaSiteverify resposta) {
  return new TurnstileService(secret) {
   @Override
   protected TurnstileService.RespostaSiteverify consultarCloudflare(String token, String ip) {
    return resposta;
   }
  };
 }

 @Test
 void semChaveNaoBloqueiaDevDemo() {
  TurnstileService servico = new TurnstileService("");
  assertFalse(servico.ativo());
  assertDoesNotThrow(() -> servico.exigir(null, "127.0.0.1", "cadastro"));
  assertDoesNotThrow(() -> servico.exigir("", "127.0.0.1", "login"));
 }

 @Test
 void comChaveTokenAusenteOuInvalidoEhRecusado() {
  TurnstileService ok = comResposta("segredo",
   new TurnstileService.RespostaSiteverify(true, "cadastro", "loja.exemplo"));
  assertTrue(ok.ativo());
  assertThrows(ResponseStatusException.class, () -> ok.exigir(null, "127.0.0.1", "cadastro"));
  assertThrows(ResponseStatusException.class, () -> ok.exigir("  ", "127.0.0.1", "cadastro"));
  assertDoesNotThrow(() -> ok.exigir("token-valido", "127.0.0.1", "cadastro"));

  TurnstileService falhou = comResposta("segredo",
   new TurnstileService.RespostaSiteverify(false, "cadastro", "loja.exemplo"));
  assertThrows(ResponseStatusException.class,
   () -> falhou.exigir("token-robô", "127.0.0.1", "cadastro"));

  // token gerado pra outra ação não vale pra esta
  assertThrows(ResponseStatusException.class,
   () -> ok.exigir("token-valido", "127.0.0.1", "pedido"));
 }

 @Test
 void cloudflareForaDoArRecusaEmVezDeLiberar() {
  TurnstileService servico = new TurnstileService("segredo") {
   @Override
   protected TurnstileService.RespostaSiteverify consultarCloudflare(String token, String ip) {
    throw new RuntimeException("rede caiu");
   }
  };
  assertThrows(ResponseStatusException.class,
   () -> servico.exigir("token-qualquer", "127.0.0.1", "login"));
 }
}
