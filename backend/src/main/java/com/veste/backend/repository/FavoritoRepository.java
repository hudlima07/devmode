package com.veste.backend.repository;
import com.veste.backend.model.*;
import org.springframework.data.jpa.repository.JpaRepository;
public interface FavoritoRepository extends JpaRepository<Favorito, Long> {
 java.util.List<Favorito> findByUsuarioOrderByIdDesc(Usuario usuario);
 boolean existsByUsuarioAndProdutoId(Usuario usuario, Long produtoId);
 @org.springframework.data.jpa.repository.Modifying
 @org.springframework.transaction.annotation.Transactional
 void deleteByUsuarioAndProdutoId(Usuario usuario, Long produtoId);
}
