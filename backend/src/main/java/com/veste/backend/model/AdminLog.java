package com.veste.backend.model;
import jakarta.persistence.*;
import java.time.Instant;
/** Registro de ações do administrador (brecha 12): quem, o quê, quando. Sem senha/dado sensível. */
@Entity
public class AdminLog {
 @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
 @Column(length = 120) private String adminEmail;
 @Column(length = 60) private String acao;
 @Column(length = 300) private String detalhe;
 private Instant criadoEm = Instant.now();
 public AdminLog() {}
 public AdminLog(String adminEmail, String acao, String detalhe) {
  this.adminEmail = adminEmail; this.acao = acao;
  this.detalhe = detalhe == null ? null : detalhe.substring(0, Math.min(300, detalhe.length()));
 }
 public Long getId() { return id; }
 public String getAdminEmail() { return adminEmail; }
 public String getAcao() { return acao; }
 public String getDetalhe() { return detalhe; }
 public Instant getCriadoEm() { return criadoEm; }
}
