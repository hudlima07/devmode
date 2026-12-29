package com.veste.backend.controller;
import com.veste.backend.dto.Dtos.ErroDto;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
/** Erro pro usuário sem stack trace nem segredo (brecha 10). Detalhe só no log do servidor. */
@RestControllerAdvice
public class ErrosController {
 private static final Logger log = LoggerFactory.getLogger(ErrosController.class);
 @ExceptionHandler(MethodArgumentNotValidException.class)
 public ResponseEntity<ErroDto> validacao(MethodArgumentNotValidException e) {
  String mensagem = e.getBindingResult().getFieldErrors().stream().findFirst()
   .map(f -> f.getDefaultMessage() == null ? "Confira os dados enviados" : f.getDefaultMessage())
   .orElse("Confira os dados enviados");
  return ResponseEntity.badRequest().body(new ErroDto(mensagem));
 }
 /** JSON malformado, campo inesperado, data/enum inválido: 400 genérico, sem detalhe interno. */
 @ExceptionHandler({org.springframework.http.converter.HttpMessageNotReadableException.class,
  org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class})
 public ResponseEntity<ErroDto> dadosInvalidos(Exception e) {
  return ResponseEntity.badRequest().body(new ErroDto("Confira os dados enviados"));
 }
 @ExceptionHandler(ResponseStatusException.class)
 public ResponseEntity<ErroDto> status(ResponseStatusException e) {
  String mensagem = e.getReason() == null ? "Não foi possível concluir" : e.getReason();
  return ResponseEntity.status(e.getStatusCode()).body(new ErroDto(mensagem));
 }
 @ExceptionHandler(org.springframework.web.servlet.resource.NoResourceFoundException.class)
 public ResponseEntity<ErroDto> naoEncontrado(Exception e) {
  return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new ErroDto("Não encontrado"));
 }
 @ExceptionHandler(Exception.class)
 public ResponseEntity<ErroDto> inesperado(Exception e) {
  log.error("Erro inesperado", e);
  return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
   .body(new ErroDto("Algo deu errado aqui. Tenta de novo em instantes."));
 }
}
