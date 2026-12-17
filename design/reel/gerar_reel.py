"""Reel "PARA O VÍDEO" do CADÊ? (1080x1920, 30fps, com efeitos sonoros).

python design/reel/gerar_reel.py <pasta_com_telas>
  <pasta_com_telas> precisa ter 00_capa.png (tela do site em 3x) e capa_revista.png.
Saída: design/saida/reel/cade-reel-para-o-video.mp4 (+ capa do reel em PNG).
"""
import subprocess, sys, wave, random
from pathlib import Path
import numpy as np
from PIL import Image
import imageio_ffmpeg

RAIZ = Path(__file__).resolve().parents[2]
AQUI = Path(__file__).parent
HTML = AQUI / "html"; HTML.mkdir(exist_ok=True)
QUADROS = AQUI / "quadros"; QUADROS.mkdir(exist_ok=True)
SAIDA = RAIZ / "design" / "saida" / "reel"; SAIDA.mkdir(parents=True, exist_ok=True)
TELAS = Path(sys.argv[1]).resolve()
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
W, H, FPS = 1080, 1920, 30

GRAO = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .35 0 0 0 0 .22 0 0 0 0 .1 0 0 0 .14 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")"
CSS = """
@font-face { font-family: "Inter Tight"; src: url("../../../fontes/inter-tight.woff2") format("woff2"); font-weight: 100 900; }
@font-face { font-family: "Instrument Serif"; src: url("../../../fontes/instrument-serif-italic.woff2") format("woff2"); font-style: italic; }
*{box-sizing:border-box} html,body{margin:0;width:1080px;height:1920px;overflow:hidden}
body{position:relative;background:#f3ecdd GRAO;color:#16130f;font-family:"Inter Tight",Arial,sans-serif}
body.preto{background:#16130f;color:#f6f0e4}
.mini{position:absolute;left:80px;top:250px;display:flex;align-items:center;gap:14px;font:900 50px "Inter Tight";letter-spacing:-.04em}
.mini b{display:grid;place-items:center;width:62px;height:68px;background:#ffd23f;color:#16130f;border:5px solid #16130f;border-radius:12px;font-size:50px}
.faixa{position:absolute;left:0;right:0;top:250px;background:#e2231a;color:#fff;font:900 46px "Inter Tight";letter-spacing:.1em;padding:20px 80px;text-align:center}
.etq{display:inline-block;background:#e2231a;color:#fff;font:800 34px "Inter Tight";letter-spacing:.16em;padding:12px 22px;border-radius:3px}
h1{font:900 150px/.92 "Inter Tight";letter-spacing:-.055em;margin:0}
em{font:italic 400 1.08em "Instrument Serif",serif;letter-spacing:-.01em;background:linear-gradient(180deg,transparent 55%,#ffd23f 55%,#ffd23f 92%,transparent 92%);padding:0 .06em}
body.preto em{background:none;color:#ffd23f}
.sub{font:600 52px/1.25 "Inter Tight";color:#4f473b;margin:40px 0 0}
body.preto .sub{color:#c2b8a6}
.w{position:absolute;left:80px;right:140px}
.carimbo{position:absolute;color:#e2231a;border:8px solid #e2231a;outline:3px solid #e2231a;outline-offset:-20px;padding:16px 36px;font:900 52px "Inter Tight";letter-spacing:.14em;white-space:nowrap}
.proc{position:absolute;left:0;right:0;top:390px;text-align:center;font:900 158px/1 "Inter Tight";letter-spacing:-.03em}
.foto{position:absolute;left:50%;top:620px;width:500px;height:500px;margin-left:-250px;border:8px solid #16130f;background:repeating-linear-gradient(180deg,#e7dcc5 0 56px,#dccfb4 56px 59px);display:grid;place-items:center;font-size:300px}
.num{position:absolute;left:50%;top:592px;transform:translateX(-50%);z-index:2}
.nome{position:absolute;left:80px;right:80px;top:1170px;text-align:center;font:900 100px/.95 "Inter Tight";letter-spacing:-.05em}
.crime{position:absolute;left:110px;right:110px;top:1400px;text-align:center;font:600 46px/1.25 "Inter Tight";color:#4f473b}
.fone{position:absolute;left:50%;top:660px;width:560px;height:1080px;margin-left:-280px;border:16px solid #16130f;border-radius:70px;overflow:hidden;background:#000;box-shadow:16px 16px 0 #16130f}
.fone img{width:100%;display:block}
.revista{position:absolute;left:50%;top:620px;width:590px;margin-left:-295px;border:6px solid #16130f;box-shadow:18px 18px 0 #16130f;transform:rotate(-2.5deg)}
.revista img{width:100%;display:block}
.grade{display:grid;grid-template-columns:repeat(4,1fr);gap:18px;margin-top:60px}
.grade div{border:4px solid #f6f0e4;border-radius:14px;padding:14px 0;text-align:center;font:900 34px "Inter Tight";color:#ffd23f}
.grade span{display:block;font-size:76px;line-height:1.1}
.url{display:inline-block;background:#ffd23f;border:6px solid #16130f;box-shadow:10px 10px 0 #16130f;border-radius:18px;padding:22px 36px;font:900 80px "Inter Tight";letter-spacing:-.03em;margin-top:56px}
""".replace("GRAO", GRAO)

