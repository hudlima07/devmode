package com.veste.backend.security;
/** Limpeza de entrada (brecha 5): remove marcação e caracteres de controle. */
public final class Texto {
 private Texto() {}
 public static String limpar(String valor, int max) {
  if (valor == null) return null;
  String limpo = valor.replaceAll("[<>\\p{Cntrl}]", " ").replaceAll("\\s+", " ").trim();
  return limpo.substring(0, Math.min(max, limpo.length()));
 }
 public static String email(String valor) {
  return valor == null ? null : valor.trim().toLowerCase(java.util.Locale.ROOT);
 }
}
