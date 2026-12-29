// Dados de exemplo iguais ao seed do backend.
// Usados só quando a API não responde (ex.: front rodando sozinho pra demonstração).
import type { Catalogo, PedidoAdmin, StatusPedido } from './api'

export const catalogoExemplo: Catalogo = {
  "loja": {
    "nome": "DEVMODE",
    "whatsapp": "5561999999999",
    "instagram": "@devmode.loja"
  },
  "categorias": [
    {
      "id": 1,
      "nome": "Camisetas"
    },
    {
      "id": 2,
      "nome": "Camisas"
    },
    {
      "id": 3,
      "nome": "Moletons"
    },
    {
      "id": 4,
      "nome": "Calças"
    },
    {
      "id": 5,
      "nome": "Jaquetas"
    },
    {
      "id": 6,
      "nome": "Acessórios"
    }
  ],
  "produtos": [
    {
      "id": 1,
      "nome": "Camiseta Antiodor NullPointer",
      "descricao": "Malha tech com tratamento antiodor e antissuor: você codando o dia inteiro, a camiseta sem entregar nada. Não desbota e seca rápido.",
      "precoCentavos": 8990,
      "precoAtacadoCentavos": 6490,
      "categoriaId": 1,
      "categoria": "Camisetas",
      "tamanhos": "P,M,G,GG",
      "cores": "Preto,Grafite",
      "estoque": 40,
      "ativo": true,
      "imagemUrl": "/produtos/camiseta-antiodor-preta.jpg"
    },
    {
      "id": 2,
      "nome": "Camiseta Não Amassa Branca",
      "descricao": "Tecido tecnológico que não amassa: tirou da mochila, vestiu, entrou na call. Branca que continua branca lavagem após lavagem.",
      "precoCentavos": 7990,
      "precoAtacadoCentavos": 5990,
      "categoriaId": 1,
      "categoria": "Camisetas",
      "tamanhos": "P,M,G,GG",
      "cores": "Branco,Preto",
      "estoque": 45,
      "ativo": true,
      "imagemUrl": "/produtos/camiseta-nao-amassa-branca.jpg"
    },
    {
      "id": 3,
      "nome": "Camiseta Debug Mode",
      "descricao": "Preta, antiodor e com caimento estruturado que não deforma no pescoço. Pra debugar produção sem parecer que virou a noite.",
      "precoCentavos": 9490,
      "precoAtacadoCentavos": 6990,
      "categoriaId": 1,
      "categoria": "Camisetas",
      "tamanhos": "P,M,G,GG",
      "cores": "Preto",
      "estoque": 35,
      "ativo": true,
      "imagemUrl": "/produtos/camiseta-debug-mode.jpg"
    },
    {
      "id": 4,
      "nome": "Camisa Passa-e-Usa",
      "descricao": "Camisa social em tecido que não amassa e dispensa ferro: lavou, pendurou, vestiu. Stretch leve pra sentar 8h sem apertar.",
      "precoCentavos": 18990,
      "precoAtacadoCentavos": 14990,
      "categoriaId": 2,
      "categoria": "Camisas",
      "tamanhos": "P,M,G,GG",
      "cores": "Azul,Branco,Vinho",
      "estoque": 24,
      "ativo": true,
      "imagemUrl": "/produtos/camisa-passa-e-usa.jpg"
    },
    {
      "id": 5,
      "nome": "Camisa Oxford Tech",
      "descricao": "Oxford com elastano, respirabilidade e acabamento antiamarrotado. Arrumada pra reunião, confortável pro resto do dia.",
      "precoCentavos": 16990,
      "precoAtacadoCentavos": null,
      "categoriaId": 2,
      "categoria": "Camisas",
      "tamanhos": "P,M,G,GG",
      "cores": "Azul,Branco",
      "estoque": 20,
      "ativo": true,
      "imagemUrl": "/produtos/camisa-oxford-tech.jpg"
    },
    {
      "id": 6,
      "nome": "Moletom Deploy na Sexta",
      "descricao": "Blusão tech com bolso interno pra celular e tecido que não pega bolinha. Conforto pra deploy de sexta sem estresse.",
      "precoCentavos": 19990,
      "precoAtacadoCentavos": 15990,
      "categoriaId": 3,
      "categoria": "Moletons",
      "tamanhos": "P,M,G,GG",
      "cores": "Preto,Grafite",
      "estoque": 22,
      "ativo": true,
      "imagemUrl": "/produtos/moletom-deploy.jpg"
    },
    {
      "id": 7,
      "nome": "Moletom Canguru Bolso Tech",
      "descricao": "Capuz estruturado, bolso canguru com compartimento oculto e felpa que regula a temperatura no ar-condicionado do escritório.",
      "precoCentavos": 21990,
      "precoAtacadoCentavos": 17490,
      "categoriaId": 3,
      "categoria": "Moletons",
      "tamanhos": "P,M,G,GG",
      "cores": "Grafite,Preto",
      "estoque": 26,
      "ativo": true,
      "imagemUrl": "/produtos/moletom-canguru-tech.jpg"
    },
    {
      "id": 8,
      "nome": "Calça Chino Stretch",
      "descricao": "Chino com stretch 4 vias e bolso invisível pra carteira: senta, levanta, pedala, sem apertar e sem amassar.",
      "precoCentavos": 18990,
      "precoAtacadoCentavos": 14990,
      "categoriaId": 4,
      "categoria": "Calças",
      "tamanhos": "38,40,42,44",
      "cores": "Bege,Preto",
      "estoque": 28,
      "ativo": true,
      "imagemUrl": "/produtos/calca-chino-stretch.jpg"
    },
    {
      "id": 9,
      "nome": "Calça Jeans Tech",
      "descricao": "Jeans com elastano e tratamento que não desbota: o preto continua preto e o azul não perde a cor no uso diário.",
      "precoCentavos": 19990,
      "precoAtacadoCentavos": 15990,
      "categoriaId": 4,
      "categoria": "Calças",
      "tamanhos": "38,40,42,44",
      "cores": "Preto,Azul Escuro",
      "estoque": 30,
      "ativo": true,
      "imagemUrl": "/produtos/calca-jeans-tech.jpg"
    },
    {
      "id": 10,
      "nome": "Jaqueta Corta-Vento Impermeável",
      "descricao": "Impermeável, leve e que dobra até caber na mochila. Chuva no caminho do escritório não cancela seu dia.",
      "precoCentavos": 24990,
      "precoAtacadoCentavos": 19990,
      "categoriaId": 5,
      "categoria": "Jaquetas",
      "tamanhos": "P,M,G,GG",
      "cores": "Marrom,Preto",
      "estoque": 16,
      "ativo": true,
      "imagemUrl": "/produtos/jaqueta-corta-vento.jpg"
    },
    {
      "id": 11,
      "nome": "Jaqueta Couro Eco Repelente",
      "descricao": "Visual de couro com repelência a água e forro leve. Presença de reunião importante, zero manutenção.",
      "precoCentavos": 32990,
      "precoAtacadoCentavos": 26490,
      "categoriaId": 5,
      "categoria": "Jaquetas",
      "tamanhos": "P,M,G",
      "cores": "Preto",
      "estoque": 12,
      "ativo": true,
      "imagemUrl": "/produtos/jaqueta-couro-eco.jpg"
    },
    {
      "id": 12,
      "nome": "Boné Dry-Fit Grafite",
      "descricao": "Tecido dry-fit que seca rápido e não marca suor. Pra esconder o bad hair day da daily das 9h.",
      "precoCentavos": 6990,
      "precoAtacadoCentavos": 4990,
      "categoriaId": 6,
      "categoria": "Acessórios",
      "tamanhos": "Único",
      "cores": "Grafite,Preto",
      "estoque": 50,
      "ativo": true,
      "imagemUrl": "/produtos/bone-dry-fit.jpg"
    }
  ]
}

