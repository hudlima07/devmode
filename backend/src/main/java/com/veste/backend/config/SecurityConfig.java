package com.veste.backend.config;
import com.veste.backend.security.JwtAuthFilter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.web.cors.*;
import java.util.Arrays;
import java.util.List;
@Configuration
public class SecurityConfig {
 private final JwtAuthFilter filter;
 /** CORS fechado (brecha 7): só origens listadas em CORS_ALLOWED_ORIGINS. */
 @Value("${cors.allowed-origins:http://localhost:5173}")
 private String origensPermitidas;
 /** HTTPS forçado em produção (brecha 8): FORCE_HTTPS=true atrás do proxy. */
 @Value("${app.force-https:false}")
 private boolean forcarHttps;
 public SecurityConfig(JwtAuthFilter filter) { this.filter = filter; }
 @Bean PasswordEncoder passwordEncoder() { return new BCryptPasswordEncoder(); }
 @Bean CorsConfigurationSource cors() {
  CorsConfiguration c = new CorsConfiguration();
  c.setAllowedOrigins(Arrays.stream(origensPermitidas.split(",")).map(String::trim)
   .filter(o -> !o.isBlank()).toList());
  c.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
  c.setAllowedHeaders(List.of("Authorization", "Content-Type"));
  c.setAllowCredentials(false); // autenticação é Bearer, sem cookie
  c.setMaxAge(3600L);
  UrlBasedCorsConfigurationSource s = new UrlBasedCorsConfigurationSource();
  s.registerCorsConfiguration("/**", c);
  return s;
 }
 @Bean SecurityFilterChain chain(HttpSecurity http) throws Exception {
  http.csrf(csrf -> csrf.disable()) // API stateless com Bearer, sem cookie de sessão
   .cors(cors -> cors.configurationSource(cors()))
   .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
   .headers(h -> h
    .contentTypeOptions(o -> {})                                   // X-Content-Type-Options: nosniff
    .frameOptions(f -> f.deny())                                   // X-Frame-Options: DENY
    .referrerPolicy(r -> r.policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
    .contentSecurityPolicy(csp -> csp.policyDirectives(
     "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"))
    .httpStrictTransportSecurity(hsts -> hsts.includeSubDomains(true).maxAgeInSeconds(31_536_000)))
   .exceptionHandling(e -> e
    .authenticationEntryPoint((req, res, ex) -> erro(res, 401, "Faça login para continuar"))
    .accessDeniedHandler((req, res, ex) -> erro(res, 403, "Você não tem acesso a esta área")))
   .authorizeHttpRequests(a -> a
    .requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/cadastro",
     "/api/auth/confirmar-email").permitAll()
    .requestMatchers(HttpMethod.POST, "/api/auth/reenviar-confirmacao").hasRole("CLIENTE")
    .requestMatchers(HttpMethod.GET, "/api/catalogo", "/api/produtos/**").permitAll()
    .requestMatchers("/api/admin/**").hasRole("ADMIN")
    .requestMatchers("/api/cliente/**").hasRole("CLIENTE")
    .anyRequest().authenticated())
   .addFilterBefore(filter, UsernamePasswordAuthenticationFilter.class);
  if (forcarHttps) {
   http.requiresChannel(ch -> ch.anyRequest().requiresSecure());
  }
  return http.build();
 }
 private void erro(jakarta.servlet.http.HttpServletResponse res, int status, String mensagem)
   throws java.io.IOException {
  res.setStatus(status);
  res.setContentType("application/json;charset=UTF-8");
  res.getWriter().write("{\"erro\":\"" + mensagem + "\"}");
 }
}
