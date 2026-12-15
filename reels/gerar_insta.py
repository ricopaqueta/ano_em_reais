"""Kit do Instagram: foto de perfil, capas dos destaques e o carrossel "como pegar a fatura".

    python reels/gerar_insta.py    -> reels/saida/insta/
"""
from pathlib import Path

from PIL import Image, ImageDraw

from gerar_reels import BRANCO, FUNDO, LIMA, PRETO, bloco, fonte, hexa

SAIDA = Path(__file__).resolve().parent / "saida" / "insta"
ROXO = (124, 92, 255)


def centro(d, texto, f, y, cor, W):
    w = d.textlength(texto, font=f)
    d.text(((W - w) / 2, y), texto, font=f, fill=cor)


def foto_perfil():
    """Instagram corta em círculo: tudo dentro do círculo central."""
    S = 1080
    img = Image.new("RGB", (S, S), LIMA)
    d = ImageDraw.Draw(img)
    # moeda escura com R$
    d.ellipse((150, 150, S - 150, S - 150), fill=PRETO)
    f = fonte("black", 330)
    w = d.textlength("R$", font=f)
    d.text(((S - w) / 2, S / 2 - 250), "R$", font=f, fill=LIMA)
    # gota "pingando" embaixo
    cx, cy = S / 2, 760
    d.polygon([(cx, cy - 70), (cx - 42, cy + 5), (cx + 42, cy + 5)], fill=LIMA)
    d.ellipse((cx - 44, cy - 20, cx + 44, cy + 68), fill=LIMA)
    img.save(SAIDA / "foto_perfil.png")


def capas_destaque():
    """Capas dos destaques (1080x1920, o Instagram mostra o círculo do meio)."""
    capas = [("COMO USA", "?"), ("SEGURO", "🔒"), ("EXEMPLOS", "R$"), ("PLANO", "✂")]
    for nome, simbolo in capas:
        img = Image.new("RGB", (1080, 1920), FUNDO)
        d = ImageDraw.Draw(img)
        d.ellipse((240, 660, 840, 1260), fill=LIMA)
        if simbolo in ("?", "R$"):
            f = fonte("black", 300 if simbolo == "?" else 230)
            w = d.textlength(simbolo, font=f)
            d.text(((1080 - w) / 2, 780 if simbolo == "?" else 815), simbolo, font=f, fill=PRETO)
        elif simbolo == "🔒":  # cadeado desenhado
            d.rounded_rectangle((420, 930, 660, 1110), radius=26, fill=PRETO)
            d.arc((450, 790, 630, 990), start=180, end=360, fill=PRETO, width=34)
            d.line((467, 890, 467, 935), fill=PRETO, width=34)
            d.line((613, 890, 613, 935), fill=PRETO, width=34)
            d.ellipse((522, 990, 558, 1026), fill=LIMA)
        else:  # tesoura simplificada: dois aros e duas lâminas
            d.ellipse((420, 1000, 520, 1100), outline=PRETO, width=26)
            d.ellipse((560, 1000, 660, 1100), outline=PRETO, width=26)
            d.line((490, 1010, 640, 790), fill=PRETO, width=30)
            d.line((590, 1010, 440, 790), fill=PRETO, width=30)
        img.save(SAIDA / f"destaque_{nome.lower().replace(' ', '_')}.png")


def carrossel():
    """4:5, fixado no perfil: tira a dúvida que mais trava (como exportar a fatura)."""
    W, H = 1080, 1350
    slides = [
        ("COMO USAR · 1 MINUTO", "Como pegar a fatura do Nubank pra ver o seu ano", "São 3 passos e leva 1 minuto.", LIMA, PRETO),
        ("PASSO 1", "Abre o app e toca em Cartão de crédito", "Depois em Faturas e escolhe o mês.", ROXO, BRANCO),
        ("PASSO 2", "Toca em Exportar e escolhe CSV", "O arquivo chega no seu e-mail. Faz com os meses que quiser.", ROXO, BRANCO),
        ("PASSO 3", "Abre o link da bio e escolhe os arquivos", "Pode escolher vários de uma vez. Quer o Pix e o débito também? Conta → Pedir extrato → CSV.", ROXO, BRANCO),
        ("POR QUE É SEGURO", "O extrato não sai do seu celular", "A conta é feita no seu aparelho. Nada é enviado. Testa: abre a página, liga o modo avião e solta o arquivo.", FUNDO, BRANCO),
    ]
    for i, (kicker, titulo, texto, fundo, tinta) in enumerate(slides, 1):
        img = Image.new("RGBA", (W, H), fundo + (255,))
        d = ImageDraw.Draw(img)
        destaque = PRETO if fundo == LIMA else LIMA
        d.text((90, 90), "ano em reais", font=fonte("black", 40), fill=destaque)
        d.text((W - 90 - d.textlength(f"{i}/{len(slides)}", font=fonte("bold", 36)), 94), f"{i}/{len(slides)}", font=fonte("bold", 36), fill=tinta)
        bloco(img, kicker, fonte("bold", 40), 440, destaque)
        y = bloco(img, titulo, fonte("black", 96 if i == 1 else 88), 510, tinta)
        bloco(img, texto, fonte("semi", 48), y + 40, tinta if fundo != FUNDO else (205, 196, 235))
        if i == 1:
            d.rounded_rectangle((90, 1130, 420, 1220), radius=50, fill=PRETO)
            d.text((130, 1142), "Arrasta →", font=fonte("black", 48), fill=LIMA)
        img.convert("RGB").save(SAIDA / f"carrossel_{i}.png")


if __name__ == "__main__":
    SAIDA.mkdir(parents=True, exist_ok=True)
    foto_perfil()
    capas_destaque()
    carrossel()
    print("ok", sorted(p.name for p in SAIDA.iterdir()))
