// Lê PDF no próprio aparelho com o pdf.js da Mozilla (Apache-2.0), guardado em js/vendor/pdfjs.
// Devolve as linhas de texto de cada página, na ordem. Nada sai do aparelho.
const BASE = new URL("./vendor/pdfjs/", import.meta.url);
let lib, workerUrl, tentativa = 0;

// O worker é baixado uma vez e guardado na memória da página (blob). Assim, depois de pronto,
// funciona sem internet. Se a internet cair no meio, nada fica "quebrado": a próxima tentativa baixa de novo.
export async function carregar() {
  if (lib) return lib;
  try {
    const m = await import(new URL("pdf.min.mjs" + (tentativa ? "?t=" + tentativa : ""), BASE).href);
    if (!workerUrl) {
      const src = new URL("pdf.worker.min.mjs", BASE);
      if (src.protocol === "file:") workerUrl = src.href; // testes no node
      else {
        const r = await fetch(src);
        if (!r.ok) throw new Error("worker " + r.status);
        workerUrl = URL.createObjectURL(new Blob([await r.text()], { type: "text/javascript" }));
      }
    }
    m.GlobalWorkerOptions.workerSrc = workerUrl;
    lib = m;
    return lib;
  } catch (e) {
    tentativa++;
    const x = new Error("o leitor de PDF não carregou");
    x.name = "LeitorException";
    throw x;
  }
}

export async function linhasDoPDF(dados, senha) {
  const pdfjs = await carregar();
  const doc = await pdfjs.getDocument({ data: dados, password: senha || undefined, isEvalSupported: false }).promise;
  const linhas = [];
  for (let p = 1; p <= doc.numPages; p++) {
    if (p > 1) linhas.push({ y: 0, itens: [{ s: "<<PAGINA>>", x: 0, y: 0 }] });
    const pag = await doc.getPage(p);
    const tc = await pag.getTextContent();
    const itens = tc.items.filter(i => i.str && i.str.trim()).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5] }));
    itens.sort((a, b) => b.y - a.y || a.x - b.x);
    let atual = null;
    for (const it of itens) {
      if (!atual || Math.abs(atual.y - it.y) > 3) { atual = { y: it.y, itens: [] }; linhas.push(atual); }
      atual.itens.push(it);
    }
  }
  await doc.destroy();
  return linhas.map(l => l.itens.sort((a, b) => a.x - b.x).map(i => i.s).join(" ").replace(/\s+/g, " ").trim());
}

if (typeof window !== "undefined") {
  window.LinhasDoPDF = linhasDoPDF;
  // deixa o leitor pronto na memória (a capa chama isso sozinha uns segundos depois de abrir)
  window.PrecarregarPDF = () => carregar().then(() => true, () => false);
  window.dispatchEvent(new Event("leitor-pdf"));
}
