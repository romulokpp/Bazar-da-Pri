const multer = require("multer");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { mkdir, writeFile, unlink } = require("node:fs/promises");

const pastaFotos = path.join(__dirname, "..", "fotos");
const maximoFotos = 5;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 12 * 1024 * 1024,
    files: maximoFotos,
    fields: 5,
    fieldSize: 1024
  }
}).array("foto", maximoFotos);

function receberFoto(req, res, next) {
  upload(req, res, (erro) => {
    if (!erro) {
      req.file = req.files[0];
      return next();
    }

    if (!(erro instanceof multer.MulterError)) return next(erro);

    if (erro.code === "LIMIT_FILE_SIZE") {
      req.session.aviso = "Cada foto pode ter até 12 MB.";
    } else if (
      erro.code === "LIMIT_FILE_COUNT" ||
      erro.code === "LIMIT_UNEXPECTED_FILE"
    ) {
      req.session.aviso = `Selecione até ${maximoFotos} fotos por peça.`;
    } else {
      req.session.aviso = "Não foi possível receber as fotos. Tente novamente.";
    }

    res.redirect(303, "/painel");
  });
}

function extensaoDaFoto(buffer) {
  if (!Buffer.isBuffer(buffer)) return null;

  if (buffer.subarray(0, 3).toString("hex") === "ffd8ff") {
    return "jpg";
  }

  if (buffer.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") {
    return "png";
  }

  if (
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }

  return null;
}

async function removerFotos(caminhos) {
  for (const caminho of caminhos) {
    if (!/^\/fotos\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(caminho)) {
      continue;
    }

    try {
      await unlink(path.join(pastaFotos, path.basename(caminho)));
    } catch (erro) {
      if (erro.code !== "ENOENT") {
        console.error("Erro ao remover a foto:", erro.code);
      }
    }
  }
}

async function salvarFoto(buffer) {
  const extensao = extensaoDaFoto(buffer);
  if (!extensao) return null;

  const nome = `${randomUUID()}.${extensao}`;
  const caminho = `/fotos/${nome}`;

  await mkdir(pastaFotos, { recursive: true });

  try {
    await writeFile(path.join(pastaFotos, nome), buffer, { flag: "wx" });
  } catch (erro) {
    if (erro.code !== "EEXIST") await removerFotos([caminho]);
    throw erro;
  }

  return caminho;
}

async function salvarFotos(arquivos = []) {
  if (
    arquivos.length === 0 ||
    arquivos.length > maximoFotos ||
    arquivos.some((arquivo) => !extensaoDaFoto(arquivo.buffer))
  ) {
    return null;
  }

  const caminhos = [];

  try {
    for (const arquivo of arquivos) {
      caminhos.push(await salvarFoto(arquivo.buffer));
    }

    return caminhos;
  } catch (erro) {
    await removerFotos(caminhos);
    throw erro;
  }
}

module.exports = {
  pastaFotos,
  receberFoto,
  salvarFoto,
  salvarFotos,
  removerFotos
};