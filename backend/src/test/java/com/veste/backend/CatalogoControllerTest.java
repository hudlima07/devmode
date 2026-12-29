package com.veste.backend;
import com.veste.backend.controller.CatalogoController;
import com.veste.backend.model.*;
import com.veste.backend.repository.*;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
class CatalogoControllerTest {
 @Test
 void catalogoRetornaSoProdutosAtivosDoRepositorio() {
  ProdutoRepository produtos = Mockito.mock(ProdutoRepository.class);
  CategoriaRepository categorias = Mockito.mock(CategoriaRepository.class);
  LojaConfigRepository loja = Mockito.mock(LojaConfigRepository.class);
  Categoria cat = new Categoria("Camisetas");
  Produto p = new Produto();
  p.setNome("Camiseta Oversized Branca");
  p.setPrecoCentavos(7990L);
  p.setCategoria(cat);
  p.setAtivo(true);
  Mockito.when(produtos.findByAtivoTrueOrderByIdAsc()).thenReturn(List.of(p));
  Mockito.when(categorias.findAll()).thenReturn(List.of(cat));
  Mockito.when(loja.findById(1L)).thenReturn(Optional.of(new LojaConfig()));
  var catalogo = new CatalogoController(produtos, categorias, loja).catalogo();
  assertEquals(1, catalogo.produtos().size());
  assertEquals(7990L, catalogo.produtos().get(0).precoCentavos());
  assertEquals("DEVMODE", catalogo.loja().nome());
 }
 @Test
 void precoEmCentavosNaoPerdeValor() {
  Produto p = new Produto();
  p.setPrecoCentavos(17990L);
  p.setCategoria(new Categoria("Moletons"));
  var dto = com.veste.backend.dto.Dtos.ProdutoDto.de(p);
  assertEquals(17990L, dto.precoCentavos());
 }
}