SUSPEITOS = [
    ("🛵", "Lenda do delivery", "O motoboy já sabe o caminho da sua casa de olho fechado."),
    ("🚗", "Cliente VIP do app de corrida", "Andar a pé? Só até a porta do carro."),
    ("🔁", "Assinante de tudo", "Streaming, app, academia… se tem plano mensal, você tem."),
    ("📦", "Carrinho sempre cheio", "Seu porteiro reconhece o barulho da sua encomenda."),
    ("🍻", "Vida social em dia", "Bar, restaurante, padaria: você tem mesa cativa na cidade."),
    ("💸", "Banco Central dos amigos", "Pix pra cá, Pix pra lá. Metade dos seus contatos te deve um obrigado."),
    ("🎰", "Torcida da bet", "O seu ano teve mais palpite que muita mesa de bar."),
    ("🏦", "Patrocínio oficial do banco", "Juros, IOF e tarifa: o banco agradece a parceria."),
]

def pagina(nome, corpo, preto=False):
    (HTML / f"{nome}.html").write_text(
        f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head>'
        f'<body class="{"preto" if preto else ""}">{corpo}</body></html>', encoding="utf-8")

def cenas():
    pagina("hook_a", '''<div class="mini">CADÊ<b>?</b></div>
<div class="w" style="top:470px"><p class="etq">✋ PARE</p>
<h1 style="margin-top:36px;font-size:124px">Vamos descobrir quem tá acabando com o seu <em>dinheiro.</em></h1>
<p class="sub" style="font-size:54px;color:#16130f;font-weight:800">Para o vídeo: o suspeito que aparecer é o seu.</p></div>''')
    pagina("hook_b", '''<div class="mini">CADÊ<b>?</b></div>
<div class="w" style="top:470px"><p class="etq">INVESTIGAÇÃO ABERTA</p>
<h1 style="margin-top:36px;font-size:124px">Seu dinheiro tá sumindo. Tenho 8 <em>suspeitos.</em></h1>
<p class="sub" style="font-size:54px;color:#16130f;font-weight:800">Para o vídeo: o que aparecer é o seu.</p></div>''')
    for i, (emo, nome, crime) in enumerate(SUSPEITOS):
        pagina(f"s{i}", f'''<div class="faixa">✋ PARA O VÍDEO AQUI</div>
<div class="proc">PROCURADO</div>
<div class="foto">{emo}</div><p class="etq num">SUSPEITO Nº {i+1:03d}</p>
<div class="nome">{nome}</div><div class="crime">{crime}</div>''')
    grade = "".join(f"<div><span>{e}</span>{i+1:03d}</div>" for i, (e, _, _) in enumerate(SUSPEITOS))
    pagina("parou", f'''<div class="mini" style="color:#f6f0e4">CADÊ<b>?</b></div>
<div class="w" style="top:470px"><h1 style="font-size:132px">Parou em <em>qual?</em> 👀</h1>
<p class="sub">Comenta o número do seu suspeito.</p><div class="grade">{grade}</div></div>''', preto=True)
    pagina("chutar", '''<div class="mini">CADÊ<b>?</b></div>
<div class="w" style="top:500px"><p class="sub" style="font-size:60px;margin:0 0 30px">Você escolheu um suspeito.</p><h1 style="font-size:124px">Agora vamos investigar a sua fatura <em>de verdade.</em></h1></div>''')
    pagina("demo1", f'''<div class="w" style="top:270px"><p class="etq">PASSO 1</p>
<h1 style="font-size:96px;margin-top:22px">Solta a fatura do <em>cartão.</em></h1></div>
<div class="fone"><img src="{(TELAS / '00_capa.png').as_uri()}"></div>''')
    pagina("demo1_fundo", '''<div class="w" style="top:270px"><p class="etq">PASSO 1</p>
<h1 style="font-size:96px;margin-top:22px">Solta a fatura do <em>cartão.</em></h1></div>''')
    pagina("demo2", f'''<div class="w" style="top:270px"><p class="etq">PASSO 2</p>
<h1 style="font-size:96px;margin-top:22px">O CADÊ? revela o <em>suspeito.</em></h1></div>
<div class="revista"><img src="{(TELAS / 'capa_revista.png').as_uri()}"></div>
<p style="position:absolute;left:0;right:0;top:1730px;text-align:center;font:600 32px 'Inter Tight';color:#7a705f">capa de exemplo · a sua sai com os seus gastos</p>''')
    pagina("fim", '''<div class="mini">CADÊ<b>?</b></div>
<div class="w" style="top:430px"><h1 style="font-size:116px">Descubra quem tá levando o seu <em>dinheiro.</em></h1>
<div class="url">ano.ringue.app</div>
<p class="sub" style="color:#16130f;font-weight:900;margin-top:64px;font-size:60px">INVESTIGUE SUA FATURA GRÁTIS</p>
<p class="sub" style="margin-top:18px">Sem cadastro · qualquer banco</p>
<p class="sub" style="margin-top:18px">🔒 A fatura não sai do seu celular.</p>
<p class="sub" style="margin-top:18px;font-weight:800;color:#e2231a">@cade.fatura</p></div>''')

