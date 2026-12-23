"""Trilha do comercial do CADÊ? (reel E): batida original a 120 bpm + efeitos sincronizados com a animação.

python design/reel/comercial/trilha.py <sfx.json> <saida.wav>
  <sfx.json> vem do gerar.mjs: {"dur": 29.5, "sfx": [{"t": 1.2, "tipo": "pop", "n": 3}, ...]}
Tudo sintetizado aqui (numpy), nada de arquivo de som de terceiro.
"""
import json, sys, wave
import numpy as np

SR = 44100
dados = json.loads(open(sys.argv[1], encoding="utf-8").read())
DUR = float(dados["dur"]); SFX = dados["sfx"]
N = int((DUR + 0.6) * SR)
rng = np.random.default_rng(7)

# ---------- ferramentas ----------
def tempo(d): return np.arange(int(d * SR)) / SR
def ruido(d): return rng.uniform(-1, 1, int(d * SR))
def passa(x, baixa=None, alta=None, ordem=3):
    """Filtro sem fase (na frequência): corta acima de `baixa` e/ou abaixo de `alta`."""
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); f[0] = 1e-6
    if baixa: X = X / np.sqrt(1 + (f / baixa) ** (2 * ordem))
    if alta: X = X / np.sqrt(1 + (alta / f) ** (2 * ordem))
    return np.fft.irfft(X, len(x))
def varre(f0, f1, d, curva=1.0):
    """Seno com a frequência indo de f0 a f1."""
    t = tempo(d); u = (t / d) ** curva; f = f0 * (f1 / f0) ** u
    return np.sin(2 * np.pi * np.cumsum(f) / SR)
def cai(d, tau, ataque=0.002):
    t = tempo(d); return np.minimum(t / ataque, 1) * np.exp(-t / tau)
def serra(f, d, harm=10, desaf=0.0):
    t = tempo(d); x = np.zeros_like(t)
    for k in range(1, harm + 1):
        if f * k > 9000: break
        x += np.sin(2 * np.pi * f * k * (1 + desaf) * t) / k
    return x
def nota_hz(semitons_do_la4): return 440.0 * 2 ** (semitons_do_la4 / 12)

def poe(buf, t, x, g=1.0, pan=0.0):
    """Mistura o som x (mono) no instante t. pan: -1 esquerda, +1 direita."""
    i = int(round(t * SR))
    if i < 0: x = x[-i:]; i = 0
    if i >= len(buf): return
    x = x[: len(buf) - i]
    buf[i:i + len(x), 0] += x * g * (1 - max(0, pan) * 0.6)
    buf[i:i + len(x), 1] += x * g * (1 + min(0, pan) * 0.6)

# ---------- instrumentos ----------
def bumbo_seco():
    d = 0.34; t = tempo(d); f = 46 + 120 * np.exp(-t / 0.028)
    x = np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * 1.6) * np.exp(-t / 0.1)
    return x * 0.8 + passa(ruido(d), baixa=6000, alta=1400) * np.exp(-t / 0.006) * 0.7
def chimbal(aberto=False):
    d = 0.3 if aberto else 0.06
    return passa(ruido(d), alta=7500) * cai(d, 0.085 if aberto else 0.016, 0.0008)
def palma():
    d = 0.28; t = tempo(d); e = np.zeros_like(t)
    for a in (0.0, 0.011, 0.023): e += np.where(t >= a, np.exp(-(t - a) / 0.012), 0)
    e = e * 0.5 + np.where(t >= 0.03, np.exp(-(t - 0.03) / 0.07), 0)
    return passa(ruido(d), baixa=4200, alta=850) * e
def baixo(f):
    d = 0.24; x = serra(f, d, 14) + np.sin(2 * np.pi * f * tempo(d)) * 0.45
    return passa(x, baixa=1100) * cai(d, 0.12, 0.004)
def acorde(freqs, d=0.42, brilho=2400, tau=0.16):
    x = sum(serra(f, d, 12, 0.003) + serra(f, d, 12, -0.003) for f in freqs)
    return passa(x, baixa=brilho) * cai(d, tau, 0.004) / len(freqs)
def tecla(f, d=0.32, tau=0.1):
    t = tempo(d); return (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t) + 0.12 * np.sin(2 * np.pi * 3 * f * t)) * cai(d, tau, 0.002)

# ---------- efeitos ----------
ESCALA = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24]       # lá menor pentatônica, subindo
def fx_pop(n):
    f = nota_hz(ESCALA[n % len(ESCALA)] - 5 + (12 if n >= len(ESCALA) else 0))
    d = 0.13; t = tempo(d); g = f * (1 + 0.5 * np.exp(-t / 0.012))
    return np.sin(2 * np.pi * np.cumsum(g) / SR) * cai(d, 0.04, 0.001) + passa(ruido(d), alta=4000) * np.exp(-t / 0.003) * 0.25
