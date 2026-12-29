package com.veste.backend.service;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
/**
 * Envio do e-mail de confirmação via SMTP configurável por ambiente:
 * MAIL_HOST / MAIL_PORT / MAIL_USER / MAIL_PASSWORD / MAIL_FROM.
 * Sem MAIL_HOST (dev local): o link vai pro log do servidor, pra testar.
 * Em produção (APP_ENV=prod) sem SMTP: NÃO loga o link (token não vaza em log)
 * e nunca devolve o link na resposta da API.
 */
@Service
public class EmailService {
 private static final Logger log = LoggerFactory.getLogger(EmailService.class);
 private final ObjectProvider<JavaMailSender> remetente;
 private final String host;
 private final String de;
 private final boolean producao;
 public EmailService(ObjectProvider<JavaMailSender> remetente,
   @Value("${spring.mail.host:}") String host,
   @Value("${app.mail.from:}") String de,
   @Value("${app.env:dev}") String ambiente) {
  this.remetente = remetente;
  this.host = host == null ? "" : host.trim();
  this.de = de == null ? "" : de.trim();
  this.producao = "prod".equalsIgnoreCase(ambiente == null ? "" : ambiente.trim());
 }
 public boolean smtpConfigurado() { return !host.isBlank(); }
 public void enviarConfirmacao(String para, String nome, String link) {
  if (!smtpConfigurado()) {
   if (producao) {
    log.error("SMTP não configurado (MAIL_HOST vazio): confirmação de e-mail não enviada. "
     + "Configure MAIL_HOST/MAIL_PORT/MAIL_USER/MAIL_PASSWORD/MAIL_FROM.");
   } else {
    log.info("[dev] Link de confirmação de e-mail para {}: {}", para, link);
   }
   return;
  }
  try {
   SimpleMailMessage msg = new SimpleMailMessage();
   if (!de.isBlank()) msg.setFrom(de);
   msg.setTo(para);
   msg.setSubject("DEVMODE — confirme seu e-mail");
   msg.setText("Olá" + (nome == null || nome.isBlank() ? "" : ", " + nome.split(" ")[0]) + "!\n\n"
    + "Confirme seu e-mail pra liberar favoritos e pedidos na sua conta DEVMODE:\n"
    + link + "\n\n"
    + "O link vale por 24 horas e só pode ser usado uma vez. "
    + "Se não foi você que criou a conta, ignore este e-mail.\n\n"
    + "DEVMODE — Não amassa. Não trava.");
   JavaMailSender sender = remetente.getIfAvailable();
   if (sender == null) {
    log.error("JavaMailSender indisponível apesar de MAIL_HOST configurado.");
    return;
   }
   sender.send(msg);
  } catch (Exception e) {
   // Não derruba o cadastro: o cliente pode pedir reenvio. Sem token no log.
   log.error("Falha ao enviar e-mail de confirmação: {}", e.getClass().getSimpleName());
  }
 }
}
