package com.veste.backend.security;
import org.springframework.stereotype.Service;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;
/**
 * Limite de tentativas em memória (brecha 4): login/cadastro por IP+e-mail.
 * Instância única (deploy free) — se escalar pra várias instâncias, trocar por Redis.
 */
@Service
public class RateLimitService {
 private final ConcurrentHashMap<String, Deque<Long>> tentativas = new ConcurrentHashMap<>();

 /** true se ainda pode tentar (e registra a tentativa). */
 public synchronized boolean permitir(String chave, int maximo, Duration janela) {
  long agora = System.currentTimeMillis();
  long corte = agora - janela.toMillis();
  Deque<Long> fila = tentativas.computeIfAbsent(chave, k -> new ArrayDeque<>());
  while (!fila.isEmpty() && fila.peekFirst() < corte) fila.pollFirst();
  if (fila.size() >= maximo) return false;
  fila.addLast(agora);
  return true;
 }
}
