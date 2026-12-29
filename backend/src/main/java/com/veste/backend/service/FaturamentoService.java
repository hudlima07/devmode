package com.veste.backend.service;
import com.veste.backend.dto.Dtos.*;
import com.veste.backend.model.*;
import com.veste.backend.repository.PedidoRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.time.*;
import java.util.*;
/**
 * Faturamento do lojista calculado dos pedidos reais do banco
 * (sem API financeira externa). Regra: entra na soma todo pedido
 * NÃO cancelado (NOVO/CONFIRMADO/ENVIADO/ENTREGUE) criado no período,
 * pelo total registrado no servidor no ato da compra (já com atacado
 * quando ativado). Cancelado fica fora da soma, do ticket, do top
 * produtos e da série por dia — mas aparece em pedidosPorStatus.
 * Dias e períodos seguem o fuso da loja (America/Sao_Paulo).
 */
@Service
public class FaturamentoService {
 static final ZoneId FUSO_LOJA = ZoneId.of("America/Sao_Paulo");
 private final PedidoRepository pedidos;
 public FaturamentoService(PedidoRepository pedidos) { this.pedidos = pedidos; }

 @Transactional(readOnly = true)
 public FaturamentoDto calcular(String periodo, String inicio, String fim) {
  LocalDate hoje = LocalDate.now(FUSO_LOJA);
  LocalDate de;
  LocalDate ate; // inclusive
  String rotulo = periodo == null || periodo.isBlank() ? "30dias" : periodo.trim();
  switch (rotulo) {
   case "hoje" -> { de = hoje; ate = hoje; }
   case "7dias" -> { de = hoje.minusDays(6); ate = hoje; }
   case "30dias" -> { de = hoje.minusDays(29); ate = hoje; }
   case "mes" -> { de = hoje.withDayOfMonth(1); ate = hoje; }
   case "personalizado" -> {
    de = dataObrigatoria(inicio, "início");
    ate = dataObrigatoria(fim, "fim");
    if (ate.isBefore(de)) throw erro("A data final precisa ser depois da inicial");
    if (de.plusDays(365).isBefore(ate)) throw erro("Período máximo de 366 dias");
   }
   default -> throw erro("Período inválido: use hoje, 7dias, 30dias, mes ou personalizado");
  }
  Instant deInstante = de.atStartOfDay(FUSO_LOJA).toInstant();
  Instant ateExclusivo = ate.plusDays(1).atStartOfDay(FUSO_LOJA).toInstant();
  List<Pedido> doPeriodo = pedidos
   .findByCriadoEmGreaterThanEqualAndCriadoEmLessThanOrderByCriadoEmAsc(deInstante, ateExclusivo);

  Map<String, Long> porStatus = new LinkedHashMap<>();
  for (StatusPedido s : StatusPedido.values()) porStatus.put(s.name(), 0L);
  long total = 0;
  long numero = 0;
  Map<LocalDate, long[]> dias = new TreeMap<>(); // dia -> [totalCentavos, pedidos]
  for (LocalDate d = de; !d.isAfter(ate); d = d.plusDays(1)) dias.put(d, new long[2]);
  Map<Long, TopAcumulado> top = new HashMap<>();
  for (Pedido p : doPeriodo) {
   StatusPedido status = p.statusPedido();
   porStatus.merge(status.name(), 1L, Long::sum);
   if (status == StatusPedido.CANCELADO) continue; // fora do faturamento
   total = Math.addExact(total, p.getTotalCentavos());
   numero++;
   LocalDate dia = p.getCriadoEm().atZone(FUSO_LOJA).toLocalDate();
   long[] acumulado = dias.computeIfAbsent(dia, d -> new long[2]);
   acumulado[0] = Math.addExact(acumulado[0], p.getTotalCentavos());
   acumulado[1]++;
   for (PedidoItem item : p.getItens()) {
    TopAcumulado t = top.computeIfAbsent(item.getProduto().getId(),
     id -> new TopAcumulado(id, item.getNomeProduto()));
    t.quantidade += item.getQuantidade();
    t.receita = Math.addExact(t.receita,
     Math.multiplyExact(item.getPrecoCentavosUnitario(), (long) item.getQuantidade()));
   }
  }
  long pendentes = pedidos.findAll().stream()
   .filter(p -> p.statusPedido().pendente()).count();
  List<TopProdutoDto> topProdutos = top.values().stream()
   .sorted(Comparator.comparingLong((TopAcumulado t) -> t.receita).reversed()
    .thenComparing(Comparator.comparingLong((TopAcumulado t) -> t.quantidade).reversed()))
   .limit(5)
   .map(t -> new TopProdutoDto(t.produtoId, t.nome, t.quantidade, t.receita))
   .toList();
  List<FaturamentoDiaDto> porDia = dias.entrySet().stream()
   .map(e -> new FaturamentoDiaDto(e.getKey().toString(), e.getValue()[0], e.getValue()[1]))
   .toList();
  return new FaturamentoDto(rotulo, de.toString(), ate.toString(), total, numero,
   numero == 0 ? 0 : total / numero, pendentes, porStatus, topProdutos, porDia);
 }

 private LocalDate dataObrigatoria(String valor, String rotulo) {
  if (valor == null || valor.isBlank()) {
   throw erro("Informe a data de " + rotulo + " do período personalizado");
  }
  try { return LocalDate.parse(valor.trim()); }
  catch (DateTimeException e) { throw erro("Data de " + rotulo + " inválida (use AAAA-MM-DD)"); }
 }
 private ResponseStatusException erro(String mensagem) {
  return new ResponseStatusException(HttpStatus.BAD_REQUEST, mensagem);
 }
 private static class TopAcumulado {
  final Long produtoId; final String nome; long quantidade; long receita;
  TopAcumulado(Long produtoId, String nome) { this.produtoId = produtoId; this.nome = nome; }
 }
}
