package com.veste.backend.model;
import jakarta.persistence.*;
@Entity
public class PedidoItem {
 @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
 @ManyToOne(optional = false) private Pedido pedido;
 @ManyToOne(optional = false) private Produto produto;
 @Column(length = 120) private String nomeProduto; // snapshot: histórico não muda se o produto mudar
 @Column(length = 20) private String tamanho;
 @Column(length = 40) private String cor;
 private int quantidade;
 private long precoCentavosUnitario; // snapshot do preço do banco no ato do pedido
 public PedidoItem() {}
 public PedidoItem(Produto produto, String tamanho, String cor, int quantidade) {
  this.produto = produto; this.nomeProduto = produto.getNome();
  this.tamanho = tamanho; this.cor = cor; this.quantidade = quantidade;
  this.precoCentavosUnitario = produto.getPrecoCentavos();
 }
 /** Snapshot com preço já decidido no servidor (varejo ou atacado). */
 public PedidoItem(Produto produto, String tamanho, String cor, int quantidade,
   long precoCentavosUnitario) {
  this.produto = produto; this.nomeProduto = produto.getNome();
  this.tamanho = tamanho; this.cor = cor; this.quantidade = quantidade;
  this.precoCentavosUnitario = precoCentavosUnitario;
 }
 public Long getId() { return id; }
 public Pedido getPedido() { return pedido; }
 public void setPedido(Pedido pedido) { this.pedido = pedido; }
 public Produto getProduto() { return produto; }
 public String getNomeProduto() { return nomeProduto; }
 public String getTamanho() { return tamanho; }
 public String getCor() { return cor; }
 public int getQuantidade() { return quantidade; }
 public long getPrecoCentavosUnitario() { return precoCentavosUnitario; }
}
