package com.veste.backend.security;
import com.veste.backend.repository.UsuarioRepository;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;
import java.util.List;
/**
 * Papel vem do banco a cada requisição (brechas 2 e 14):
 * token de CLIENTE nunca vira ADMIN, mesmo se o front esconder o botão.
 */
@Component
public class JwtAuthFilter extends OncePerRequestFilter {
 private final JwtService jwt;
 private final UsuarioRepository repo;
 public JwtAuthFilter(JwtService jwt, UsuarioRepository repo) { this.jwt = jwt; this.repo = repo; }
 @Override
 protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
   throws ServletException, IOException {
  String h = req.getHeader("Authorization");
  if (h != null && h.startsWith("Bearer ")) {
   try {
    String email = jwt.extrairEmail(h.substring(7));
    repo.findByEmail(email).ifPresent(u -> SecurityContextHolder.getContext().setAuthentication(
     new UsernamePasswordAuthenticationToken(u.getEmail(), null,
      List.of(new SimpleGrantedAuthority("ROLE_" + u.getPapel().name())))));
   } catch (Exception ignored) { /* token inválido = não autenticado, sem vazar motivo */ }
  }
  chain.doFilter(req, res);
 }
}