/* Pedidos de DEMONSTRAÇÃO pro painel offline: clientes fictícios e datas
   relativas a hoje, só pra ver faturamento/demandas funcionando sem backend.
   Com a API no ar, o painel mostra os pedidos reais do banco. */

export function pedidosExemplo(): PedidoAdmin[] {
  const p = (id: number) => catalogoExemplo.produtos.find((x) => x.id === id)!
  const diasAtras = (dias: number, hora: number) => {
    const d = new Date()
    d.setDate(d.getDate() - dias)
    d.setHours(hora, 15, 0, 0)
    return d.toISOString()
  }
  const item = (id: number, tamanho: string, cor: string, quantidade: number, atacado = false) => ({
    produtoId: id,
    nome: p(id).nome,
    tamanho,
    cor,
    quantidade,
    precoCentavosUnitario:
      atacado && p(id).precoAtacadoCentavos != null ? p(id).precoAtacadoCentavos! : p(id).precoCentavos,
  })
  const pedido = (
    id: number, clienteNome: string, clienteEmail: string, status: StatusPedido,
    criadoEm: string, itens: ReturnType<typeof item>[],
  ): PedidoAdmin => ({
    id, clienteNome, clienteEmail, status, criadoEm, itens,
    totalCentavos: itens.reduce((s, i) => s + i.precoCentavosUnitario * i.quantidade, 0),
  })
  return [
    pedido(104, 'Marina Duarte (demo)', 'marina@exemplo.com', 'NOVO', diasAtras(0, 10),
      [item(1, 'M', 'Preto', 2), item(12, 'Único', 'Grafite', 1)]),
    pedido(103, 'Rafael Pinto (demo)', 'rafael@exemplo.com', 'CONFIRMADO', diasAtras(1, 16),
      [item(6, 'G', 'Preto', 1)]),
    pedido(102, 'Equipe Dev (demo)', 'equipe@exemplo.com', 'ENVIADO', diasAtras(3, 11),
      [item(1, 'M', 'Preto', 6, true), item(3, 'G', 'Preto', 2, true)]),
    pedido(101, 'Camila Reis (demo)', 'camila@exemplo.com', 'ENTREGUE', diasAtras(6, 14),
      [item(4, 'M', 'Azul', 1), item(8, '42', 'Preto', 1)]),
    pedido(100, 'João Melo (demo)', 'joao@exemplo.com', 'CANCELADO', diasAtras(9, 9),
      [item(10, 'G', 'Preto', 1)]),
    pedido(99, 'Beatriz Lima (demo)', 'bia@exemplo.com', 'ENTREGUE', diasAtras(18, 15),
      [item(7, 'M', 'Grafite', 1), item(2, 'P', 'Branco', 2)]),
  ]
}
