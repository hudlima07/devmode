package com.veste.backend.repository;
import com.veste.backend.model.Produto;
import org.springframework.data.jpa.repository.JpaRepository;
public interface ProdutoRepository extends JpaRepository<Produto, Long> {
 java.util.List<Produto> findByAtivoTrueOrderByIdAsc();
}
