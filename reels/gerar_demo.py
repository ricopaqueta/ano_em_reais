"""Anúncio de demonstração: o site de verdade num celular, com legenda em cima.

Precisa da gravação feita por reels/gravar_tela.mjs (reels/saida/gravacao/).
    python reels/gerar_demo.py     -> reels/saida/reel_demo_le.mp4 e reel_demo_chuta.mp4
"""
import json
import subprocess
from pathlib import Path

import imageio_ffmpeg
from PIL import Image, ImageDraw

from gerar_reels import BRANCO, FPS, FUNDO, H, LIMA, PRETO, W, bloco, fonte, mola, selo_ficticio, suave

AQUI = Path(__file__).resolve().parent
GRAV = AQUI / "saida" / "gravacao"
dados = json.loads((GRAV / "quadros.json").read_text(encoding="utf-8"))
QUADROS, MARCOS = dados["quadros"], dados["marcos"]


def marco(prefixo):
    return next(m["t"] for m in MARCOS if m["nome"].startswith(prefixo))


# trechos da gravação usados (começo, fim), em segundos da gravação; pula os slides do meio
TRECHOS = [(0.9, marco("slide:DELIVERY") + 1.2), (marco("slide:ACHEI") - 0.1, marco("oferta") - 0.1)]
DUR = sum(b - a for a, b in TRECHOS)

_cache = {}


def quadro_em(t):
    melhor = QUADROS[0]
    for q in QUADROS:
        if q["t"] <= t:
            melhor = q
        else:
            break
    nome = melhor["arquivo"]
    if nome not in _cache:
        _cache.clear()
        _cache[nome] = Image.open(GRAV / "quadros" / nome).convert("RGB")
    return _cache[nome]


def tempo_fonte(t):
    for a, b in TRECHOS:
        if t < b - a:
            return a + t
        t -= b - a
    return TRECHOS[-1][1]


# celular
TEL_H = 1430
TEL_W = round(TEL_H * 780 / 1688)
TEL_X, TEL_Y = (W - TEL_W) // 2, 440
BORDA = 16
mascara = Image.new("L", (TEL_W, TEL_H), 0)
ImageDraw.Draw(mascara).rounded_rectangle((0, 0, TEL_W - 1, TEL_H - 1), radius=54, fill=255)

GANCHOS = {
    "le": [(0, "Ele lê a fatura do Nubank…")],
    "chuta": [(0, "Chuta: quanto você paga por ano em coisa que cobra todo mês?")],
}


def legendas(hook):
    s = lambda p: p  # noqa: E731
    a0 = TRECHOS[0][1] - TRECHOS[0][0]
    b = lambda tf: a0 + (tf - TRECHOS[1][0])  # noqa: E731
    lista = list(GANCHOS[hook])
    lista += [
        (marco("subiu") - TRECHOS[0][0] + 0.2, "…soma o seu ano inteiro…"),
        (marco("historia") - TRECHOS[0][0] + 0.4, "…mostra pra onde foi cada real…"),
        (b(marco("slide:ACHEI")) + 0.2, "…e acha o que tá pingando no cartão todo mês."),
        (b(marco("revisar")) - 0.1, "Você marca o que quer cortar."),
        (b(marco("slide:SEU PERFIL")), "E ainda sai com um perfil pra postar."),
        (b(marco("card")) + 0.6, "Grátis. E o extrato não sai do seu celular."),
    ]
    if hook == "chuta":  # no gancho de chute, a resposta aparece junto da descoberta
        lista[3] = (lista[3][0], "Deu R$ 4.850 por ano. Acertou? Vê o seu.")
    return [(s(t), txt) for t, txt in lista]


def quadro(t, legs):
    img = Image.new("RGBA", (W, H), FUNDO + (255,))
    d = ImageDraw.Draw(img)
    # celular
    tf = tempo_fonte(t)
    tela = quadro_em(tf).resize((TEL_W, TEL_H), Image.LANCZOS)
    d.rounded_rectangle((TEL_X - BORDA, TEL_Y - BORDA, TEL_X + TEL_W + BORDA, TEL_Y + TEL_H + BORDA), radius=70, fill=(42, 36, 66))
    img.paste(tela, (TEL_X, TEL_Y), mascara)
    # legenda atual
    atual, ini = legs[0][1], 0
    for tt, txt in legs:
        if t >= tt:
            atual, ini = txt, tt
    k = t - ini
    bloco(img, atual, fonte("black", 70), 150, BRANCO, alinhar="centro", largura=W - 140, alfa=suave(k * 5), escala=0.94 + 0.06 * mola(k * 4))
    # marca e "link na bio" no fim
    d.text((70, 60), "ano em reais", font=fonte("black", 38), fill=LIMA)
    if t > DUR - 4.2:
        a = suave((t - (DUR - 4.2)) * 3)
        f = fonte("black", 60)
        txt = "LINK NA BIO"
        w = d.textlength(txt, font=f)
        x, y = (W - w) / 2, 1700
        camada = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        dc = ImageDraw.Draw(camada)
        dc.rounded_rectangle((x - 76, y - 44, x + w + 76, y + 110), radius=86, fill=FUNDO + (int(255 * a),))
        dc.rounded_rectangle((x - 60, y - 28, x + w + 60, y + 94), radius=70, fill=LIMA + (int(255 * a),))
        dc.text((x, y - 6), txt, font=f, fill=PRETO + (int(255 * a),))
        img.alpha_composite(camada)
    selo_ficticio(img)
    return img


def gerar(hook):
    legs = legendas(hook)
    destino = AQUI / "saida" / f"reel_demo_{hook}.mp4"
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [ff, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
           "-f", "lavfi", "-t", f"{DUR:.2f}", "-i", "anullsrc=r=44100:cl=stereo",
           "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "19", "-preset", "medium", "-c:a", "aac", "-shortest",
           "-movflags", "+faststart", str(destino)]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    n = int(DUR * FPS)
    amostras = {int(n * f) for f in (0.03, 0.3, 0.55, 0.75, 0.97)}
    for i in range(n):
        img = quadro(i / FPS, legs).convert("RGB")
        p.stdin.write(img.tobytes())
        if i in amostras:
            img.save(AQUI / "saida" / f"quadro_demo_{hook}_{i:03d}.png")
    p.stdin.close()
    p.wait()
    print(destino, f"{DUR:.1f}s")


if __name__ == "__main__":
    for h in GANCHOS:
        gerar(h)
