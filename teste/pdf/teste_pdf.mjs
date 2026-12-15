// node teste/pdf/teste_pdf.mjs [arquivo.pdf]  — sem arquivo, gera a fatura fictícia e confere.
// Com arquivo real, mostra só o resumo (quantas compras, total, meses) e não imprime as linhas.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { execFileSync, spawn } from "node:child_process";
import path from "node:path";
import { pathToFileURL } from "node:url";
const require = createRequire(import.meta.url);
const Nucleo = require("../../js/nucleo.js");
const { linhasDoPDF } = await import(pathToFileURL(path.resolve("js/pdf.mjs")).href);
let arq = process.argv[2];
if (!arq) {
  arq = path.resolve("teste/pdf/fatura_ficticia.pdf");
  const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
  execFileSync(chrome, ["--headless=new", "--no-pdf-header-footer", `--print-to-pdf=${arq}`, pathToFileURL(path.resolve("teste/pdf/fatura_ficticia.html")).href], { stdio: "ignore" });
}
const linhas = await linhasDoPDF(new Uint8Array(readFileSync(arq)));
const r = Nucleo.lerFaturaPDF(path.basename(arq), linhas);
const total = r.lancamentos.reduce((s, l) => s + l.valor, 0);
const meses = [...new Set(r.lancamentos.map(l => l.data.toISOString().slice(0, 7)))];
console.log("linhas de texto:", linhas.length, "| compras:", r.lancamentos.length, "| total:", total.toFixed(2), "| meses:", meses.join(", "));
if (!process.argv[2]) {
  console.log(r.lancamentos.map(l => l.data.toISOString().slice(0, 10) + " " + l.desc + " " + l.valor.toFixed(2)).join("\n"));
  const ok = r.lancamentos.length === 9 && Math.abs(total - (-2100 + 45.9 + 129.9 + 44.9 + 389.9 + 27.9 + 0.98 + 1023.4 - 23.4)) < 0.01
    && r.lancamentos[0].data.getFullYear() === 2026 && !r.lancamentos.some(l => /••••|USD/.test(l.desc));
  console.log(ok ? "pdf ok" : "PDF FALHOU"); if (!ok) process.exit(1);
  const a = Nucleo.analisar([r]); console.log("análise:", Math.round(a.total), a.assinaturas.length, "recorrentes");
}
