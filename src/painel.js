const express = require("express");
const session = require("express-session");
const { rateLimit } = require("express-rate-limit");
const { randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");
const { readFile } = require("node:fs/promises");
const path = require("node:path");

const banco = require("./banco");
const { receberFoto, salvarFotos, removerFotos } = require("./fotos");

const painel = express.Router();
const calcularHash = promisify(scrypt);

const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL"
});

painel.use(express.urlencoded({ extended: false, limit: "8kb" }));

painel.use(session({
  name: "bazar.painel",
  secret: process.env.SESSAO_SEGREDO || randomBytes(32).toString("hex"),
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "strict",
    maxAge: 60 * 60 * 1000
  }
}));

const limitarTentativas = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  message: "Muitas tentativas de login. Aguarde alguns minutos e tente de novo."
});

function gerarToken() {
  return randomBytes(32).toString("hex");
}

function conferirToken(req, res, next) {
  const enviado = req.body?._csrf;
  const esperado = req.session.csrf;

  if (
    typeof enviado !== "string" ||
    !/^[a-f0-9]{64}$/.test(enviado) ||
    !esperado ||
    !timingSafeEqual(Buffer.from(enviado), Buffer.from(esperado))
  ) {
    return res.status(403).send("Reabra a página do painel e tente novamente.");
  }

  next();
}

function exigirLogin(req, res, next) {
  if (!req.session.pri) {
    return res.redirect("/painel/login");
  }

  next();
}

function escaparHtml(texto) {
  const entidades = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  };

  return String(texto).replace(/[&<>"']/g, (caractere) => entidades[caractere]);
}

async function mostrarLogin(req, res, aviso = "", status = 200) {
  req.session.csrf ??= gerarToken();

  const html = await readFile(path.join(__dirname, "..", "views", "login.html"), "utf8");

  res.status(status)
    .set("Cache-Control", "no-store")
    .send(
      html
        .replace("{{csrf}}", req.session.csrf)
        .replace("{{aviso}}", () => escaparHtml(aviso))
    );
}

painel.get("/login", async (req, res) => {
  if (req.session.pri) return res.redirect("/painel");

  await mostrarLogin(req, res);
});

painel.post("/entrar", conferirToken, limitarTentativas, async (req, res, next) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const senha = String(req.body.senha || "");

  if (!email || email.length > 254 || senha.length < 12 || senha.length > 128) {
    return mostrarLogin(req, res, "Confira o e-mail e a senha.", 401);
  }

  const [contas] = await banco.execute(
    "SELECT email, senha_hash FROM conta_painel WHERE id = 1"
  );

  const conta = contas[0];

  if (!conta) {
    return mostrarLogin(req, res, "Confira o e-mail e a senha.", 401);
  }

  const [sal, hashGuardado] = conta.senha_hash.split(":");
  const hashDigitado = await calcularHash(senha, sal, 64);
  const hashEsperado = Buffer.from(hashGuardado, "hex");

  if (
    hashEsperado.length !== hashDigitado.length ||
    !timingSafeEqual(hashDigitado, hashEsperado) ||
    email !== conta.email
  ) {
    return mostrarLogin(req, res, "Confira o e-mail e a senha.", 401);
  }

  req.session.regenerate((erro) => {
    if (erro) return next(erro);

    req.session.pri = true;
    req.session.csrf = gerarToken();

    req.session.save((erroAoSalvar) => {
      if (erroAoSalvar) return next(erroAoSalvar);

      res.redirect(303, "/painel");
    });
  });
});

