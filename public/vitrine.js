const vitrine = document.getElementById("vitrine");
const filtroTipo = document.getElementById("filtro-tipo");
const filtroTamanho = document.getElementById("filtro-tamanho");

const carrinho = document.getElementById("carrinho");
const quantidadeCarrinho = document.getElementById("carrinho-quantidade");
const itensCarrinho = document.getElementById("carrinho-itens");
const totalCarrinho = document.getElementById("carrinho-total");
const avisoCarrinho = document.getElementById("carrinho-aviso");
const enviarCarrinho = document.getElementById("carrinho-enviar");

const whatsappDaPri = "554797536036";
const chaveCarrinho = "bazar-da-pri-carrinho";

const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL"
});

let pecas = [];
const idsCarrinho = lerCarrinho();

function lerCarrinho() {
  try {
    const salvos = JSON.parse(localStorage.getItem(chaveCarrinho) || "[]");
    return new Set(Array.isArray(salvos) ? salvos.map(String) : []);
  } catch {
    return new Set();
  }
}

function salvarCarrinho() {
  try {
    localStorage.setItem(chaveCarrinho, JSON.stringify([...idsCarrinho]));
  } catch {
    // O carrinho continua disponível enquanto esta página estiver aberta.
  }
}

function selecionarPecas() {
  return pecas.filter((peca) => idsCarrinho.has(String(peca.id)));
}

function calcularTotal(selecionadas) {
  const centavos = selecionadas.reduce(
    (total, peca) => total + Math.round(Number(peca.preco) * 100),
    0
  );

  return moeda.format(centavos / 100);
}

function atualizarCarrinho() {
  const selecionadas = selecionarPecas();

  quantidadeCarrinho.textContent = selecionadas.length;
  totalCarrinho.textContent = calcularTotal(selecionadas);
  enviarCarrinho.disabled = selecionadas.length === 0;
  itensCarrinho.replaceChildren();

  if (selecionadas.length === 0) {
    const vazio = document.createElement("li");
    vazio.textContent = "Seu carrinho está vazio.";
    itensCarrinho.append(vazio);
  }

  for (const peca of selecionadas) {
    const item = document.createElement("li");
    const descricao = document.createElement("span");
    descricao.textContent =
      `${peca.nome} · Tamanho ${peca.tamanho} · ${moeda.format(peca.preco)} `;

    const remover = document.createElement("button");
    remover.type = "button";
    remover.textContent = "Remover";
    remover.setAttribute("aria-label", `Remover ${peca.nome} do carrinho`);

    remover.addEventListener("click", () => {
      idsCarrinho.delete(String(peca.id));
      salvarCarrinho();
      atualizarCarrinho();
      avisoCarrinho.textContent = `${peca.nome} saiu do carrinho.`;
    });

    const foto = document.createElement("img");
    foto.src = peca.foto;
    foto.alt = "";
    foto.loading = "lazy";
    foto.className = "carrinho-foto";

    const resumo = document.createElement("div");
    resumo.className = "carrinho-peca";
    resumo.append(foto, descricao);

    item.append(resumo, remover);
    itensCarrinho.append(item);
  }

  for (const botao of vitrine.querySelectorAll("[data-peca-id]")) {
    const adicionada = idsCarrinho.has(botao.dataset.pecaId);
    botao.disabled = adicionada;
    botao.textContent = adicionada ? "NO CARRINHO" : "ADICIONAR AO CARRINHO";
  }
}

function preencherOpcoes(campo, valores) {
  const opcoes = [...new Set(valores)].sort((a, b) =>
    a.localeCompare(b, "pt-BR", { numeric: true })
  );

  for (const opcao of opcoes) {
    campo.add(new Option(opcao, opcao));
  }
}

function criarGaleria(peca) {
  let fotos = peca.fotos;

  // O banco pode entregar a lista de fotos como texto.
  if (typeof fotos === "string") {
    try {
      fotos = JSON.parse(fotos);
    } catch {
      fotos = [];
    }
  }

  fotos = Array.isArray(fotos)
    ? fotos.filter((url) => typeof url === "string" && url.trim())
    : [];

  // Peças cadastradas antes da galeria continuam usando a foto de capa.
  if (fotos.length === 0 && peca.foto) fotos = [peca.foto];

  const galeria = document.createElement("div");
  galeria.className = "carrossel-peca";

  if (fotos.length === 0) return galeria;

  const imagem = document.createElement("img");
  imagem.className = "foto-peca";
  imagem.loading = "lazy";
  imagem.src = fotos[0];
  imagem.alt = peca.nome;
  galeria.append(imagem);

  if (fotos.length === 1) return galeria;

  const controles = document.createElement("div");
  controles.className = "carrossel-controles";

  const anterior = document.createElement("button");
  anterior.type = "button";
  anterior.textContent = "‹";
  anterior.setAttribute("aria-label", `Foto anterior de ${peca.nome}`);

  const proxima = document.createElement("button");
  proxima.type = "button";
  proxima.textContent = "›";
  proxima.setAttribute("aria-label", `Próxima foto de ${peca.nome}`);

  const contador = document.createElement("span");
  contador.setAttribute("aria-live", "polite");

  let indice = 0;

  function mostrarFoto() {
    imagem.src = fotos[indice];
    imagem.alt = `${peca.nome} — foto ${indice + 1} de ${fotos.length}`;
    contador.textContent = `${indice + 1} de ${fotos.length}`;
  }

  anterior.addEventListener("click", () => {
    indice = (indice - 1 + fotos.length) % fotos.length;
    mostrarFoto();
  });

  proxima.addEventListener("click", () => {
    indice = (indice + 1) % fotos.length;
    mostrarFoto();
  });

  controles.append(anterior, contador, proxima);
  galeria.append(controles);
  mostrarFoto();

  return galeria;
}

