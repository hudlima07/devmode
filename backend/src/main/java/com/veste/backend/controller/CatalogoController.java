package com.veste.backend.controller;
import com.veste.backend.dto.Dtos.*;
import com.veste.backend.repository.*;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
@RestController
@RequestMapping("/api")
public class CatalogoController {
 private final ProdutoRepository produtos;
 private final CategoriaRepository categorias;
 private final LojaConfigRepository loja;
 public CatalogoController(ProdutoRepository produtos, CategoriaRepository categorias, LojaConfigRepository loja) {
  this.produtos = produtos; this.categorias = categorias; this.loja = loja;
 }
 @GetMapping("/catalogo")
 @Transactional(readOnly = true)
 public CatalogoDto catalogo() {
  return new CatalogoDto(
   loja.findById(1L).map(LojaDto::de).orElse(new LojaDto("DEVMODE", "5561999999999", "@devmode.loja", 6)),
   categorias.findAll().stream().map(CategoriaDto::de).toList(),
   produtos.findByAtivoTrueOrderByIdAsc().stream().map(ProdutoDto::de).toList());
 }
 @GetMapping("/produtos/{id}")
 @Transactional(readOnly = true)
 public ResponseEntity<ProdutoDto> produto(@PathVariable Long id) {
  return produtos.findById(id).filter(p -> p.isAtivo())
   .map(p -> ResponseEntity.ok(ProdutoDto.de(p)))
   .orElse(ResponseEntity.notFound().build());
 }
}