def fx_tique(n):
    d = 0.035; return passa(ruido(d), baixa=6500, alta=2200 + 180 * (n % 6)) * cai(d, 0.007, 0.0005)
def fx_vush():
    d = 0.34; x = ruido(d); t = tempo(d); y = np.zeros_like(x)
    for i, (a, b) in enumerate(((500, 1400), (1100, 3200), (2400, 6500))):      # três faixas que entram uma depois da outra
        y += passa(x, baixa=b, alta=a) * np.exp(-((t - 0.11 - i * 0.05) / 0.07) ** 2)
    return y
def fx_baque():
    d = 0.3; return varre(105, 42, d, 0.6) * cai(d, 0.09, 0.002) + passa(ruido(d), baixa=900) * cai(d, 0.02) * 0.5
def fx_impacto():
    d = 1.5; t = tempo(d)
    grave = np.tanh(varre(82, 30, d, 0.45) * 2.2) * np.exp(-t / 0.3) * 0.7
    prato = passa(ruido(d), alta=3800) * np.exp(-t / 0.36) * 0.9
    corpo = passa(ruido(d), baixa=700, alta=90) * np.exp(-t / 0.08) * 0.9
    return grave + prato + corpo
def fx_bumbo():
    d = 1.3; t = tempo(d)
    return np.tanh(varre(70, 27, d, 0.4) * 2.6) * np.exp(-t / 0.3) * 0.75 + passa(ruido(d), baixa=1800, alta=120) * np.exp(-t / 0.06) * 1.1
def fx_subida(d=1.1):
    t = tempo(d); u = t / d; x = ruido(d); y = np.zeros_like(x)
    for i, (a, b) in enumerate(((300, 900), (800, 2400), (2000, 6000), (5000, 11000))):
        y += passa(x, baixa=b, alta=a) * np.exp(-((u - 0.3 - i * 0.22) / 0.26) ** 2)
    return (y * 0.8 + varre(180, 1500, d, 2.2) * 0.3) * u ** 2
def fx_plim():
    d = 0.7; t = tempo(d)
    return (np.sin(2 * np.pi * 1318.5 * t) + 0.5 * np.sin(2 * np.pi * 2637 * t) + 0.22 * np.sin(2 * np.pi * 3951 * t)) * cai(d, 0.16, 0.001)
def fx_toque():
    d = 0.07; t = tempo(d)
    return np.sin(2 * np.pi * 330 * t) * np.exp(-t / 0.012) + passa(ruido(d), alta=3000) * np.exp(-t / 0.0025) * 0.5
def fx_caixa():
    """O "ca-tchim" de caixa registradora: sacudida de moedas + dois sinos."""
    d = 0.95; t = tempo(d); y = np.zeros_like(t)
    y += passa(ruido(d), alta=5200) * np.where(t < 0.11, np.abs(np.sin(2 * np.pi * 34 * t)) * np.exp(-t / 0.07), 0) * 0.7
    for a, f, g in ((0.10, 2093.0, 0.8), (0.19, 2637.0, 1.0)):
        tt = np.clip(t - a, 0, None); sino = (np.sin(2 * np.pi * f * tt) + 0.45 * np.sin(2 * np.pi * f * 2.76 * tt) + 0.2 * np.sin(2 * np.pi * f * 5.4 * tt)) * np.exp(-tt / 0.22)
        y += np.where(t >= a, sino, 0) * g
    return y
def fx_nota(n):
    x = tecla(nota_hz([0, 3, 7, 10, 12][n % 5]), 0.5, 0.15); tq = fx_tique(n) * 0.3; x[: len(tq)] += tq
    return x
def fx_carimbo():
    d = 0.3; return varre(150, 55, d, 0.5) * cai(d, 0.05, 0.001) + passa(ruido(d), baixa=3000, alta=300) * cai(d, 0.03, 0.001) * 0.9
EFEITOS = {"pop": (fx_pop, 0.5, True), "tique": (fx_tique, 0.3, True), "vush": (fx_vush, 0.5, False), "baque": (fx_baque, 0.55, False),
           "impacto": (fx_impacto, 0.85, False), "bumbo": (fx_bumbo, 0.6, False), "subida": (fx_subida, 0.7, False), "plim": (fx_plim, 0.32, False),
           "toque": (fx_toque, 0.6, False), "caixa": (fx_caixa, 0.5, False), "nota": (fx_nota, 0.5, True), "carimbo": (fx_carimbo, 0.8, False)}

