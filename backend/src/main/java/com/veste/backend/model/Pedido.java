package com.veste.backend.model;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
@Entity
public class Pedido {
 @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
 @ManyToOne(optional = false) private Usuario usuario;
 /** Total em centavos calculado NO SERVIDOR a partir dos preços do banco. */
 private long totalCentavos;
 @Column(length = 40) private String status = StatusPedido.NOVO.name();
 private Instant criadoEm = Instant.now();
 @OneToMany(mappedBy = "pedido", cascade = CascadeType.ALL, orphanRemoval = true)
 private List<PedidoItem> itens = new ArrayList<>();
 public Pedido() {}
 public Pedido(Usuario usuario) { this.usuario = usuario; }
 public void adicionarItem(PedidoItem item) { item.setPedido(this); itens.add(item); }
 public Long getId() { return id; }
 public Usuario getUsuario() { return usuario; }
 public long getTotalCentavos() { return totalCentavos; }
 public void setTotalCentavos(long v) { totalCentavos = v; }
 public String getStatus() { return status; }
 public void setStatus(String status) { this.status = status; }
 public StatusPedido statusPedido() { return StatusPedido.de(status); }
 public Instant getCriadoEm() { return criadoEm; }
 public void setCriadoEm(Instant criadoEm) { this.criadoEm = criadoEm; }
 public List<PedidoItem> getItens() { return itens; }
}
