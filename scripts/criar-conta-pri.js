const { randomBytes, scryptSync } = require("node:crypto");
const banco = require("../src/banco");

async function criarConta() {
  try {
    const email = (process.env.PRI_EMAIL || "").trim().toLowerCase();
    const senha = process.env.PRI_SENHA || "";

    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Informe um e-mail válido.");
    }

    if (senha.length < 12 || senha.length > 128) {
      throw new Error("Use uma senha de 12 a 128 caracteres.");
    }

    const sal = randomBytes(16).toString("hex");
    const hash = scryptSync(senha, sal, 64).toString("hex");

    await banco.execute(
      "INSERT INTO conta_painel (id, email, senha_hash) VALUES (1, ?, ?)",
      [email, `${sal}:${hash}`]
    );

    console.log("Conta da Pri cadastrada.");
  } catch (erro) {
    if (erro.code === "ER_DUP_ENTRY") {
      console.error("A conta da Pri já está cadastrada.");
    } else {
      console.error("Não foi possível criar a conta.", erro.code || erro.message);
    }

    process.exitCode = 1;
  } finally {
    await banco.end();
  }
}

criarConta();