package com.veste.backend.model;
import jakarta.persistence.*;
@Entity
@Table(uniqueConstraints = @UniqueConstraint(columnNames = {"usuario_id", "produto_id"}))
public class Favorito {
 @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
 @ManyToOne(optional = false) private Usuario usuario;
 @ManyToOne(optional = false) private Produto produto;
 public Favorito() {}
 public Favorito(Usuario usuario, Produto produto) { this.usuario = usuario; this.produto = produto; }
 public Long getId() { return id; }
 public Usuario getUsuario() { return usuario; }
 public Produto getProduto() { return produto; }
}
