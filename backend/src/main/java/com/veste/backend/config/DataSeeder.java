package com.veste.backend.config;
import com.veste.backend.model.*;
import com.veste.backend.repository.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import java.util.*;
@Configuration
public class DataSeeder {
 @Bean
 CommandLineRunner seed(UsuarioRepository usuarios, CategoriaRepository categorias,
   ProdutoRepository produtos, LojaConfigRepository loja, PasswordEncoder encoder,
   @Value("${ADMIN_EMAIL:admin@loja.com}") String adminEmail,
   @Value("${ADMIN_PASSWORD:123456}") String adminPassword) {
  return args -> {
   usuarios.findByEmail(adminEmail).ifPresentOrElse(existente -> {
    boolean mudou = false;
    if (existente.getPapel() != Papel.ADMIN) { existente.setPapel(Papel.ADMIN); mudou = true; }
    if (!existente.isEmailConfirmado()) { existente.setEmailConfirmado(true); mudou = true; }
    if (mudou) usuarios.save(existente);
   }, () -> usuarios.save(new Usuario(adminEmail, encoder.encode(adminPassword), "Admin DEVMODE", Papel.ADMIN)));
   if (loja.findById(1L).isEmpty()) loja.save(new LojaConfig());
   if (produtos.count() > 0) return;
   Map<String, Categoria> cats = new HashMap<>();
   for (String nome : List.of("Camisetas", "Camisas", "Moletons", "Calças", "Jaquetas", "Acessórios")) {
    cats.put(nome, categorias.save(new Categoria(nome)));
   }
   // produtos de exemplo pra loja já abrir com catálogo
  produto(cats.get("Camisetas"), "Camiseta Antiodor NullPointer", "Malha tech com tratamento antiodor e antissuor: você codando o dia inteiro, a camiseta sem entregar nada. Não desbota e seca rápido.", 8990L, 6490L, "P,M,G,GG", "Preto,Grafite", 40, "/produtos/camiseta-antiodor-preta.jpg");
  produto(cats.get("Camisetas"), "Camiseta Não Amassa Branca", "Tecido tecnológico que não amassa: tirou da mochila, vestiu, entrou na call. Branca que continua branca lavagem após lavagem.", 7990L, 5990L, "P,M,G,GG", "Branco,Preto", 45, "/produtos/camiseta-nao-amassa-branca.jpg");
  produto(cats.get("Camisetas"), "Camiseta Debug Mode", "Preta, antiodor e com caimento estruturado que não deforma no pescoço. Pra debugar produção sem parecer que virou a noite.", 9490L, 6990L, "P,M,G,GG", "Preto", 35, "/produtos/camiseta-debug-mode.jpg");
  produto(cats.get("Camisas"), "Camisa Passa-e-Usa", "Camisa social em tecido que não amassa e dispensa ferro: lavou, pendurou, vestiu. Stretch leve pra sentar 8h sem apertar.", 18990L, 14990L, "P,M,G,GG", "Azul,Branco,Vinho", 24, "/produtos/camisa-passa-e-usa.jpg");
  produto(cats.get("Camisas"), "Camisa Oxford Tech", "Oxford com elastano, respirabilidade e acabamento antiamarrotado. Arrumada pra reunião, confortável pro resto do dia.", 16990L, null, "P,M,G,GG", "Azul,Branco", 20, "/produtos/camisa-oxford-tech.jpg");
  produto(cats.get("Moletons"), "Moletom Deploy na Sexta", "Blusão tech com bolso interno pra celular e tecido que não pega bolinha. Conforto pra deploy de sexta sem estresse.", 19990L, 15990L, "P,M,G,GG", "Preto,Grafite", 22, "/produtos/moletom-deploy.jpg");
  produto(cats.get("Moletons"), "Moletom Canguru Bolso Tech", "Capuz estruturado, bolso canguru com compartimento oculto e felpa que regula a temperatura no ar-condicionado do escritório.", 21990L, 17490L, "P,M,G,GG", "Grafite,Preto", 26, "/produtos/moletom-canguru-tech.jpg");
  produto(cats.get("Calças"), "Calça Chino Stretch", "Chino com stretch 4 vias e bolso invisível pra carteira: senta, levanta, pedala, sem apertar e sem amassar.", 18990L, 14990L, "38,40,42,44", "Bege,Preto", 28, "/produtos/calca-chino-stretch.jpg");
  produto(cats.get("Calças"), "Calça Jeans Tech", "Jeans com elastano e tratamento que não desbota: o preto continua preto e o azul não perde a cor no uso diário.", 19990L, 15990L, "38,40,42,44", "Preto,Azul Escuro", 30, "/produtos/calca-jeans-tech.jpg");
  produto(cats.get("Jaquetas"), "Jaqueta Corta-Vento Impermeável", "Impermeável, leve e que dobra até caber na mochila. Chuva no caminho do escritório não cancela seu dia.", 24990L, 19990L, "P,M,G,GG", "Marrom,Preto", 16, "/produtos/jaqueta-corta-vento.jpg");
  produto(cats.get("Jaquetas"), "Jaqueta Couro Eco Repelente", "Visual de couro com repelência a água e forro leve. Presença de reunião importante, zero manutenção.", 32990L, 26490L, "P,M,G", "Preto", 12, "/produtos/jaqueta-couro-eco.jpg");
  produto(cats.get("Acessórios"), "Boné Dry-Fit Grafite", "Tecido dry-fit que seca rápido e não marca suor. Pra esconder o bad hair day da daily das 9h.", 6990L, 4990L, "Único", "Grafite,Preto", 50, "/produtos/bone-dry-fit.jpg");
   produtos.saveAll(pendentes);
  };
 }
 private void produto(Categoria categoria, String nome, String descricao, long preco,
   Long atacado, String tamanhos, String cores, int estoque, String imagemUrl) {
  Produto p = new Produto();
  p.setCategoria(categoria); p.setNome(nome); p.setDescricao(descricao);
  p.setPrecoCentavos(preco); p.setPrecoAtacadoCentavos(atacado);
  p.setTamanhos(tamanhos); p.setCores(cores); p.setEstoque(estoque);
  p.setAtivo(true); p.setImagemUrl(imagemUrl);
  pendentes.add(p);
 }
 private final List<Produto> pendentes = new ArrayList<>();
}
