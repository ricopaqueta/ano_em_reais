"""Reel "A RETROSPECTIVA DO SEU CARTÃO" do CADÊ? (1080x1920, 30fps): o produto funcionando, com o exemplo.

python design/reel/gerar_reel_retro.py <pasta_com_telas>
  <pasta_com_telas>: prints do exemplo em 3x (360x715), com os nomes *_ex_0_*.png, *_ex_1_*.png, *_ex_3_*.png e *_ex_4_*.png.
Saída: design/saida/reel/cade-reel-C-retrospectiva.mp4 (+ capa do reel em PNG).
"""
import subprocess, sys
from pathlib import Path
import imageio_ffmpeg
import gerar_reel as G  # reaproveita o estilo, o render e o som do primeiro reel

G.HTML = G.AQUI / "html_retro"; G.HTML.mkdir(exist_ok=True)
G.QUADROS = G.AQUI / "quadros_retro"; G.QUADROS.mkdir(exist_ok=True)
TELAS = Path(sys.argv[1]).resolve()

def tela(k):
    return sorted(TELAS.glob(f"*_ex_{k}_*.png"))[0].as_uri()

PASSOS = [  # (print do exemplo, legenda)
    (0, "Quanto passou no <em>cartão.</em>"),
    (1, "Pra onde <em>foi.</em>"),
    (3, "O que pinga todo <em>mês.</em>"),
    (4, "E os pedidos de <em>delivery.</em>"),
]

def cenas():
    G.pagina("hook", '''<div class="mini">CADÊ<b>?</b></div>
<div class="w" style="top:470px"><p class="etq">RETROSPECTIVA 2026</p>
<h1 style="margin-top:36px;font-size:118px">Todo mundo viu a retrospectiva das músicas. Cadê a do seu <em>cartão?</em></h1></div>''')
    for i, (k, legenda) in enumerate(PASSOS):
        # o celular grande é a estrela: legenda numa linha só, em cima
        G.pagina(f"t{i}", f'''<div class="w" style="top:226px;right:60px"><p class="etq" style="font-size:28px;padding:9px 16px">EXEMPLO · DADOS INVENTADOS</p>
<h1 style="font-size:78px;margin-top:16px;white-space:nowrap">{legenda}</h1></div>
<div class="fone" style="top:486px;width:664px;height:1304px;margin-left:-332px"><img src="{tela(k)}"></div>''')
    G.pagina("eoseu", '''<div class="mini" style="color:#f6f0e4">CADÊ<b>?</b></div>
<div class="w" style="top:600px"><h1 style="font-size:250px">E o <em>seu?</em></h1>
<p class="sub" style="font-size:60px">Solta a fatura do cartão e sai a sua retrospectiva.</p></div>''', preto=True)
    G.pagina("fim", '''<div class="mini">CADÊ<b>?</b></div>
<div class="w" style="top:430px"><h1 style="font-size:116px">Faz a retrospectiva do seu <em>cartão.</em></h1>
<div class="url">ano.ringue.app</div>
<p class="sub" style="color:#16130f;font-weight:900;margin-top:64px;font-size:60px">GRÁTIS · SEM CADASTRO</p>
<p class="sub" style="margin-top:18px">Qualquer banco</p>
<p class="sub" style="margin-top:18px">🔒 A fatura não sai do seu celular.</p>
<p class="sub" style="margin-top:18px;font-weight:800;color:#e2231a">@cade.fatura</p></div>''')

def monta(Q):
    seq, sons = [], []
    def add(img, n, escalas=None, som=None):
        if som: sons.append((len(seq), som))
        for k in range(n): seq.append(G.zoom(img, escalas[k] if escalas else 1))
    add(Q["hook"], 66, [1 + 0.035 * k / 65 for k in range(66)], "batida")          # 0,0–2,2s
    for i in range(len(PASSOS)):                                                    # 1,8–8,2s: o produto, tela por tela
        add(Q[f"t{i}"], 48, G.soco(48, 1.04), "vush" if i == 0 else "tique")
    add(Q["eoseu"], 54, G.soco(54, 1.08), "carimbo")                                # 8,2–10,0s
    add(Q["fim"], 100, G.soco(100, 1.05), "batida")                                 # 10,0–13,3s
    return seq, sons

def main():
    cenas(); Q = G.renderiza()
    seq, sons = monta(Q)
    wav = G.trilha(len(seq), sons)
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    saida = G.SAIDA / "cade-reel-C-retrospectiva.mp4"
    p = subprocess.Popen([ff, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{G.W}x{G.H}", "-r", str(G.FPS), "-i", "-",
                          "-i", str(wav), "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
                          "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", str(saida)], stdin=subprocess.PIPE)
    for fr in seq: p.stdin.write(fr.tobytes())
    p.stdin.close(); p.wait()
    Q["hook"].save(G.SAIDA / "cade-reel-capa-C-retrospectiva.png")
    print(saida.name, f"{len(seq) / G.FPS:.1f}s", p.returncode)

if __name__ == "__main__":
    main()
