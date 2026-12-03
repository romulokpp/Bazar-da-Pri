const campo = document.getElementById("fotos-peca");
const previa = document.getElementById("previa-fotos");
const foto = document.getElementById("previa-foto");
const contador = document.getElementById("previa-contador");
const anterior = document.getElementById("previa-anterior");
const proxima = document.getElementById("previa-proxima");

let imagens = [];
let indice = 0;

function mostrarFoto() {
  previa.hidden = imagens.length === 0;

  if (!imagens.length) {
    foto.removeAttribute("src");
    return;
  }

  foto.src = imagens[indice];
  foto.alt = `Prévia da foto ${indice + 1} de ${imagens.length}`;
  contador.textContent = `${indice + 1} de ${imagens.length}`;
  anterior.disabled = imagens.length < 2;
  proxima.disabled = imagens.length < 2;
}

campo.addEventListener("change", () => {
  imagens.forEach((url) => URL.revokeObjectURL(url));

  const arquivos = Array.from(campo.files);
  const muitasFotos = arquivos.length > 5;

  campo.setCustomValidity(muitasFotos ? "Escolha até 5 fotos por peça." : "");

  imagens = muitasFotos
    ? []
    : arquivos.map((arquivo) => URL.createObjectURL(arquivo));

  indice = 0;
  mostrarFoto();

  if (muitasFotos) campo.reportValidity();
});

function navegar(direcao) {
  if (imagens.length < 2) return;

  indice = (indice + direcao + imagens.length) % imagens.length;
  mostrarFoto();
}

anterior.addEventListener("click", () => navegar(-1));
proxima.addEventListener("click", () => navegar(1));