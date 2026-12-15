"""Gera os dois reels de lançamento do Ano em Reais (1080x1920, 30 fps, sem voz).

    python reels/gerar_reels.py            -> os dois
    python reels/gerar_reels.py perfil     -> só um

Dados fictícios, avisados na tela o tempo todo. Saída em reels/saida/.
"""
import math
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1080, 1920, 30
AQUI = Path(__file__).resolve().parent
SAIDA = AQUI / "saida"
FONTES = Path("C:/Windows/Fonts")
PRETO, FUNDO, LIMA, BRANCO = (16, 12, 28), (15, 11, 26), (198, 244, 50), (246, 242, 255)


def fonte(peso, tam):
    nome = {"black": "seguibl.ttf", "bold": "segoeuib.ttf", "semi": "seguisb.ttf"}[peso]
    return ImageFont.truetype(str(FONTES / nome), tam)


def hexa(c):
    c = c.lstrip("#")
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))


def suave(t):  # 0..1 com saída macia
    t = max(0.0, min(1.0, t))
    return 1 - (1 - t) ** 3


def mola(t):  # passa um pouco e volta
    t = max(0.0, min(1.0, t))
    return 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2 if t < 1 else 1.0


def quebrar(d, texto, f, largura):
    linhas = []
    for par in texto.split("\n"):
        linha = ""
        for p in par.split(" "):
            t = (linha + " " + p).strip()
            if d.textlength(t, font=f) > largura and linha:
                linhas.append(linha)
                linha = p
            else:
                linha = t
        linhas.append(linha)
    return linhas


def bloco(img, texto, f, y, cor, alinhar="esq", largura=W - 180, entre=1.05, alfa=1.0, escala=1.0, x0=90):
    """Desenha texto quebrado. Com escala != 1 desenha numa camada e redimensiona (efeito pop)."""
    d = ImageDraw.Draw(img)
    linhas = quebrar(d, texto, f, largura)
    alt = int(f.size * entre)
    total = alt * len(linhas)
    if escala == 1.0 and alfa >= 1.0:
        for i, l in enumerate(linhas):
            w = d.textlength(l, font=f)
            x = x0 if alinhar == "esq" else (W - w) / 2
            d.text((x, y + i * alt), l, font=f, fill=cor)
        return y + total
    camada = Image.new("RGBA", (W, total + 40), (0, 0, 0, 0))
    dc = ImageDraw.Draw(camada)
    for i, l in enumerate(linhas):
        w = dc.textlength(l, font=f)
        x = x0 if alinhar == "esq" else (W - w) / 2
        dc.text((x, i * alt), l, font=f, fill=cor + (int(255 * max(0, min(1, alfa))),))
    if escala != 1.0:
        nw, nh = max(1, int(W * escala)), max(1, int((total + 40) * escala))
        camada = camada.resize((nw, nh), Image.LANCZOS)
        px = (W - nw) // 2 if alinhar == "centro" else int(x0 - x0 * escala)
        py = int(y + (total - nh) / 2)
    else:
        px, py = 0, y
    img.alpha_composite(camada, (px, py))
    return y + total


def selo_ficticio(img):
    d = ImageDraw.Draw(img)
    f = fonte("bold", 30)
    txt = "DADOS FICTÍCIOS"
    w = d.textlength(txt, font=f)
    x, y = W - w - 90, 70
    d.rounded_rectangle((x - 22, y - 12, x + w + 22, y + 46), radius=30, fill=(0, 0, 0, 120))
    d.text((x, y - 4), txt, font=f, fill=(255, 255, 255, 230))


def marca(img, cor=LIMA):
    ImageDraw.Draw(img).text((90, 66), "ano em reais", font=fonte("black", 40), fill=cor)


def tela(cor):
    return Image.new("RGBA", (W, H), hexa(cor) + (255,) if isinstance(cor, str) else cor + (255,))


def brl(v, casas=2):
    s = f"{v:,.{casas}f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return "R$ " + s


