package com.veste.backend.model;
/**
 * Ciclo de vida do pedido (demanda do lojista):
 * NOVO -> CONFIRMADO -> ENVIADO -> ENTREGUE, ou CANCELADO a partir de
 * NOVO/CONFIRMADO. ENTREGUE e CANCELADO são finais.
 * Pedido antigo gravado como AGUARDANDO_WHATSAPP conta como NOVO.
 */
public enum StatusPedido {
 NOVO, CONFIRMADO, ENVIADO, ENTREGUE, CANCELADO;
 public static StatusPedido de(String valor) {
  if (valor == null || valor.isBlank() || "AGUARDANDO_WHATSAPP".equals(valor)) return NOVO;
  try { return valueOf(valor); } catch (IllegalArgumentException e) { return NOVO; }
 }
 public boolean podeAvancarPara(StatusPedido proximo) {
  return switch (this) {
   case NOVO -> proximo == CONFIRMADO || proximo == CANCELADO;
   case CONFIRMADO -> proximo == ENVIADO || proximo == CANCELADO;
   case ENVIADO -> proximo == ENTREGUE;
   case ENTREGUE, CANCELADO -> false;
  };
 }
 /** Pendente = demanda ainda esperando o lojista agir/confirmar. */
 public boolean pendente() { return this == NOVO || this == CONFIRMADO; }
}