function abrirDetalhes(peca) {
  const janela = document.getElementById("detalhes-peca");
  const descricao = document.getElementById("detalhe-descricao");

  document.getElementById("detalhe-nome").textContent = peca.nome;
  document.getElementById("detalhe-tamanho").textContent = `Tamanho ${peca.tamanho}`;
  document.getElementById("detalhe-preco").textContent = moeda.format(peca.preco);

  document.getElementById("detalhe-galeria")
    .replaceChildren(criarGaleria(peca));

  descricao.textContent = typeof peca.descricao === "string"
    ? peca.descricao.trim()
    : "";
  descricao.hidden = !descricao.textContent;

  janela.showModal();
}

function mostrarPecas() {
  vitrine.replaceChildren();

  if (pecas.length === 0) {
    vitrine.textContent = "Ainda não há peças cadastradas.";
    return;
  }

  const filtradas = pecas.filter((peca) => {
    const tipoCombina = !filtroTipo.value || peca.tipo === filtroTipo.value;
    const tamanhoCombina =
      !filtroTamanho.value || peca.tamanho === filtroTamanho.value;

    return tipoCombina && tamanhoCombina;
  });

  if (filtradas.length === 0) {
    vitrine.textContent = "Nenhuma peça encontrada com esses filtros.";
    return;
  }

  for (const peca of filtradas) {
    const cartao = document.createElement("article");

    const galeria = criarGaleria(peca);

    const nome = document.createElement("h3");
    nome.textContent = peca.nome;

    const verDetalhes = document.createElement("button");
    verDetalhes.type = "button";
    verDetalhes.className = "abrir-detalhes";
    verDetalhes.textContent = "Mais informações";
    verDetalhes.setAttribute("aria-label", `Mais informações sobre ${peca.nome}`);
    verDetalhes.setAttribute("aria-haspopup", "dialog");
    verDetalhes.addEventListener("click", () => abrirDetalhes(peca));

    const tamanho = document.createElement("p");
    tamanho.textContent = `Tamanho ${peca.tamanho}`;

    const preco = document.createElement("p");
    preco.textContent = moeda.format(peca.preco);

    const adicionar = document.createElement("button");
    adicionar.type = "button";
    adicionar.className = "botao-whatsapp";
    adicionar.dataset.pecaId = String(peca.id);

    adicionar.addEventListener("click", () => {
      idsCarrinho.add(String(peca.id));
      salvarCarrinho();
      atualizarCarrinho();
      avisoCarrinho.textContent = `${peca.nome} entrou no carrinho.`;
    });

    cartao.append(galeria, nome, tamanho);

    const campos = [
      ["Marca", peca.marca],
      ["Estado de uso", peca.estado_uso]
    ];

    for (const [rotulo, valor] of campos) {
      if (!valor) continue;

      const linha = document.createElement("p");
      linha.textContent = `${rotulo}: ${valor}`;
      cartao.append(linha);
    }

    cartao.append(preco, verDetalhes, adicionar);
    vitrine.append(cartao);
  }
}

async function buscarPecas() {
  const resposta = await fetch("/api/pecas", { cache: "no-store" });

  if (!resposta.ok) {
    throw new Error(`A API respondeu com HTTP ${resposta.status}.`);
  }

  return resposta.json();
}

function removerIndisponiveis() {
  const idsDisponiveis = new Set(pecas.map((peca) => String(peca.id)));
  let houveMudanca = false;

  for (const id of idsCarrinho) {
    if (!idsDisponiveis.has(id)) {
      idsCarrinho.delete(id);
      houveMudanca = true;
    }
  }

  if (houveMudanca) salvarCarrinho();

  return houveMudanca;
}

async function enviarParaPri() {
  enviarCarrinho.disabled = true;

  try {
    pecas = await buscarPecas();

    if (removerIndisponiveis()) {
      mostrarPecas();
      avisoCarrinho.textContent = "Uma peça saiu da vitrine. Confira o carrinho antes de enviar.";
      return;
    }

    const selecionadas = selecionarPecas();

    if (selecionadas.length === 0) return;

    const linhas = selecionadas.map(
      (peca) => `• ${peca.nome} — Tamanho ${peca.tamanho} — ${moeda.format(peca.preco)}`
    );

    const mensagem = [
      "Oi, Pri! Tenho interesse nestas peças:",
      ...linhas,
      "",
      `Total: ${calcularTotal(selecionadas)}`,
      "Podemos combinar o pagamento e a entrega?"
    ].join("\n");

    window.location.href =
      `https://wa.me/${whatsappDaPri}?text=${encodeURIComponent(mensagem)}`;
  } catch {
    avisoCarrinho.textContent = "Não foi possível conferir as peças. Tente novamente.";
  } finally {
    atualizarCarrinho();
  }
}

async function carregarVitrine() {
  try {
    pecas = await buscarPecas();
    removerIndisponiveis();

    preencherOpcoes(filtroTipo, pecas.map((peca) => peca.tipo));
    preencherOpcoes(filtroTamanho, pecas.map((peca) => peca.tamanho));

    function atualizarVitrine() {
      mostrarPecas();
      atualizarCarrinho();
    }

    filtroTipo.addEventListener("change", atualizarVitrine);
    filtroTamanho.addEventListener("change", atualizarVitrine);
    enviarCarrinho.addEventListener("click", enviarParaPri);

    atualizarVitrine();
    carrinho.hidden = false;
  } catch (erro) {
    console.error("Erro na vitrine:", erro);
    vitrine.textContent = "Não foi possível carregar as peças.";
  }
}

carregarVitrine();