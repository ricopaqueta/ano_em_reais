// Gera o PDF do guia de acesso com o botão de abrir e o código (os dois ficam só na máquina, na pasta teste/).
// node design/render_guia.mjs  -> design/saida/CADE-guia-de-acesso.pdf
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
const AQUI = path.resolve("design"), SAIDA = path.join(AQUI, "saida"); mkdirSync(SAIDA, { recursive: true });
const codigo = readFileSync("teste/codigo_acesso.txt", "utf8").trim();
const tmp = path.join(SAIDA, "_guia.html");
// o link que libera em um toque (o mesmo da volta do pagamento; fica só na máquina, em teste/link_obrigado.txt)
const link = readFileSync("teste/link_obrigado.txt", "utf8").split(/\r?\n/).find(l => l.startsWith("https://")).trim();
writeFileSync(tmp, readFileSync(path.join(AQUI, "guia.html"), "utf8").replaceAll("{{CODIGO}}", codigo).replaceAll("{{LINK}}", link).replaceAll("{{IG}}", (readFileSync("js/config.js", "utf8").match(/INSTAGRAM:\s*"([^"]+)"/) || [0, "anoemreais"])[1]));
const perfil = path.join(SAIDA, "chrome-tmp2");
const chrome = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--remote-debugging-port=9335", `--user-data-dir=${perfil}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
const espera = ms => new Promise(r => setTimeout(r, ms));
let alvo; for (let i = 0; i < 50 && !alvo; i++) { await espera(200); try { alvo = (await (await fetch("http://127.0.0.1:9335/json/list")).json()).find(t => t.type === "page"); } catch {} }
const ws = new WebSocket(alvo.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener("open", r));
let id = 0; const pend = new Map();
ws.addEventListener("message", ev => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result || m.error); pend.delete(m.id); } });
const cmd = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await cmd("Page.enable");
await cmd("Page.navigate", { url: pathToFileURL(tmp).href });
await espera(800);
await cmd("Runtime.evaluate", { expression: "document.fonts.ready.then(() => 1)", awaitPromise: true });
await espera(400);
const r = await cmd("Page.printToPDF", { printBackground: true, preferCSSPageSize: true, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0 });
writeFileSync(path.join(SAIDA, "CADE-guia-de-acesso.pdf"), Buffer.from(r.data, "base64"));
// prévia em imagem das páginas pra conferir
await cmd("Emulation.setDeviceMetricsOverride", { width: 794, height: 1123 * 5, deviceScaleFactor: 1, mobile: false });
await espera(300);
const s = await cmd("Page.captureScreenshot", { format: "png" });
writeFileSync(path.join(SAIDA, "_guia_previa.png"), Buffer.from(s.data, "base64"));
ws.close(); chrome.kill(); await espera(500);
rmSync(tmp, { force: true }); try { rmSync(perfil, { recursive: true, force: true }); } catch {}
console.log("pdf ok");