def cta(img, t, titulo):
    """Fecho comum: chamada + link na bio."""
    d = ImageDraw.Draw(img)
    y = bloco(img, titulo, fonte("black", 112), 560, BRANCO, alfa=suave(t * 3), escala=0.9 + 0.1 * suave(t * 3))
    bloco(img, "Grátis. Você solta a fatura do Nubank e vê em 2 minutos.", fonte("semi", 52), y + 50, (205, 196, 235), alfa=suave(t * 3 - 0.5))
    if t > 0.35:
        a = suave((t - 0.35) * 4)
        f = fonte("black", 64)
        txt = "LINK NA BIO"
        w = d.textlength(txt, font=f)
        x, yy = (W - w) / 2, 1360
        d.rounded_rectangle((x - 60, yy - 30, x + w + 60, yy + 100), radius=70, fill=LIMA + (int(255 * a),))
        d.text((x, yy - 6), txt, font=f, fill=PRETO + (int(255 * a),))
        bloco(img, "o extrato não sai do seu celular", fonte("semi", 40), 1530, (185, 176, 214), alinhar="centro", alfa=a)


# ---------------------------------------------------------------- reel 1: o perfil
def reel_perfil(t):
    if t < 2.4:  # gancho
        img = tela(FUNDO)
        marca(img)
        k = t / 2.4
        y = bloco(img, "Soltei a fatura do Nubank", fonte("semi", 62), 640, (205, 196, 235), alfa=suave(k * 4))
        bloco(img, "e descobri quem eu fui em 2026.", fonte("black", 118), y + 30, BRANCO, alfa=suave(k * 4 - 0.6), escala=0.92 + 0.08 * suave(k * 4 - 0.6))
    elif t < 7.4:  # fatos em sequência
        fatos = [
            ("#ff5a36", "172", "pedidos de delivery", "3,4 por semana"),
            ("#3d5afe", "126", "corridas de app", "R$ 3.876 rodando"),
            ("#a259ff", "8", "cobranças pingando todo mês", "academia, streaming, clube do vinho…"),
            ("#ff4fa3", "novembro", "foi o mês mais caro", "R$ 6.305 só nele"),
        ]
        i = min(3, int((t - 2.4) / 1.25))
        k = (t - 2.4 - i * 1.25) / 1.25
        cor, grande, meio, pe = fatos[i]
        img = tela(cor)
        escuro = cor in ("#3d5afe", "#a259ff")
        tinta = BRANCO if escuro else PRETO
        y = bloco(img, grande, fonte("black", 250 if len(grande) <= 4 else 170), 600, tinta, escala=0.6 + 0.4 * mola(k * 2.2))
        y = bloco(img, meio, fonte("black", 84), y + 10, tinta, alfa=suave(k * 4 - 0.3))
        bloco(img, pe, fonte("semi", 52), y + 24, tinta, alfa=suave(k * 4 - 0.8))
        marca(img, tinta)
        # bolinhas de progresso
        d = ImageDraw.Draw(img)
        for j in range(4):
            d.rounded_rectangle((90 + j * 130, 1700, 90 + j * 130 + 110, 1712), radius=6, fill=tinta + ((255 if j <= i else 70),))
    elif t < 10.6:  # a revelação
        k = (t - 7.4) / 3.2
        img = tela("#7b3fe4")
        for j in range(8):  # brilho atrás, uma camada por anel pra somar transparência
            r = 520 - j * 55 + 30 * math.sin(t * 3 + j)
            anel = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            ImageDraw.Draw(anel).ellipse((W / 2 - r, 820 - r, W / 2 + r, 820 + r), fill=(255, 255, 255, 14))
            img.alpha_composite(anel)
        bloco(img, "MEU PERFIL DE 2026", fonte("bold", 44), 520, LIMA, alinhar="centro", alfa=suave(k * 5))
        y = bloco(img, "Assinante de tudo", fonte("black", 150), 610, BRANCO, alinhar="centro", escala=0.3 + 0.7 * mola(k * 2.6 - 0.25) if k > 0.1 else 0.3, alfa=suave(k * 6 - 0.5))
        bloco(img, "Streaming, app, academia…\nse tem plano mensal, eu tenho.", fonte("semi", 56), y + 50, (235, 228, 255), alinhar="centro", alfa=suave(k * 4 - 1.6))
        marca(img)
    else:  # fecho
        img = tela(FUNDO)
        marca(img)
        cta(img, (t - 10.6) / 3.0, "E você, quem foi em 2026?")
    selo_ficticio(img)
    return img


# ---------------------------------------------------------------- reel 2: a cobrança que vira ano
ITENS = [("Academia", 129.90), ("Clube do vinho", 99.90), ("Streaming 1", 44.90), ("Streaming 2", 43.90),
         ("Streaming 3", 26.90), ("Música", 23.90), ("Frete grátis", 19.90), ("Nuvem do celular", 14.90)]


