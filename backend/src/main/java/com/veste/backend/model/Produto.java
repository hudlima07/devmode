package com.veste.backend.model;
import jakarta.persistence.*;
@Entity
public class Produto {
 @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
 @Column(nullable = false) private String nome;
 @Column(length = 1000) private String descricao;
 private long precoCentavos;
 private Long precoAtacadoCentavos;
 @ManyToOne(optional = false) private Categoria categoria;
 private String tamanhos;
 private String cores;
 private int estoque;
 private boolean ativo = true;
 @Column(length = 1000) private String imagemUrl;
 public Long getId() { return id; }
 public String getNome() { return nome; } public void setNome(String v) { nome = v; }
 public String getDescricao() { return descricao; } public void setDescricao(String v) { descricao = v; }
 public long getPrecoCentavos() { return precoCentavos; } public void setPrecoCentavos(long v) { precoCentavos = v; }
 public Long getPrecoAtacadoCentavos() { return precoAtacadoCentavos; } public void setPrecoAtacadoCentavos(Long v) { precoAtacadoCentavos = v; }
 public Categoria getCategoria() { return categoria; } public void setCategoria(Categoria v) { categoria = v; }
 public String getTamanhos() { return tamanhos; } public void setTamanhos(String v) { tamanhos = v; }
 public String getCores() { return cores; } public void setCores(String v) { cores = v; }
 public int getEstoque() { return estoque; } public void setEstoque(int v) { estoque = v; }
 public boolean isAtivo() { return ativo; } public void setAtivo(boolean v) { ativo = v; }
 public String getImagemUrl() { return imagemUrl; } public void setImagemUrl(String v) { imagemUrl = v; }
}
