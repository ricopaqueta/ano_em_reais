"""Peças do Instagram do CADÊ? (1080x1350). python design/ig/gerar.py -> design/ig/html/*.html; render com design/ig/render.sh"""
from pathlib import Path
import html
AQUI = Path(__file__).parent; SAIDA = AQUI / "html"; SAIDA.mkdir(exist_ok=True)
GRAO = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .35 0 0 0 0 .22 0 0 0 0 .1 0 0 0 .14 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")"
GRAO_E = GRAO.replace("0 0 0 0 .35 0 0 0 0 .22 0 0 0 0 .1 0 0 0 .14 0", "0 0 0 0 1 0 0 0 0 .95 0 0 0 0 .85 0 0 0 .08 0")
CSS = """
@font-face { font-family: "Inter Tight"; src: url("../../../fontes/inter-tight.woff2") format("woff2"); font-weight: 100 900; }
@font-face { font-family: "Instrument Serif"; src: url("../../../fontes/instrument-serif-italic.woff2") format("woff2"); font-style: italic; }
*{box-sizing:border-box} html,body{margin:0;width:1080px;height:1350px;overflow:hidden}
body{position:relative;background:#f3ecdd GRAO;color:#16130f;font-family:"Inter Tight",Arial,sans-serif}
body.preto{background:#16130f GRAOE;color:#f6f0e4}
.faixa{background:#e2231a;color:#fff;font:800 27px "Inter Tight";letter-spacing:.2em;padding:20px 72px;display:flex;justify-content:space-between}
.w{padding:0 72px}
.meio{position:absolute;left:0;right:0;top:150px;bottom:170px;display:flex;flex-direction:column;justify-content:center}
.meio h1{font-size:122px}
.meio .etq{align-self:flex-start}
.meio .sub{font-size:44px}
.mast{display:flex;align-items:center;gap:16px;font:900 112px/1 "Inter Tight";letter-spacing:-.055em;padding:30px 0 20px;border-bottom:9px solid currentColor;box-shadow:0 14px 0 -11px currentColor}
.mast b{display:grid;place-items:center;width:104px;height:116px;background:#ffd23f;color:#16130f;border:6px solid #16130f;border-radius:18px;font-size:92px;letter-spacing:0}
.mini{position:absolute;left:72px;top:60px;display:flex;align-items:center;gap:12px;font:900 40px "Inter Tight";letter-spacing:-.04em}
.mini b{display:grid;place-items:center;width:50px;height:54px;background:#ffd23f;color:#16130f;border:4px solid #16130f;border-radius:10px;font-size:40px}
.pag{position:absolute;right:72px;top:72px;font:800 26px "Inter Tight";letter-spacing:.14em;opacity:.55}
h1{font:900 104px/.95 "Inter Tight";letter-spacing:-.05em;margin:0}
h1 em,.it{font:italic 400 1.1em "Instrument Serif",serif;letter-spacing:-.01em;background:linear-gradient(180deg,transparent 55%,#ffd23f 55%,#ffd23f 92%,transparent 92%);padding:0 .08em;-webkit-box-decoration-break:clone;box-decoration-break:clone}
body.preto h1 em,body.preto .it{background:none;color:#ffd23f}
.sub{font:600 40px/1.3 "Inter Tight";color:#4f473b;margin:34px 0 0}
body.preto .sub{color:#c2b8a6}
.carimbo{position:absolute;color:#e2231a;border:7px solid #e2231a;outline:2px solid #e2231a;outline-offset:-17px;padding:14px 30px;font:900 40px "Inter Tight";letter-spacing:.14em;opacity:.92;white-space:nowrap}
.pe{position:absolute;left:72px;right:72px;bottom:64px;display:flex;justify-content:space-between;align-items:center;font:700 30px "Inter Tight"}
.seta{background:#ffd23f;color:#16130f;border:5px solid #16130f;box-shadow:7px 7px 0 #16130f;padding:14px 26px;border-radius:14px;font:900 34px "Inter Tight"}
.etq{display:inline-block;background:#e2231a;color:#fff;font:800 28px "Inter Tight";letter-spacing:.16em;padding:10px 18px;border-radius:3px}
/* cartaz de procurado */
.proc{text-align:center;font:900 168px/1 "Inter Tight";letter-spacing:-.02em;margin:150px 0 0}
.ficha{margin:26px 72px 0;display:grid;grid-template-columns:330px 1fr;gap:34px;align-items:center}
.foto{height:330px;border:6px solid #16130f;background:repeating-linear-gradient(180deg,#e7dcc5 0 40px,#dccfb4 40px 42px);display:grid;place-items:center;font-size:190px;position:relative}
.nome{font:900 72px/.98 "Inter Tight";letter-spacing:-.045em}
.fat{position:absolute;left:72px;right:72px;bottom:170px;background:#fff;border:4px solid #16130f;box-shadow:10px 10px 0 #16130f;padding:22px 34px;font:600 33px "Inter Tight";transform:rotate(-1.5deg)}
.fat div{display:flex;justify-content:space-between;padding:11px 0;border-bottom:2px dashed #c2b8a6}
.fat div:last-child{border:0}
.fat .ach{position:relative}
.fat .ach::after{content:"";position:absolute;inset:-6px -18px;border:6px solid #e2231a;border-radius:50%;transform:rotate(-2deg)}
.fat .ach i{font:italic 400 38px "Instrument Serif";color:#e2231a;margin-left:18px}
.grade{position:absolute;left:72px;right:72px;bottom:180px;display:grid;grid-template-columns:repeat(8,1fr);gap:12px}
.grade div{aspect-ratio:1;border:5px solid #16130f;background:repeating-linear-gradient(180deg,#e7dcc5 0 30px,#dccfb4 30px 32px);display:grid;place-items:center;font-size:60px}
.selos{position:absolute;left:72px;right:72px;bottom:190px;display:flex;flex-direction:column;gap:22px}
.selos div{border:5px solid #16130f;border-radius:14px;padding:20px 28px;font:900 44px "Inter Tight";letter-spacing:-.02em;background:#fff;display:flex;gap:20px;align-items:center}
.selos b{color:#e2231a;font-size:50px}
.linhas{margin:36px 72px 0;border-top:5px solid #16130f}
.linha{display:grid;grid-template-columns:270px 1fr;gap:20px;padding:20px 0;border-bottom:2px solid #16130f;font:600 34px/1.3 "Inter Tight"}
.linha b{font:900 26px "Inter Tight";letter-spacing:.16em;color:#e2231a;padding-top:6px}
""".replace("GRAOE", GRAO_E).replace("GRAO", GRAO)