def reel_pingando(t):
    if t < 2.6:  # gancho
        img = tela(FUNDO)
        marca(img)
        k = t / 2.6
        y = bloco(img, "R$ 129,90 por mês", fonte("black", 120), 640, BRANCO, escala=0.85 + 0.15 * mola(k * 3))
        bloco(img, "parece pouco, né?", fonte("semi", 72), y + 30, (205, 196, 235), alfa=suave(k * 4 - 1))
    elif t < 5.8:  # x12
        k = (t - 2.6) / 3.2
        img = tela("#a259ff")
        marca(img, BRANCO)
        bloco(img, "Academia que você não vai desde março", fonte("semi", 54), 480, BRANCO, alfa=suave(k * 5))
        bloco(img, "× 12 meses =", fonte("black", 90), 640, (40, 20, 80), alfa=suave(k * 5 - 0.5))
        v = 129.90 * 12 * suave((k - 0.25) * 2.2)
        y = bloco(img, brl(v), fonte("black", 140), 780, LIMA if k > 0.7 else BRANCO, largura=W - 120, escala=1.0 + (0.08 * mola((k - 0.7) * 4) - 0.08 if k > 0.7 else 0))
        bloco(img, "por ano", fonte("black", 90), y + 20, BRANCO, alfa=suave((k - 0.7) * 4))
    elif t < 9.6:  # era só uma
        k = (t - 5.8) / 3.8
        img = tela(FUNDO)
        marca(img)
        bloco(img, "E era só uma.", fonte("black", 104), 300, BRANCO, alfa=suave(k * 6))
        d = ImageDraw.Draw(img)
        fn, fv = fonte("bold", 50), fonte("black", 50)
        mostrados = int(max(0, (k - 0.12) * 1.3) * len(ITENS) * 1.4)
        soma = 0.0
        for j, (nome, v) in enumerate(ITENS[:min(len(ITENS), mostrados)]):
            yy = 470 + j * 112
            d.rounded_rectangle((90, yy, W - 90, yy + 92), radius=24, fill=(36, 28, 64, 255))
            d.text((126, yy + 16), nome, font=fn, fill=BRANCO)
            txt = brl(v) + "/mês"
            d.text((W - 126 - d.textlength(txt, font=fv), yy + 16), txt, font=fv, fill=LIMA)
            soma += v
        if mostrados >= len(ITENS):
            bloco(img, "todo mês, no cartão", fonte("semi", 52), 1400, (185, 176, 214), alinhar="centro")
    elif t < 12.4:  # o total
        k = (t - 9.6) / 2.8
        img = tela("#ef476f")
        marca(img, BRANCO)
        total = sum(v for _, v in ITENS) * 12
        bloco(img, "Juntas, por ano:", fonte("bold", 64), 560, BRANCO, alfa=suave(k * 5))
        bloco(img, brl(total * suave(k * 2.2), 0), fonte("black", 190), 690, BRANCO, escala=1.0 + (0.08 * mola((k - 0.5) * 4) - 0.08 if k > 0.5 else 0))
        bloco(img, "pingando sem você perceber.", fonte("black", 76), 940, PRETO, alfa=suave((k - 0.45) * 4))
    else:  # fecho
        img = tela(FUNDO)
        marca(img)
        cta(img, (t - 12.4) / 3.2, "O que tá pingando no seu cartão?")
    selo_ficticio(img)
    return img


# quadros salvos pra conferir (número do quadro, 30 por segundo)
AMOSTRAS = {"perfil": (60, 110, 300, 400), "pingando": (70, 160, 270, 440)}
REELS = {"perfil": (reel_perfil, 13.6), "pingando": (reel_pingando, 15.6)}


def gerar(nome):
    func, dur = REELS[nome]
    SAIDA.mkdir(exist_ok=True)
    destino = SAIDA / f"reel_{nome}.mp4"
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [ff, "-y", "-loglevel", "error",
           "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
           "-f", "lavfi", "-t", str(dur), "-i", "anullsrc=r=44100:cl=stereo",
           "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "19", "-preset", "medium",
           "-c:a", "aac", "-shortest", "-movflags", "+faststart", str(destino)]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    n = int(dur * FPS)
    for i in range(n):
        img = func(i / FPS).convert("RGB")
        p.stdin.write(img.tobytes())
        if i in AMOSTRAS[nome]:
            img.save(SAIDA / f"quadro_{nome}_{i:03d}.png")
    p.stdin.close()
    p.wait()
    print(destino, f"{dur}s")


if __name__ == "__main__":
    for nome in (sys.argv[1:] or REELS.keys()):
        gerar(nome)
