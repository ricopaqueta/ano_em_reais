// Grava os reels de reels/reels.html quadro a quadro (Chrome invisível + ffmpeg).
// node reels/render_reels.mjs [pingando perfil le chuta]  -> reels/saida/novo/reel_<nome>.mp4
// --amostras só tira algumas fotos pra conferir, sem gerar vídeo.
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const args = process.argv.slice(2);
const AMOSTRAS = args.includes("--amostras");
const nomes = args.filter(a => !a.startsWith("--"));
const REELS = nomes.length ? nomes : ["pingando", "perfil", "le", "chuta"];
const FPS = 30, W = 1080, H = 1920;
const AQUI = path.resolve("reels"), SAIDA = path.join(AQUI, "saida", "novo"), perfil = path.join(AQUI, "saida", "chrome-reels");
mkdirSync(SAIDA, { recursive: true });
const FFMPEG = execFileSync("python", ["-c", "import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())"]).toString().trim();
const gravacao = JSON.parse(readFileSync(path.join(AQUI, "saida", "gravacao", "quadros.json"), "utf8"));

const chrome = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe",
  ["--headless=new", "--remote-debugging-port=9336", `--user-data-dir=${perfil}`, "--no-first-run", "--hide-scrollbars", "--allow-file-access-from-files", "about:blank"], { stdio: "ignore" });
const espera = ms => new Promise(r => setTimeout(r, ms));
let alvo;
for (let i = 0; i < 50 && !alvo; i++) { await espera(200); try { alvo = (await (await fetch("http://127.0.0.1:9336/json/list")).json()).find(t => t.type === "page"); } catch {} }
const ws = new WebSocket(alvo.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener("open", r));
let id = 0; const pend = new Map();
ws.addEventListener("message", ev => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result || m.error); pend.delete(m.id); } });
const cmd = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const avalia = async expr => (await cmd("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true })).result?.value;

await cmd("Page.enable");
await cmd("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
const url = pathToFileURL(path.join(AQUI, "reels.html")).href;

for (const nome of REELS) {
  await cmd("Page.navigate", { url: url + "?r=" + nome });
  await espera(800);
  await avalia("document.fonts.ready.then(() => 1)");
  const dur = await avalia(`window.iniciar(${JSON.stringify(gravacao)})`);
  const n = Math.round(dur * FPS);
  const foto = async () => Buffer.from((await cmd("Page.captureScreenshot", { format: "jpeg", quality: 93, clip: { x: 0, y: 0, width: W, height: H, scale: 1 } })).data, "base64");

  if (AMOSTRAS) {
    const pts = [0.05, 0.13, 0.22, 0.3, 0.42, 0.55, 0.68, 0.8, 0.93, 0.99];
    for (const p of pts) {
      const t = Math.min(dur - 0.01, p * dur);
      if (nome === "le" || nome === "chuta") for (let x = 0; x <= t; x += 0.5) await avalia(`window.render(${x})`);
      await avalia(`window.render(${t})`);
      writeFileSync(path.join(SAIDA, `amostra_${nome}_${String(Math.round(t * 10)).padStart(3, "0")}.jpg`), await foto());
    }
    console.log(nome, "amostras", dur.toFixed(1) + "s");
    continue;
  }

  const destino = path.join(SAIDA, `reel_${nome}.mp4`);
  const ff = spawn(FFMPEG, ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
    "-f", "lavfi", "-t", dur.toFixed(2), "-i", "anullsrc=r=44100:cl=stereo",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "medium", "-c:a", "aac", "-shortest", "-movflags", "+faststart", destino], { stdio: ["pipe", "inherit", "inherit"] });
  const fim = new Promise(r => ff.on("close", r));
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    await avalia(`window.render(${i / FPS})`);
    const buf = await foto();
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once("drain", r));
  }
  ff.stdin.end(); await fim;
  console.log(destino, dur.toFixed(1) + "s", Math.round((Date.now() - t0) / 1000) + "s pra gravar");
}
ws.close(); chrome.kill(); await espera(500);
try { rmSync(perfil, { recursive: true, force: true }); } catch {}
