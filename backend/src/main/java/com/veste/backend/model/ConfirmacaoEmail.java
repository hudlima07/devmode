package com.veste.backend.model;
import jakarta.persistence.*;
import java.time.Instant;
/**
 * Token de confirmação de e-mail: no banco fica SÓ o hash SHA-256.
 * O token puro vai no link do e-mail e nunca é guardado nem devolvido pela API.
 */
@Entity
public class ConfirmacaoEmail {
 @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
 @ManyToOne(optional = false, fetch = FetchType.LAZY)
 @JoinColumn(nullable = false)
 private Usuario usuario;
 @Column(nullable = false, unique = true, length = 64) private String tokenHash;
 @Column(nullable = false) private Instant expiraEm;
 private Instant usadoEm;
 @Column(nullable = false) private Instant criadoEm = Instant.now();
 public ConfirmacaoEmail() {}
 public ConfirmacaoEmail(Usuario usuario, String tokenHash, Instant expiraEm) {
  this.usuario = usuario; this.tokenHash = tokenHash; this.expiraEm = expiraEm;
 }
 public Long getId() { return id; }
 public Usuario getUsuario() { return usuario; }
 public String getTokenHash() { return tokenHash; }
 public Instant getExpiraEm() { return expiraEm; }
 public void setExpiraEm(Instant expiraEm) { this.expiraEm = expiraEm; }
 public Instant getUsadoEm() { return usadoEm; }
 public void setUsadoEm(Instant usadoEm) { this.usadoEm = usadoEm; }
 public Instant getCriadoEm() { return criadoEm; }
}
