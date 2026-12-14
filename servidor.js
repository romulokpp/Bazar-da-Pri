const express = require("express");
const path = require("node:path");
const banco = require("./src/banco");

const app = express();

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.get("/style.css", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "style.css"));
});

app.get("/vitrine.js", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "vitrine.js"));
});

app.get("/api/pecas", async (req, res) => {
  try {
    const [pecas] = await banco.query(
      "SELECT id, nome, tipo, tamanho, preco, foto, fotos, descricao, marca, estado_uso FROM pecas ORDER BY id DESC"
    );

    res.json(pecas);
  } catch (erro) {
    console.error("Erro do MySQL:", erro.code, erro.message);
    res.status(500).json({ erro: "Não foi possível consultar as peças." });
  }
});

app.use("/painel", require("./src/painel"));

const { pastaFotos } = require("./src/fotos");

app.use("/fotos", express.static(pastaFotos, {
  index: false,
  dotfiles: "deny",
  setHeaders: (res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
  }
}));

app.listen(3001, "127.0.0.1").on("listening", () => {
  console.log("Bazar da Pri rodando em http://127.0.0.1:3001");
});