package com.veste.backend.security;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDate;
import java.time.Period;
/**
 * Idade é regra do servidor: o front só exibe. Nada de confiar em "idade"
 * ou "maiorDeIdade" vindo do navegador — só a data de nascimento entra,
 * e quem calcula e decide é aqui.
 */
public final class Idade {
 public static final int MINIMA = 18;
 public static final int MAXIMA = 120;
 private Idade() {}
 public static Integer calcular(LocalDate nascimento) {
  if (nascimento == null) return null;
  return Period.between(nascimento, LocalDate.now()).getYears();
 }
 /** Valida e devolve a idade; lança 400 com mensagem clara se não puder comprar. */
 public static int exigirMaioridade(LocalDate nascimento) {
  if (nascimento == null) {
   throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe sua data de nascimento");
  }
  LocalDate hoje = LocalDate.now();
  if (nascimento.isAfter(hoje)) {
   throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Data de nascimento no futuro não vale");
  }
  int idade = Period.between(nascimento, hoje).getYears();
  if (idade > MAXIMA) {
   throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Confira sua data de nascimento");
  }
  if (idade < MINIMA) {
   throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
    "Pra comprar na DEVMODE precisa ter 18 anos ou mais");
  }
  return idade;
 }
}
