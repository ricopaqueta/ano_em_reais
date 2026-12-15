// Tira a foto de cada peça de design/pecas.html em tamanho real (Chrome invisível).
// node design/render.mjs [id ...]   -> design/saida/<id>.png
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const PECAS = { topo: [1200, 400], topo2: [1200, 560], capa: [1200, 1200], perfil: [1080, 1080], car1: [1080, 1350], car2: [1080, 1350], car3: [1080, 1350], car4: [1080, 1350], car5: [1080, 1350],
  d_como_usa: [1080, 1920], d_seguro: [1080, 1920], d_plano: [1080, 1920], d_exemplos: [1080, 1920] };
const pedidas = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PECAS);
const AQUI = path.resolve("design"), SAIDA = path.join(AQUI, "saida"), perfil = path.join(SAIDA, "chrome-tmp");
mkdirSync(SAIDA, { recursive: true });
const chrome = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe",
  ["--headless=new", "--remote-debugging-port=9334", `--user-data-dir=${perfil}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
const espera = ms => new Promise(r => setTimeout(r, ms));
let alvo;
for (let i = 0; i < 50 && !alvo; i++) { await espera(200); try { alvo = (await (await fetch("http://127.0.0.1:9334/json/list")).json()).find(t => t.type === "page"); } catch {} }
const ws = new WebSocket(alvo.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener("open", r));
let id = 0; const pend = new Map();
ws.addEventListener("message", ev => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result || m.error); pend.delete(m.id); } });
const cmd = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await cmd("Page.enable");
const url = pathToFileURL(path.join(AQUI, "pecas.html")).href;
for (const p of pedidas) {
  const [w, h] = PECAS[p];
  await cmd("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await cmd("Page.navigate", { url: url + "?p=" + p });
  await espera(600);
  await cmd("Runtime.evaluate", { expression: "document.fonts.ready.then(() => document.fonts.size)", awaitPromise: true });
  await espera(300);
  const r = await cmd("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: w, height: h, scale: 1 } });
  writeFileSync(path.join(SAIDA, p + ".png"), Buffer.from(r.data, "base64"));
  console.log(p);
}
ws.close(); chrome.kill(); await espera(500);
try { rmSync(perfil, { recursive: true, force: true }); } catch {}
