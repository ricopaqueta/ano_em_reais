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
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
async function ler(arq) { return Nucleo.lerFaturaPDF(path.basename(arq), await linhasDoPDF(new Uint8Array(readFileSync(arq)))); }
function pdfDe(html) {
  const arq = path.resolve("teste/pdf/" + html.replace(".html", ".pdf"));
  execFileSync(chrome, ["--headless=new", "--no-pdf-header-footer", `--print-to-pdf=${arq}`, pathToFileURL(path.resolve("teste/pdf/" + html)).href], { stdio: "ignore" });
  return arq;
}
const lista = r => r.lancamentos.map(l => l.data.toISOString().slice(0, 10) + " " + l.desc + " " + l.valor.toFixed(2)).join("\n");
const soma = r => r.lancamentos.reduce((s, l) => s + l.valor, 0);
if (process.argv[2]) {
  const r = await ler(process.argv[2]);
  const meses = [...new Set(r.lancamentos.map(l => l.data.toISOString().slice(0, 7)))];
  console.log("compras:", r.lancamentos.length, "| total:", soma(r).toFixed(2), "| meses:", meses.join(", "));
  process.exit(0);
}
let falhou = false;
const confere = (nome, cond) => { console.log((cond ? "ok   " : "FALHOU ") + nome); if (!cond) falhou = true; };
// 1. estilo Nubank
let r = await ler(pdfDe("fatura_ficticia.html"));
confere("nubank: 9 linhas", r.lancamentos.length === 9);
confere("nubank: total", Math.abs(soma(r) - (-2100 + 45.9 + 129.9 + 44.9 + 389.9 + 27.9 + 0.98 + 1023.4 - 23.4)) < 0.01);
confere("nubank: sem final do cartão nem USD", !r.lancamentos.some(l => /••••|USD/.test(l.desc)));
// 2. duas colunas, dd/mm, virada de ano, próximas faturas fora
r = await ler(pdfDe("fatura_duas_colunas.html"));
console.log(lista(r));
confere("duas colunas: 6 linhas (sem próximas faturas)", r.lancamentos.length === 6);
confere("duas colunas: dezembro é 2026, janeiro é 2027", r.lancamentos.find(l => /SMARTFIT/.test(l.desc)).data.getFullYear() === 2026 && r.lancamentos.find(l => /UBER/.test(l.desc)).data.getFullYear() === 2027);
confere("duas colunas: parcela mantida", r.lancamentos.some(l => /MAGAZINE LUIZA 02\/10/.test(l.desc)));
// 3. data completa, USD, crédito com C, linha de vencimento fora
r = await ler(pdfDe("fatura_data_completa.html"));
console.log(lista(r));
confere("data completa: 4 linhas", r.lancamentos.length === 4);
confere("data completa: estorno negativo", r.lancamentos.find(l => /ESTORNO/.test(l.desc)).valor === -50);
confere("data completa: spotify em reais", r.lancamentos.find(l => /SPOTIFY/.test(l.desc)).valor === 27.9);
const a = Nucleo.analisar([await ler(path.resolve("teste/pdf/fatura_ficticia.pdf"))]);
confere("análise roda", a.total > 0);
console.log(falhou ? "PDF FALHOU" : "pdf ok"); if (falhou) process.exit(1);
