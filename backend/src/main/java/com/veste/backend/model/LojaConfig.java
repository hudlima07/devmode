package com.veste.backend.model;
import jakarta.persistence.*;
@Entity
public class LojaConfig {
 @Id private Long id = 1L;
 private String nome = "DEVMODE";
 private String whatsapp = "5561999999999";
 private String instagram = "@devmode.loja";
 /** Peças elegíveis mínimas pro preço de atacado (front e servidor, mesma regra). */
 private Integer minimoAtacado = 6;
 public Long getId() { return id; }
 public String getNome() { return nome; } public void setNome(String v) { nome = v; }
 public String getWhatsapp() { return whatsapp; } public void setWhatsapp(String v) { whatsapp = v; }
 public String getInstagram() { return instagram; } public void setInstagram(String v) { instagram = v; }
 public int getMinimoAtacado() { return minimoAtacado == null || minimoAtacado < 1 ? 6 : minimoAtacado; }
 public void setMinimoAtacado(Integer v) { minimoAtacado = v; }
}
