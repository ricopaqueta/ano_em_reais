// Monta o comercial do CADÊ? (reel E) a partir do comercial.html.
//
//   node design/reel/comercial/gerar.mjs video                  -> design/saida/reel/cade-reel-E-comercial.mp4 (+ capa PNG)
//   node design/reel/comercial/gerar.mjs quadros <pasta> 1.2,5  -> fotos dos instantes pedidos (pra revisar)
//   node design/reel/comercial/gerar.mjs sfx <arquivo.json>     -> só a lista de sons com os tempos
//   node design/reel/comercial/gerar.mjs som                    -> refaz só a trilha e troca no vídeo que já existe
//
// Como funciona: abre a página num Chrome sem janela, chama seek(t) quadro a quadro, fotografa e manda pro ffmpeg.
// A trilha sai do trilha.py (numpy), sincronizada pela lista de sons que a própria página monta.
// Precisa de: Chrome, Node 22+, Python com numpy e imageio_ffmpeg.
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync, mkdtempSync, rmSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, "../../..");
const SAIDA = path.join(RAIZ, "design", "saida", "reel");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const [modo = "video", a1, a2] = process.argv.slice(2);
const CAPA_T = 13.95;                                 // o instante que vira a capa do reel (o "quanto volta")
const espera = ms => new Promise(r => setTimeout(r, ms));

const perfil = mkdtempSync(path.join(tmpdir(), "cade-comercial-"));
const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=9511", `--user-data-dir=${perfil}`, "--no-first-run", "--hide-scrollbars",
  "--force-device-scale-factor=1", "--window-size=1080,1920", "--autoplay-policy=no-user-gesture-required", "about:blank"], { stdio: "ignore" });
let alvo; for (let i = 0; i < 60 && !alvo; i++) { await espera(200); try { alvo = (await (await fetch("http://127.0.0.1:9511/json/list")).json()).find(t => t.type === "page"); } catch {} }
if (!alvo) { console.error("não consegui abrir o Chrome"); process.exit(1); }
const ws = new WebSocket(alvo.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener("open", r));
let id = 0; const pend = new Map();
ws.addEventListener("message", ev => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result || { erro: m.error }); pend.delete(m.id); } });
const cmd = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async e => { const r = await cmd("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || "erro na página"); return r.result && r.result.value; };
const fim = async cod => { try { ws.close(); } catch {} chrome.kill(); await espera(400); try { rmSync(perfil, { recursive: true, force: true }); } catch {} process.exit(cod || 0); };

await cmd("Page.enable"); await cmd("Runtime.enable");
await cmd("Emulation.setDeviceMetricsOverride", { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false });
await cmd("Page.navigate", { url: pathToFileURL(path.join(AQUI, "comercial.html")).href }); await espera(900);
await js("window.pronto");
const erros = await js("JSON.stringify(window.__erros)"); if (erros !== "[]") { console.error("erros na página:", erros); await fim(1); }
const DUR = await js("window.DUR"), FPS = await js("window.FPS");
const sfx = JSON.parse(await js("JSON.stringify(window.SFX)"));
const foto = async (t, formato = "png", qualidade) => { await js(`window.seek(${t})`); const s = await cmd("Page.captureScreenshot", { format: formato, quality: qualidade, clip: { x: 0, y: 0, width: 1080, height: 1920, scale: 1 } }); return Buffer.from(s.data, "base64"); };

if (modo === "sfx") { writeFileSync(path.resolve(a1), JSON.stringify({ dur: DUR, sfx }, null, 0)); console.log("sons:", sfx.length); await fim(); }

if (modo === "quadros") {
  const pasta = path.resolve(a1); mkdirSync(pasta, { recursive: true });
  for (const t of a2.split(",").map(Number)) { writeFileSync(path.join(pasta, `q_${t.toFixed(2).padStart(5, "0")}.jpg`), await foto(t, "jpeg", 82)); }
  console.log("quadros em", pasta); await fim();
}

// ---- a trilha (serve pro vídeo inteiro e pro modo "som") ----
mkdirSync(SAIDA, { recursive: true });
const tmp = mkdtempSync(path.join(tmpdir(), "cade-trilha-"));
const lista = path.join(tmp, "sfx.json"), wav = path.join(tmp, "trilha.wav");
writeFileSync(lista, JSON.stringify({ dur: DUR, sfx }));
const py = spawnSync("python", [path.join(AQUI, "trilha.py"), lista, wav], { encoding: "utf8", env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
if (py.status !== 0) { console.error("trilha falhou:\n" + py.stderr); await fim(1); }
console.log(py.stdout.trim());
const ffmpeg = spawnSync("python", ["-c", "import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())"], { encoding: "utf8" }).stdout.trim();
const destino = path.join(SAIDA, "cade-reel-E-comercial.mp4");
const capa = async () => writeFileSync(path.join(SAIDA, "cade-reel-capa-E-comercial.png"), await foto(CAPA_T));

if (modo === "som") {                                   // mexeu só no trilha.py: troca o som do vídeo que já existe, sem fotografar tudo de novo
  const novo = path.join(tmp, "novo.mp4");
  const r = spawnSync(ffmpeg, ["-y", "-loglevel", "error", "-i", destino, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", String(DUR), "-movflags", "+faststart", novo], { stdio: "inherit" });
  if (r.status !== 0) await fim(1);
  copyFileSync(novo, destino); await capa();
  try { rmSync(tmp, { recursive: true, force: true }); } catch {}
  console.log("som trocado:", destino); await fim();
}

// ---- vídeo inteiro ----
const ff = spawn(ffmpeg, ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "png", "-i", "-", "-i", wav,
  "-c:v", "libx264", "-preset", "slow", "-crf", "15", "-pix_fmt", "yuv420p", "-r", String(FPS), "-c:a", "aac", "-b:a", "192k", "-t", String(DUR), "-movflags", "+faststart", destino], { stdio: ["pipe", "inherit", "inherit"] });
const total = Math.round(DUR * FPS), t0 = Date.now();
for (let f = 0; f < total; f++) {
  const png = await foto(f / FPS);
  if (!ff.stdin.write(png)) await new Promise(r => ff.stdin.once("drain", r));
  if (f % 90 === 0) console.log(`quadro ${f}/${total} · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
ff.stdin.end(); await new Promise(r => ff.on("close", r));
await capa();
try { rmSync(tmp, { recursive: true, force: true }); } catch {}
console.log("pronto:", destino);
await fim();
