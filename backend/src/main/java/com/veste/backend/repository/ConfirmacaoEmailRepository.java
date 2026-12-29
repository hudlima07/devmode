package com.veste.backend.repository;
import com.veste.backend.model.ConfirmacaoEmail;
import com.veste.backend.model.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;
import java.util.Optional;
public interface ConfirmacaoEmailRepository extends JpaRepository<ConfirmacaoEmail, Long> {
 Optional<ConfirmacaoEmail> findByTokenHash(String tokenHash);
 @Transactional
 void deleteByUsuario(Usuario usuario);
}