painel.get("/", exigirLogin, async (req, res) => {
  const [pecas] = await banco.query(
    "SELECT id, nome, tamanho, preco, foto FROM pecas ORDER BY id DESC"
  );

  const lista = pecas.map((peca) => `
    <li class="painel-peca">
      <img
        class="painel-foto"
        src="${escaparHtml(peca.foto)}"
        alt=""
        width="56"
        height="56"
        loading="lazy"
      >

      <div>
        <strong>${escaparHtml(peca.nome)}</strong>
        <span> · Tamanho ${escaparHtml(peca.tamanho)} · ${moeda.format(peca.preco)}</span>
      </div>

      <form method="post" action="/painel/remover"
            onsubmit="return confirm('Remover esta peça da vitrine?')">
        <input type="hidden" name="_csrf" value="${req.session.csrf}">
        <input type="hidden" name="id" value="${escaparHtml(peca.id)}">
        <button type="submit" aria-label="Remover ${escaparHtml(peca.nome)}">
          Remover
        </button>
      </form>
    </li>
  `).join("");

  const aviso = req.session.aviso || "";
  delete req.session.aviso;

  const html = await readFile(path.join(__dirname, "..", "views", "painel.html"), "utf8");

  res.set("Cache-Control", "no-store").send(
    html
      .replaceAll("{{csrf}}", req.session.csrf)
      .replace("{{aviso}}", () => escaparHtml(aviso))
      .replace("{{lista}}", () => lista || "<li>Nenhuma peça cadastrada.</li>")
  );
});

painel.post("/cadastrar", exigirLogin, receberFoto, conferirToken, async (req, res) => {
  const ler = (campo) =>
    typeof req.body?.[campo] === "string" ? req.body[campo].trim() : "";

  const nome = ler("nome");
  const tipo = ler("tipo");
  const tamanho = ler("tamanho").toUpperCase();
  const preco = ler("preco").replace(",", ".");
  const descricao = ler("descricao");
  const marca = ler("marca");
  const estadoUso = ler("estado_uso");

  if (marca.length > 100 || estadoUso.length > 60) {
    req.session.aviso = "A marca pode ter até 100 caracteres e o estado de uso até 60.";
    return res.redirect(303, "/painel");
  }


  if (
    !nome || nome.length > 120 ||
    !tipo || tipo.length > 60 ||
    !tamanho || tamanho.length > 20 ||
    !/^\d{1,8}(\.\d{1,2})?$/.test(preco)
  ) {
    req.session.aviso = "Confira o nome, o tipo, o tamanho e o preço.";
    return res.redirect(303, "/painel");
  }

  try {
    const fotos = await salvarFotos(req.files);

    if (!fotos) {
      req.session.aviso = "Selecione de 1 a 5 fotos em JPG, PNG ou WebP.";
      return res.redirect(303, "/painel");
    }

    try {
      await banco.execute(
        `INSERT INTO pecas (nome, tipo, tamanho, preco, foto, fotos, descricao, marca, estado_uso)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          nome,
          tipo,
          tamanho,
          preco,
          fotos[0],
          JSON.stringify(fotos),
          descricao || null,
          marca || null,
          estadoUso || null
        ]
      );
    } catch (erro) {
      if (erro.sqlState) await removerFotos(fotos);
      throw erro;
    }

    const unidade = fotos.length === 1 ? "foto" : "fotos";
    req.session.aviso = `Peça cadastrada com ${fotos.length} ${unidade}.`;
  } catch (erro) {
    console.error("Erro ao cadastrar a peça:", erro.code || erro.message);
    req.session.aviso = "Não foi possível salvar a peça. Tente novamente.";
  }

  res.redirect(303, "/painel");
});

painel.post("/remover", exigirLogin, conferirToken, async (req, res) => {
  const id = req.body.id;

  if (
    typeof id !== "string" ||
    !/^[1-9]\d{0,19}$/.test(id) ||
    BigInt(id) > 18446744073709551615n
  ) {
    req.session.aviso = "Peça inválida.";
    return res.redirect(303, "/painel");
  }

  const [resultado] = await banco.execute(
    "DELETE FROM pecas WHERE id = CAST(? AS UNSIGNED)",
    [id]
  );

  req.session.aviso = resultado.affectedRows
    ? "Peça removida da vitrine."
    : "Essa peça já saiu da vitrine.";

  res.redirect(303, "/painel");
});

painel.post("/sair", exigirLogin, conferirToken, (req, res, next) => {
  req.session.destroy((erro) => {
    if (erro) return next(erro);

    res.clearCookie("bazar.painel");
    res.redirect(303, "/painel/login");
  });
});

painel.get("/previa-fotos.js", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "previa-fotos.js"));
});

module.exports = painel;