package com.veste.backend.model;
import jakarta.persistence.*;
import java.time.LocalDate;
@Entity
public class Usuario {
 @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
 @Column(nullable = false, unique = true, length = 120) private String email;
 @Column(nullable = false, length = 100) private String senha; // hash BCrypt, nunca texto puro
 @Column(length = 80) private String nome;
 @Enumerated(EnumType.STRING) @Column(length = 20)
 private Papel papel = Papel.CLIENTE;
 /** Data de nascimento do cadastro; a idade é sempre calculada no servidor. */
 private LocalDate dataNascimento;
 /** Null em linha antiga = não confirmado (ADMIN do seed nasce confirmado). */
 private Boolean emailConfirmado;
 public Usuario() {}
 public Usuario(String email, String senha, String nome) { this(email, senha, nome, Papel.CLIENTE); }
 public Usuario(String email, String senha, String nome, Papel papel) {
  this.email = email; this.senha = senha; this.nome = nome; this.papel = papel;
  this.emailConfirmado = papel == Papel.ADMIN;
 }
 public Long getId() { return id; }
 public String getEmail() { return email; }
 public String getSenha() { return senha; }
 public String getNome() { return nome; }
 public void setNome(String nome) { this.nome = nome; }
 /** Linha antiga sem papel conta como CLIENTE (nunca como ADMIN). */
 public Papel getPapel() { return papel == null ? Papel.CLIENTE : papel; }
 public void setPapel(Papel papel) { this.papel = papel; }
 public LocalDate getDataNascimento() { return dataNascimento; }
 public void setDataNascimento(LocalDate dataNascimento) { this.dataNascimento = dataNascimento; }
 public boolean isEmailConfirmado() { return Boolean.TRUE.equals(emailConfirmado); }
 public void setEmailConfirmado(boolean emailConfirmado) { this.emailConfirmado = emailConfirmado; }
}