# ---------- a música ----------
BATE = 0.5                                             # 120 bpm
INICIO, QUEBRA, VOLTA, FINAL = 3.0, 23.5, 26.0, 29.0     # a batida entra no estouro da marca, para na cena da confiança e volta na oferta
ACORDES = {"Am": (-24, [-12, -9, -5]), "F": (-28, [-16, -12, -9]), "C": (-21, [-9, -5, -2]), "G": (-26, [-14, -10, -7])}   # (baixo, tríade) em semitons do lá4
def acorde_em(t):
    if t >= VOLTA: return ["F", "G", "Am", "Am"][min(3, int((t - VOLTA) / 1.0))]
    return ["Am", "F", "C", "G"][int((t - INICIO) / 2.0) % 4]

bat = np.zeros((N, 2)); mus = np.zeros((N, 2)); efx = np.zeros((N, 2))
K, CH, CHA, PA = bumbo_seco(), chimbal(), chimbal(True), palma()
chutes = []
# abertura (0 a 3 s): um coração que acelera por baixo das notificações
for t in (0.0, 0.5, 1.0, 1.5, 2.0, 2.25, 2.5, 2.625, 2.75, 2.875):
    poe(bat, t, K, 0.45 + 0.09 * t); chutes.append(t)
t0 = tempo(3.0)
zum = passa(serra(55.0, 3.0, 6), baixa=260) * (t0 / 3.0) ** 1.5
poe(mus, 0, zum, 0.3)

def trecho(a, b, palmas=True, abertos=False, toques=True, ganho=1.0, melodia=False):
    t = a
    while t < b - 1e-6:
        passo = int(round((t - INICIO) / BATE))
        poe(bat, t, K, 0.72 * ganho); chutes.append(t)
        poe(bat, t + 0.25, CHA if abertos else CH, (0.3 if abertos else 0.4) * ganho, 0.25)
        poe(bat, t + 0.125, CH, 0.17 * ganho, -0.3); poe(bat, t + 0.375, CH, 0.2 * ganho, 0.3); poe(bat, t, CH, 0.18 * ganho, -0.2)
        if palmas and passo % 2 == 1: poe(bat, t, PA, 0.95 * ganho)
        nome = acorde_em(t); grave, triade = ACORDES[nome]
        poe(mus, t + 0.25, baixo(nota_hz(grave)), 0.36 * ganho)                       # o baixo responde ao bumbo, no contratempo
        if passo % 2 == 1: poe(mus, t + 0.375, baixo(nota_hz(grave + 12)), 0.24 * ganho)
        if toques:
            fr = [nota_hz(s) for s in triade]
            if passo % 4 == 0: poe(mus, t, acorde(fr, 0.42, 3400), 0.95 * ganho, -0.25)
            if passo % 4 == 1: poe(mus, t + 0.25, acorde(fr, 0.3, 2800, 0.1), 0.7 * ganho, 0.3)
            if passo % 4 == 3: poe(mus, t, acorde(fr, 0.3, 3800, 0.12), 0.75 * ganho, 0.15)
        if melodia:                                                                  # uma frase curta por cima, sempre nas notas do acorde
            m = {0: triade[2] + 12, 1: None, 2: triade[0] + 24, 3: triade[1] + 12}[passo % 4]
            if m is not None: poe(mus, t, tecla(nota_hz(m), 0.34, 0.11), 0.3 * ganho, 0.35)
            if passo % 4 in (1, 3): poe(mus, t + 0.25, tecla(nota_hz(triade[1] + 24 if passo % 4 == 1 else triade[2] + 12), 0.3, 0.09), 0.24 * ganho, -0.35)
        t += BATE

trecho(3.0, 4.5, palmas=True, toques=True)              # a marca
trecho(4.5, 7.0, palmas=False, toques=False, ganho=0.9)  # solta o PDF: respira
trecho(7.0, 9.5, palmas=True, toques=True, melodia=True)              # pra onde foi
trecho(9.5, 14.5, palmas=True, toques=True, melodia=True)             # assinaturas
trecho(14.5, 21.0, palmas=True, abertos=True, toques=True, melodia=True)   # parcelas, meta, planilha
trecho(21.0, QUEBRA, palmas=True, abertos=True, toques=True, melodia=True)  # tudo que você recebe
for i, t in enumerate(np.arange(QUEBRA - 0.5, QUEBRA - 1e-6, 0.0625)): poe(bat, t, PA, 0.3 + 0.08 * i)     # rufo antes da quebra
# a quebra (confiança): só um tapete, e os três bumbos grandes vêm dos efeitos
d = VOLTA - QUEBRA; tq = tempo(d)
tapete = passa(sum(serra(nota_hz(s), d, 8, 0.002 * (i - 1)) for i, s in enumerate((-24, -12, -5, 0))), baixa=700) * np.minimum(tq / 0.5, 1) * np.minimum((d - tq) / 0.3, 1)
poe(mus, QUEBRA, tapete, 0.16)
poe(efx, VOLTA - 1.0, fx_subida(1.0), 0.7)
# a oferta: volta tudo, mais alto, com um arpejo por cima, e fecha num acorde
trecho(VOLTA, FINAL, palmas=True, abertos=True, toques=True, ganho=1.05)
t = VOLTA
while t < FINAL - 1e-6:
    _, triade = ACORDES[acorde_em(t)]
    for j, s in enumerate((triade[0], triade[1], triade[2], triade[1])):
        poe(mus, t + j * 0.125, tecla(nota_hz(s + 24), 0.22, 0.06), 0.26, 0.5 if j % 2 else -0.5)
    t += BATE
