package com.veste.backend.repository;
import com.veste.backend.model.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
public interface PedidoRepository extends JpaRepository<Pedido, Long> {
 List<Pedido> findByUsuarioOrderByIdDesc(Usuario usuario);
 Optional<Pedido> findByIdAndUsuario(Long id, Usuario usuario);
 /** Demandas do lojista: todos os pedidos, mais recentes primeiro. */
 List<Pedido> findAllByOrderByIdDesc();
 /** Janela do faturamento [inicio, fimExclusivo), em ordem cronológica. */
 List<Pedido> findByCriadoEmGreaterThanEqualAndCriadoEmLessThanOrderByCriadoEmAsc(
  Instant inicio, Instant fimExclusivo);
}
