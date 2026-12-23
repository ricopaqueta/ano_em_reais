"""Reel "A COMPLETA" do CADÊ? (1080x1920, 30fps): o que vem na retrospectiva completa e quanto custa.
É o criativo de anúncio que cai na página de venda (/retrospectiva/), no visual novo do site (palco amarelo).

python design/reel/gerar_reel_completa.py <pasta_com_telas>
  <pasta_com_telas>: retratos do aparelho da página de venda (fone_1.png ... fone_5.png), tirados do próprio site com dados inventados.
Saída: design/saida/reel/cade-reel-D-completa.mp4 (+ capa do reel em PNG).

O PRECO e o PRAZO abaixo têm que bater com js/config.js. Virou o ano (preço novo), gera de novo.
"""
import subprocess, sys
from pathlib import Path
import imageio_ffmpeg
import gerar_reel as G  # reaproveita o render, o movimento e o som do primeiro reel

PRECO, PRAZO = "R$ 19,90", "preço de lançamento até 31/12"

G.HTML = G.AQUI / "html_completa"; G.HTML.mkdir(exist_ok=True)
G.QUADROS = G.AQUI / "quadros_completa"; G.QUADROS.mkdir(exist_ok=True)
TELAS = Path(sys.argv[1]).resolve()

# o visual novo do site por cima do estilo dos primeiros reels: palco amarelo, marca-texto branco, sombra macia
G.CSS += """
body.amarelo{background:#ffd23f GRAO}
body.amarelo em{background:linear-gradient(180deg,transparent 52%,#fffaf0 52%,#fffaf0 93%,transparent 93%)}
.mini b{background:#16130f;color:#ffd23f;border:0;border-radius:16px;width:68px;height:68px}
body.preto .mini b{background:#ffd23f;color:#16130f}
.aparelho{position:absolute;left:50%;top:478px;width:640px;margin-left:-320px;border-radius:124px;display:block;box-shadow:0 70px 90px -50px rgba(22,19,15,.75)}
.pilula{display:inline-block;background:#16130f;color:#fffaf0;border-radius:36px;padding:32px 44px;font:900 80px/1 "Inter Tight";letter-spacing:-.045em;white-space:nowrap;margin-top:60px;box-shadow:0 40px 60px -36px rgba(22,19,15,.8)}
.pilula small{display:block;font:700 40px/1.2 "Inter Tight";letter-spacing:-.01em;color:#ffd23f;margin-top:14px}
.linhas{margin:54px 0 0;padding:0;list-style:none;font:700 46px/1.25 "Inter Tight";color:#16130f}
.linhas li{margin-top:20px;padding-left:66px;position:relative}
.linhas li::before{content:"✓";position:absolute;left:0;top:0;font-weight:900}
""".replace("GRAO", G.GRAO)

PASSOS = [  # (tela do aparelho, legenda)
    (2, "Tudo que pinga <em>todo mês.</em>"),
    (3, "A parcela que <em>ainda vem.</em>"),
    (1, "Pra onde foi <em>cada real.</em>"),
    (4, "A sua meta de <em>2027.</em>"),
    (5, "E a planilha <em>pronta.</em>"),
]

def pagina(nome, corpo, classe):
    G.pagina(nome, corpo)  # escreve com o estilo base...
    f = G.HTML / f"{nome}.html"  # ...e troca a classe do fundo
    f.write_text(f.read_text(encoding="utf-8").replace('<body class="">', f'<body class="{classe}">'), encoding="utf-8")

def cenas():
    pagina("hook", '''<div class="mini">CADÊ<b>?</b></div>
<div class="w" style="top:440px"><p class="etq">A RETROSPECTIVA DO SEU CARTÃO</p>
<h1 style="margin-top:40px;font-size:138px">Cadê a Netflix que <em>ninguém assiste?</em></h1>
<p class="sub" style="color:#16130f;font-weight:800;font-size:62px;margin-top:56px">Tá na sua fatura. Todo mês.</p></div>''', "amarelo")
    for i, (k, legenda) in enumerate(PASSOS):
        pagina(f"t{i}", f'''<div class="w" style="top:232px;right:60px"><p class="etq" style="font-size:28px;padding:9px 16px">EXEMPLO · DADOS INVENTADOS</p>
<h1 style="font-size:84px;margin-top:18px;white-space:nowrap">{legenda}</h1></div>
<img class="aparelho" src="{(TELAS / f"fone_{k}.png").as_uri()}">''', "amarelo")
    pagina("eoseu", '''<div class="mini" style="color:#f6f0e4">CADÊ<b>?</b></div>
<div class="w" style="top:600px"><h1 style="font-size:250px">E o <em>seu?</em></h1>
<p class="sub" style="font-size:60px">Solta o PDF da fatura do cartão e sai a sua, em segundos.</p></div>''', "preto")
    pagina("fim", f'''<div class="mini">CADÊ<b>?</b></div>
<div class="w" style="top:410px;right:80px"><h1 style="font-size:112px">A retrospectiva completa do seu <em>cartão.</em></h1>
<div class="pilula">{PRECO} · uma vez só<small>{PRAZO}</small></div>
<ul class="linhas"><li>Qualquer banco, sem cadastro</li><li>Não pede senha do banco</li><li>A fatura não sai do seu celular</li></ul>
<p class="sub" style="margin-top:56px;font-weight:900;color:#16130f">ano.ringue.app · @cade.fatura</p></div>''', "amarelo")

def monta(Q):
    seq, sons = [], []
    def add(img, n, escalas=None, som=None):
        if som: sons.append((len(seq), som))
        for k in range(n): seq.append(G.zoom(img, escalas[k] if escalas else 1))
    add(Q["hook"], 66, [1 + 0.035 * k / 65 for k in range(66)], "batida")          # 0,0–2,2s
    for i in range(len(PASSOS)):                                                    # 2,2–9,7s: o que vem, tela por tela
        add(Q[f"t{i}"], 45, G.soco(45, 1.035), "vush" if i == 0 else "tique")
    add(Q["eoseu"], 48, G.soco(48, 1.08), "carimbo")                                # 9,7–11,3s
    add(Q["fim"], 114, G.soco(114, 1.05), "batida")                                 # 11,3–15,1s
    return seq, sons

def main():
    cenas(); Q = G.renderiza()
    seq, sons = monta(Q)
    wav = G.trilha(len(seq), sons)
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    saida = G.SAIDA / "cade-reel-D-completa.mp4"
    p = subprocess.Popen([ff, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{G.W}x{G.H}", "-r", str(G.FPS), "-i", "-",
                          "-i", str(wav), "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
                          "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", str(saida)], stdin=subprocess.PIPE)
    for fr in seq: p.stdin.write(fr.tobytes())
    p.stdin.close(); p.wait()
    Q["hook"].save(G.SAIDA / "cade-reel-capa-D-completa.png")
    for nome in ("t0", "t2", "fim", "eoseu"): Q[nome].save(G.QUADROS / f"_ver_{nome}.jpg", quality=80)
    print(saida.name, f"{len(seq) / G.FPS:.1f}s", p.returncode)

if __name__ == "__main__":
    main()