poe(bat, FINAL, K, 1.0); chutes.append(FINAL)
poe(mus, FINAL, acorde([nota_hz(s) for s in (-12, -9, -5, 0)], 0.9, 3600, 0.3), 1.2)
poe(mus, FINAL, baixo(nota_hz(-24)), 0.6)
poe(efx, FINAL, passa(ruido(0.9), alta=5000) * cai(0.9, 0.3, 0.002), 0.16)

# o bumbo "empurra" a música pra baixo por um instante (dá o balanço)
empurra = np.ones(N)
for t in chutes:
    i = int(t * SR); n = int(0.2 * SR); n = min(n, N - i)
    if n > 0: empurra[i:i + n] = np.minimum(empurra[i:i + n], 0.42 + 0.58 * (np.arange(n) / (0.2 * SR)) ** 0.7)
mus *= empurra[:, None]

# ---------- os efeitos da animação ----------
contagem = {}
for k, s in enumerate(SFX):
    f, g, com_n = EFEITOS[s["tipo"]]
    x = f(s.get("n", 0)) if com_n else f()
    pan = ((k % 3) - 1) * 0.35 if s["tipo"] in ("pop", "tique", "nota") else 0.0
    poe(efx, s["t"], x, g, pan); contagem[s["tipo"]] = contagem.get(s["tipo"], 0) + 1

# ---------- mistura ----------
mix = (bat * 0.8 + mus * 0.9 + efx * 1.0) * 0.62
bruto = float(np.max(np.abs(mix)))
# limitador: olha 4 ms à frente, abaixa o volume só no pico e solta devagar (sem distorcer o grave)
BL = 64; nb = len(mix) // BL + 1
pico = np.zeros(nb); a = np.abs(mix).max(1); pico[: len(a) // BL] = a[: len(a) // BL * BL].reshape(-1, BL).max(1)
pico = np.maximum.reduce([np.roll(pico, -k) for k in range(0, 4)])          # antecipa o pico (uns 4 ms)
TETO = 0.8; alvo = np.minimum(1.0, TETO / np.maximum(pico, 1e-9)); g = np.ones(nb); solta = np.exp(-BL / SR / 0.09)
for i in range(1, nb): g[i] = min(alvo[i], 1 - (1 - g[i - 1]) * solta)
ganho = np.interp(np.arange(len(mix)), np.arange(nb) * BL + BL / 2, g)
menor = float(g.min()); mix = np.tanh(mix * ganho[:, None] * 1.05)           # e um arredondado leve no fim
fim = int(DUR * SR); mix = mix[:fim]
sai = int(0.4 * SR); mix[-sai:] *= np.linspace(1, 0, sai)[:, None] ** 1.5
mix[: int(0.01 * SR)] *= np.linspace(0, 1, int(0.01 * SR))[:, None]
mix *= 0.89 / np.max(np.abs(mix))

with wave.open(sys.argv[2], "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype("<i2").tobytes())

def db(x): return 20 * np.log10(max(1e-9, float(np.sqrt(np.mean(x ** 2)))))
partes = [("gancho", 0, 3), ("marca", 3, 4.5), ("pdf", 4.5, 7), ("total", 7, 9.5), ("assinaturas", 9.5, 14.5), ("parcelas+meta+planilha", 14.5, 21), ("recebe", 21, 23.5), ("confianca", 23.5, 26), ("oferta", 26, DUR)]
print("trilha: %.1f s · pico %.2f (antes do limitador %.2f, maior redução %.1f dB) · volume médio %.1f dB · efeitos %s" % (DUR, np.max(np.abs(mix)), bruto, 20 * np.log10(menor), db(mix), contagem))
print("por trecho (dB): " + " · ".join("%s %.1f" % (n, db(mix[int(a * SR):int(b * SR)])) for n, a, b in partes))
