// Grava o site rodando num "celular" invisível (Chrome headless + DevTools), com uma fatura fictícia.
// node reels/gravar_tela.mjs <pasta_saida>   (o servidor local precisa estar no ar em localhost:5071)
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const N = require("../js/nucleo.js");
const SAIDA = path.resolve(process.argv[2] || "reels/saida/gravacao");
rmSync(SAIDA, { recursive: true, force: true });
mkdirSync(path.join(SAIDA, "quadros"), { recursive: true });

// faturas fictícias no formato do Nubank, feitas a partir do ano de exemplo
const [cartao, conta] = N.exemplo();
const iso = d => d.toISOString().slice(0, 10);
const br = d => iso(d).split("-").reverse().join("/");
const fCartao = path.join(SAIDA, "nubank_fatura_ficticia.csv");
const fConta = path.join(SAIDA, "nubank_conta_ficticia.csv");
writeFileSync(fCartao, "date,title,amount\n" + cartao.lancamentos.map(l => `${iso(l.data)},"${l.desc}",${l.valor.toFixed(2)}`).join("\n"));
writeFileSync(fConta, "Data,Valor,Identificador,Descrição\n" + conta.lancamentos.map((l, i) => `${br(l.data)},${(-l.valor).toFixed(2)},id${i},"${l.desc}"`).join("\n"));

const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const perfil = path.join(SAIDA, "perfil-chrome");
const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=9333", `--user-data-dir=${perfil}`, "--no-first-run", "--hide-scrollbars", "--window-size=780,1688", "--force-device-scale-factor=2", "about:blank"], { stdio: "ignore" });
const espera = ms => new Promise(r => setTimeout(r, ms));

let alvo;
for (let i = 0; i < 50 && !alvo; i++) {
  await espera(200);
  try { alvo = (await (await fetch("http://127.0.0.1:9333/json/list")).json()).find(t => t.type === "page"); } catch {}
}
const ws = new WebSocket(alvo.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener("open", r));
let id = 0; const pend = new Map(); const quadros = []; let t0 = null;
ws.addEventListener("message", ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); }
  if (m.method === "Page.screencastFrame") {
    const p = m.params, t = p.metadata.timestamp;
    if (t0 === null) t0 = t;
    const nome = String(quadros.length).padStart(5, "0") + ".jpg";
    writeFileSync(path.join(SAIDA, "quadros", nome), Buffer.from(p.data, "base64"));
    quadros.push({ t: t - t0, arquivo: nome });
    cmd("Page.screencastFrameAck", { sessionId: p.sessionId });
  }
});
const cmd = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const js = expr => cmd("Runtime.evaluate", { expression: expr, awaitPromise: true });
const marcos = [];
const marco = nome => marcos.push({ nome, t: t0 === null ? 0 : (Date.now() / 1000 - inicio) });
let inicio;

await cmd("Page.enable"); await cmd("DOM.enable"); await cmd("Runtime.enable");
await cmd("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await cmd("Emulation.setTouchEmulationEnabled", { enabled: true });
await cmd("Page.navigate", { url: "http://localhost:5071/" });
await espera(1500);
await cmd("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: 780, maxHeight: 1688, everyNthFrame: 1 });
inicio = Date.now() / 1000;
// um pulso de mudança pra garantir quadro inicial
await js("document.body.style.outline='0px solid transparent'");
await espera(1600); marco("capa");
await js("document.querySelector('[data-ir=arquivo]').click()");
await espera(1500); marco("arquivo");
const doc = await cmd("DOM.getDocument", {});
const no = await cmd("DOM.querySelector", { nodeId: doc.root.nodeId, selector: "#entrada" });
await cmd("DOM.setFileInputFiles", { nodeId: no.nodeId, files: [fCartao, fConta] });
marco("subiu");
await espera(2300); marco("historia");
const n = (await js("document.querySelectorAll('#barras span').length")).result.value;
for (let i = 1; i < n; i++) {
  await espera(i === 1 ? 1700 : 1450);
  // no slide do chute, a gravação chuta errado de propósito (o slide seguinte mostra "você chutou...")
  const chute = (await js("!!document.querySelector('#slide [data-chute]')")).result.value;
  if (chute) await espera(900);
  await js(chute ? "document.querySelector('#slide [data-chute][data-certa=\"0\"]').click()" : "document.querySelector('#toque-ir').click()");
  const k = (await js("document.querySelector('#slide .kicker').textContent")).result.value;
  marco("slide:" + k);
  if (/PINGANDO/.test(k)) {
    await espera(2200);
    await js("document.querySelector('[data-d=revisar]').click()"); marco("revisar");
    await espera(2600);
  }
}
await espera(2200);
await js("document.querySelector('#ver-card').click()"); marco("card");
await espera(3000);
await js("window.scrollTo({top: document.querySelector('#oferta').offsetTop - 40, behavior: 'smooth'})"); marco("oferta");
await espera(3000);
await cmd("Page.stopScreencast");
writeFileSync(path.join(SAIDA, "quadros.json"), JSON.stringify({ quadros, marcos }, null, 1));
console.log(quadros.length, "quadros,", quadros.at(-1).t.toFixed(1), "s");
console.log(marcos.map(m => m.nome.slice(0, 40) + " @" + m.t.toFixed(1)).join("\n"));
ws.close(); chrome.kill();
await espera(500);
try { rmSync(perfil, { recursive: true, force: true }); } catch {}