def pagina(nome, corpo, preto=False):
    (SAIDA / f"{nome}.html").write_text(f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body class="{"preto" if preto else ""}">{corpo}</body></html>', encoding="utf-8")

def mini(n=None, total=None):
    return '<div class="mini">CADÊ<b>?</b></div>' + (f'<div class="pag">{n}/{total}</div>' if n else "")

# ---------- POST 1: OS SUSPEITOS (carrossel de 10) ----------
SUSPEITOS = [
 ("🛵", "Lenda do delivery", "O motoboy já sabe o caminho da sua casa de olho fechado.", "iFood, Rappi, Zé Delivery"),
 ("🚗", "Cliente VIP do app de corrida", "Andar a pé? Só até a porta do carro.", "Uber, 99"),
 ("🔁", "Assinante de tudo", "Streaming, app, academia… se tem plano mensal, você tem.", "Netflix, Spotify, iCloud, academia"),
 ("📦", "Carrinho sempre cheio", "Seu porteiro reconhece o barulho da sua encomenda.", "Shein, Shopee, Mercado Livre, Amazon"),
 ("🍻", "Vida social em dia", "Bar, restaurante, padaria: você tem mesa cativa na cidade.", "bar, restaurante, padaria"),
 ("💸", "Banco Central dos amigos", "Pix pra cá, Pix pra lá. Metade dos seus contatos te deve um obrigado.", "Pix, Pix, Pix"),
 ("🎰", "Torcida da bet", "O seu ano teve mais palpite que muita mesa de bar.", "casa de aposta"),
 ("🏦", "Patrocínio oficial do banco", "Juros, IOF e tarifa: o banco agradece a parceria.", "juros, IOF, anuidade, tarifa"),
]
T = len(SUSPEITOS) + 2
pagina("p1_01", f'''<div class="faixa"><span>EDIÇÃO Nº 001</span><span>OS MAIS PROCURADOS</span></div>
<div class="w"><div class="mast">CADÊ<b>?</b></div>
<p class="etq" style="margin-top:56px">INVESTIGAÇÃO NA FATURA</p>
<h1 style="margin-top:26px">Os 8 suspeitos que esvaziam o seu <em>cartão.</em></h1>
<p class="sub">Um deles é você. O outro é aquele amigo que você vai marcar.</p></div>
<div class="carimbo" style="right:80px;top:150px;transform:rotate(9deg)">PROCURADOS</div>
<div class="grade"><div>🛵</div><div>🚗</div><div>🔁</div><div>📦</div><div>🍻</div><div>💸</div><div>🎰</div><div>🏦</div></div>
<div class="pe"><span>🔒 a fatura não sai do seu celular</span><span class="seta">ARRASTA →</span></div>''')
for i, (emo, nome, crime, pista) in enumerate(SUSPEITOS):
    pagina(f"p1_{i+2:02d}", f'''{mini(i + 2, T)}
<div class="proc">PROCURADO</div>
<div class="ficha"><div class="foto">{emo}</div><div><p class="etq" style="font-size:24px">SUSPEITO Nº {i+1:03d}</p><div class="nome" style="margin-top:18px">{html.escape(nome)}</div></div></div>
<div class="linhas">
<div class="linha"><b>CRIME</b><span>{html.escape(crime)}</span></div>
<div class="linha"><b>PISTA NA FATURA</b><span>{html.escape(pista)}</span></div>
<div class="linha"><b>RECOMPENSA</b><span>o seu dinheiro de volta</span></div></div>
<div class="carimbo" style="right:110px;bottom:190px;transform:rotate(-8deg);font-size:46px">É VOCÊ?</div>
<div class="pe" style="font-size:28px;color:#4f473b"><span>marca quem é 👇</span><span>@cade.fatura</span></div>''')
pagina(f"p1_{T:02d}", f'''{mini(T, T)}
<div class="w meio"><p class="etq">CASO ABERTO</p>
<h1 style="margin-top:30px">Qual suspeito é <em>você?</em></h1>
<p class="sub" style="color:#c2b8a6">Solta a fatura do cartão e o CADÊ? te mostra em 1 minuto. Grátis, sem cadastro, de qualquer banco.</p>
<p class="sub" style="color:#f6f0e4;font-weight:800">🔒 A fatura não sai do seu celular.</p></div>
<div class="pe"><span style="color:#c2b8a6">link na bio</span><span class="seta">@cade.fatura</span></div>''', preto=True)

# ---------- POST 2: CASO Nº 001, A ASSINATURA FANTASMA (7) ----------
caso = [
 ("Toda fatura tem um suspeito que <em>ninguém vê.</em>", "Ele não faz barulho. Não chama atenção. E nunca falta."),
 ("Ele é <em>pequeno.</em>", "R$ 29,90. Menos que um lanche. Quem vai ligar?"),
 ("Ele é <em>pontual.</em>", "Todo mês, no mesmo dia. Mais fiel que muito relacionamento."),
 ("Ele se esconde <em>no meio da multidão.</em>", "Entre o mercado, o Uber e o iFood, ninguém repara nele."),
 ("Em 12 meses: <em>R$&nbsp;358.</em>", "E ele quase nunca anda sozinho."),
]
pagina("p2_01", f'''<div class="faixa"><span>CASO Nº 001</span><span>ARQUIVO CONFIDENCIAL</span></div>
<div class="w"><div class="mast">CADÊ<b>?</b></div>
<h1 style="margin-top:80px">O caso da assinatura <em>fantasma.</em></h1>
<p class="sub">Ela tá no seu cartão agora. E você nem lembra que assinou.</p></div>
<div class="carimbo" style="right:80px;top:150px;transform:rotate(8deg)">CONFIDENCIAL</div>
<div class="fat"><div><span>MERCADO</span><span>R$ 312,40</span></div><div><span>UBER *TRIP</span><span>R$ 23,90</span></div><div><span>IFOOD *PEDIDO</span><span>R$ 58,70</span></div><div class="ach"><span>???? *MENSAL<i>← quem é você?</i></span><span>R$ 29,90</span></div><div><span>POSTO</span><span>R$ 180,00</span></div></div>
<div class="pe"><span>👀 lê até o fim</span><span class="seta">ARRASTA →</span></div>''')
for i, (t, s) in enumerate(caso):
    pagina(f"p2_{i+2:02d}", f'''{mini(i + 2, 7)}
<div class="w meio"><p class="etq">PISTA {i+1}</p><h1 style="margin-top:30px">{t}</h1><p class="sub">{s}</p></div>
<div class="pe" style="font-size:28px;color:#4f473b"><span>CASO Nº 001</span><span>@cade.fatura</span></div>''', preto=(i == 4))
pagina("p2_07", f'''{mini(7, 7)}
<div class="w meio"><p class="etq">ABRE O SEU CASO</p>
<h1 style="margin-top:30px">Quantos fantasmas moram na <em>sua fatura?</em></h1>
<p class="sub" style="color:#c2b8a6">O CADÊ? acha tudo que pinga no seu cartão todo mês. Grátis, em 1 minuto.</p>
<p class="sub" style="color:#f6f0e4;font-weight:800">🔒 A fatura não sai do seu celular.</p></div>
<div class="pe"><span style="color:#c2b8a6">link na bio</span><span class="seta">@cade.fatura</span></div>''', preto=True)

# ---------- POST 3: COMO A GENTE INVESTIGA SEM VER A SUA FATURA (5) ----------
conf = [
 ("A gente investiga a sua fatura. <em>Mas não vê.</em>", "Parece mágica. É só tecnologia do jeito certo."),
 ("O PDF é lido <em>aí no seu celular.</em>", "Ele não é enviado pra lugar nenhum. Nem pra gente."),
 ("Não pede senha do banco. <em>Nem cadastro.</em>", "Você só escolhe o PDF que o banco já te manda por e-mail."),
 ("Duvida? <em>Testa.</em>", "Abre o site, liga o modo avião e só depois escolhe a fatura. Funciona igual. Sem internet, não tem pra onde mandar nada."),
]
pagina("p3_01", f'''<div class="faixa"><span>NOTA DA REDAÇÃO</span><span>PRIVACIDADE</span></div>
<div class="w"><div class="mast">CADÊ<b>?</b></div>
<h1 style="margin-top:80px">A gente investiga, <em>mas não fofoca.</em></h1>
<p class="sub">Como o CADÊ? lê a sua fatura sem nunca ver a sua fatura.</p></div>
<div class="carimbo" style="right:80px;top:150px;transform:rotate(-7deg)">SIGILO</div>
<div class="selos"><div><b>✕</b>sem senha do banco</div><div><b>✕</b>sem cadastro</div><div><b>✕</b>sem enviar a fatura pra ninguém</div></div>
<div class="pe"><span>🔒 salva esse post</span><span class="seta">ARRASTA →</span></div>''')
for i, (t, s) in enumerate(conf):
    pagina(f"p3_{i+2:02d}", f'''{mini(i + 2, 6)}
<div class="w meio"><p class="etq">{i+1} DE 4</p><h1 style="margin-top:30px">{t}</h1><p class="sub">{s}</p></div>
<div class="pe" style="font-size:28px;color:#4f473b"><span>NOTA DA REDAÇÃO</span><span>@cade.fatura</span></div>''')
pagina("p3_06", f'''{mini(6, 6)}
<div class="w meio"><p class="etq">AGORA É COM VOCÊ</p>
<h1 style="margin-top:30px">Você sabe quanto gastou. <em>Mas sabe com o quê?</em></h1>
<p class="sub" style="color:#c2b8a6">Grátis, sem cadastro, fatura de qualquer banco.</p></div>
<div class="pe"><span style="color:#c2b8a6">link na bio</span><span class="seta">@cade.fatura</span></div>''', preto=True)
print("ok", len(list(SAIDA.glob("*.html"))))