def renderiza():
    perfil = AQUI / ".perfil_chrome"
    for f in sorted(HTML.glob("*.html")):
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--user-data-dir={perfil}",
                        "--allow-file-access-from-files", "--virtual-time-budget=2500", f"--window-size={W},{H}",
                        f"--screenshot={QUADROS / (f.stem + '.png')}", f.as_uri()], capture_output=True)
    return {p.stem: Image.open(p).convert("RGB") for p in QUADROS.glob("*.png")}

# ---------- animação ----------
def zoom(img, s, dx=0, dy=0):
    if abs(s - 1) < 1e-4 and not dx and not dy: return img
    w, h = int(W * s), int(H * s); z = img.resize((w, h), Image.LANCZOS)
    x, y = (w - W) // 2 - dx, (h - H) // 2 - dy
    if s >= 1: return z.crop((x, y, x + W, y + H))
    fundo = Image.new("RGB", (W, H), img.getpixel((5, H // 2))); fundo.paste(z, (-x, -y)); return fundo

def soco(n, de=1.06):  # escala que "bate" e assenta
    return [1 + (de - 1) * (1 - k / max(1, n - 1)) ** 3 for k in range(n)]

GANCHO = "hook_a"
def monta(Q):
    seq, sons = [], []  # sons: (quadro, tipo)
    def add(img, n, escalas=None, som=None):
        if som: sons.append((len(seq), som))
        for k in range(n): seq.append(zoom(img, escalas[k] if escalas else 1))
    # 0,0–1,2s gancho
    add(Q[GANCHO], 42, [1 + 0.035 * k / 41 for k in range(42)], "batida")
    # 1,2–6,6s embaralhando: 4 voltas, 5 quadros cada, ordem sem repetir em sequência
    ordem, ult = [], None
    rnd = random.Random(7)
    for _ in range(4):
        v = list(range(8)); rnd.shuffle(v)
        if v[0] == ult: v.append(v.pop(0))
        ordem += v; ult = v[-1]
    for i in ordem: add(Q[f"s{i}"], 5, soco(5, 1.03), "tique")
    # 6,6–8,6s parou
    add(Q["parou"], 60, soco(60, 1.08), "batida")
    # 8,6–10,1s chutar
    add(Q["chutar"], 45, soco(45, 1.06), "batida")
    # 10,1–12,4s passo 1: o celular sobe
    sons.append((len(seq), "vush"))
    d1, fundo = Q["demo1"], Q["demo1_fundo"]
    caixa = (250, 652, 846, 1760)  # o celular com a sombra
    cel = d1.crop(caixa)
    for k in range(69):
        dy = int((1 - min(1, k / 10)) ** 3 * 1100)  # o celular sobe e assenta; o título fica parado
        if not dy: seq.append(d1); continue
        fr = fundo.copy(); fr.paste(cel, (caixa[0], caixa[1] + dy)); seq.append(fr)
    # 12,4–15,0s passo 2: a capa cai com carimbo
    add(Q["demo2"], 30, [1.25 - 0.25 * (1 - (1 - min(1, k / 7)) ** 3) for k in range(30)], "carimbo")
    sons.append((len(seq), "vush"))
    for k in range(66):  # close no suspeito revelado
        t = min(1, k / 14); e = 1 - (1 - t) ** 3; sz = 1 + 0.75 * e
        cy = 960 + (1210 - 960) * e
        cw, ch = W / sz, H / sz; x0, y0 = 540 - cw / 2, cy - ch / 2
        seq.append(Q["demo2"].crop((int(x0), int(y0), int(x0 + cw), int(y0 + ch))).resize((W, H), Image.LANCZOS))
    # 15,0–18,0s final
    add(Q["fim"], 90, soco(90, 1.05), "batida")
    return seq, sons

# ---------- som ----------
SR = 44100
def som(tipo):
    t = lambda d: np.linspace(0, d, int(SR * d), False)
    if tipo == "tique":
        x = t(0.05); return (np.sin(2 * np.pi * 1900 * x) * 0.5 + np.random.randn(len(x)) * 0.25) * np.exp(-x * 90) * 0.55
    if tipo == "batida":
        x = t(0.35); f = 140 * np.exp(-x * 12) + 45
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 9) * 0.9
    if tipo == "carimbo":
        x = t(0.45); f = 110 * np.exp(-x * 20) + 40
        return (np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.9 + np.random.randn(len(x)) * 0.35 * np.exp(-x * 40)) * np.exp(-x * 7)
    if tipo == "vush":
        x = t(0.4); r = np.random.randn(len(x)); r = np.convolve(r, np.ones(30) / 30, "same")
        return r * np.sin(np.pi * x / 0.4) * 1.6
    return np.zeros(1)

def trilha(n_quadros, sons):
    dur = n_quadros / FPS; a = np.zeros(int(SR * dur) + SR)
    # pulso de fundo discreto (kick a 120 bpm) pra não ficar mudo
    for k in np.arange(0, dur, 0.5):
        s = som("batida") * 0.35; i = int(k * SR); a[i:i + len(s)] += s[:len(a) - i]
    for q, tipo in sons:
        s = som(tipo); i = int(q / FPS * SR); a[i:i + len(s)] += s[:len(a) - i]
    a = a[:int(SR * dur)]; a = a / max(1e-6, np.abs(a).max()) * 0.85
    pcm = (a * 32767).astype(np.int16)
    caminho = AQUI / "trilha.wav"
    with wave.open(str(caminho), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    return caminho

def main():
    global GANCHO
    cenas(); Q = renderiza()
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    for GANCHO, nome in (("hook_a", "A-pare"), ("hook_b", "B-8-suspeitos")):
        seq, sons = monta(Q)
        wav = trilha(len(seq), sons)
        saida = SAIDA / f"cade-reel-{nome}.mp4"
        p = subprocess.Popen([ff, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                              "-i", str(wav), "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
                              "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", str(saida)], stdin=subprocess.PIPE)
        for fr in seq: p.stdin.write(fr.tobytes())
        p.stdin.close(); p.wait()
        Q[GANCHO].save(SAIDA / f"cade-reel-capa-{nome}.png")
        print(saida.name, f"{len(seq) / FPS:.1f}s", p.returncode)

if __name__ == "__main__":
    main()
