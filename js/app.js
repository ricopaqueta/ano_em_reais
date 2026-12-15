/* As telas: arquivo → contagem → história → card → oferta → completo. */
(function () {
  "use strict";
  var C = window.CONFIG || {};
  var $ = function (s) { return document.querySelector(s); };
  var brl0 = function (v) { return "R$ " + Math.round(v).toLocaleString("pt-BR"); };
  var brl = function (v) { return "R$ " + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var SITE = (C.SITE || "@anoemreais").replace(/^www\./, "");
  var EH_PERFIL = SITE.charAt(0) === "@";

  var estado = { r: null, exemplo: false, slides: [], i: 0, marcas: {} };

  // contagem de eventos (só o nome do evento; nenhum dado do extrato sai daqui)
  function marcar(evento) {
    try { if (window.umami && C.UMAMI_ID) window.umami.track(evento + (estado.exemplo ? "_exemplo" : "")); } catch (e) {}
  }
  if (C.UMAMI_ID) {
    var s = document.createElement("script");
    s.defer = true; s.src = "https://cloud.umami.is/script.js"; s.setAttribute("data-website-id", C.UMAMI_ID);
    document.head.appendChild(s);
  }

  // ---------------- navegação ----------------
  function ir(id) {
    document.querySelectorAll(".tela").forEach(function (t) { t.hidden = t.id !== id; });
    document.body.classList.toggle("em-historia", id === "historia");
    window.scrollTo(0, 0);
    if (id === "arquivo" && window.PrecarregarPDF) window.PrecarregarPDF();
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-ir]");
    if (b) { e.preventDefault(); ir(b.getAttribute("data-ir")); }
  });

  // ---------------- exemplo ----------------
  document.querySelector("[data-exemplo]").addEventListener("click", function () {
    estado.exemplo = true;
    comecar(Nucleo.analisar(Nucleo.exemplo()));
  });

  // ---------------- arquivos ----------------
  var entrada = $("#entrada"), soltar = $("#soltar"), erro = $("#erro");
  entrada.addEventListener("change", function () { if (entrada.files.length) lerArquivos(entrada.files); });
  ["dragenter", "dragover"].forEach(function (ev) { soltar.addEventListener(ev, function (e) { e.preventDefault(); soltar.classList.add("arrastando"); }); });
  ["dragleave", "drop"].forEach(function (ev) { soltar.addEventListener(ev, function () { soltar.classList.remove("arrastando"); }); });
  soltar.addEventListener("drop", function (e) { e.preventDefault(); if (e.dataTransfer.files.length) lerArquivos(e.dataTransfer.files); });

  function lerTexto(arq, codificacao) {
    return new Promise(function (ok, falha) {
      var fr = new FileReader();
      fr.onload = function () { ok(fr.result); };
      fr.onerror = function () { falha(new Error("Não consegui abrir " + arq.name)); };
      fr.readAsText(arq, codificacao);
    });
  }

  // PDF da fatura: o texto sai com o pdf.js (js/pdf.mjs), as compras com o Nucleo
  function lerPDF(arq, senha) {
    if (!window.LinhasDoPDF) return Promise.reject(new Error("Esse navegador não abre PDF aqui. Tenta pelo Chrome ou Safari atualizado, ou exporta em CSV."));
    return arq.arrayBuffer().then(function (buf) { return window.LinhasDoPDF(new Uint8Array(buf), senha); })
      .then(function (linhas) { return Nucleo.lerFaturaPDF(arq.name, linhas); }, function (e) {
        if (e && e.name === "PasswordException") {
          var s = window.prompt((senha ? "Senha errada. " : "") + arq.name + " tem senha. Digita a senha do PDF (ela fica só no seu aparelho):");
          if (s) return lerPDF(arq, s);
          throw new Error(arq.name + " tem senha. Sem ela não dá pra abrir.");
        }
        throw new Error("Não consegui abrir " + arq.name + ". Ele pode estar corrompido.");
      });
  }

  function lerArquivos(lista) {
    erro.hidden = true;
    var arquivos = Array.prototype.slice.call(lista);
    var problemas = [];
    Promise.all(arquivos.map(function (arq) {
      if (/\.pdf$/i.test(arq.name)) return lerPDF(arq).catch(function (e) { problemas.push(e.message); return null; });
      if (/\.(xlsx?|docx?|png|jpe?g|heic|zip)$/i.test(arq.name)) { problemas.push(arq.name + " não é a fatura. Procura no seu e-mail o PDF da fatura que o banco mandou."); return null; }
      return lerTexto(arq, "utf-8").then(function (t) {
        return t.indexOf("�") > -1 ? lerTexto(arq, "iso-8859-1") : t;
      }).then(function (t) {
        try { return Nucleo.lerArquivo(arq.name, t); } catch (e) { problemas.push(e.message); return null; }
      });
    })).then(function (lidos) {
      lidos = lidos.filter(Boolean);
      if (!lidos.length) throw new Error(problemas[0] || "Não consegui ler esses arquivos.");
      estado.exemplo = false;
      marcar("subiu_extrato");
      comecar(Nucleo.analisar(lidos));
    }).catch(function (e) {
      erro.textContent = e.message;
      erro.hidden = false;
      entrada.value = "";
      marcar("erro_arquivo");
    });
  }

  // ---------------- contagem ----------------
  function comecar(r) {
    estado.r = r; estado.marcas = {}; estado.i = 0;
    ir("lendo");
    var el = $("#contador"), t0 = performance.now(), dur = 1500;
    (function passo(t) {
      var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = brl0(r.total * e);
      if (p < 1) requestAnimationFrame(passo);
      else setTimeout(function () { montarHistoria(); ir("historia"); mostrar(0); }, 350);
    })(t0);
  }

  // ---------------- história ----------------
  var PLURAL = { domingo: "aos domingos", segunda: "às segundas", "terça": "às terças", quarta: "às quartas", quinta: "às quintas", sexta: "às sextas", "sábado": "aos sábados" };

  // ---------------- zoeira (o comentário informal embaixo de cada slide) ----------------
  var ZOEIRA_CAT = {
    delivery: "O motoboy já sabe seu nome. 🛵", restaurantes: "Os garçons já te chamam de patrão. 🍻",
    mercado: "Pelo menos a geladeira tá cheia. 🛒", transporte: "Andar a pé virou lenda urbana. 🚗",
    carro: "O frentista manda um abraço. ⛽", assinaturas: "Você assina até o ar que respira? 📺",
    compras: "O carrinho nunca fica vazio, né? 🛍️", farmacia: "Saúde em primeiro lugar. E em segundo. 💊",
    viagem: "Rodou, hein? ✈️", lazer: "Diversão garantida. A fatura também. 🎟️", apostas: "A casa sempre ganha. Sempre. 🎰",
    contas: "Boleto pago é boleto em paz. 🏠", tarifas: "O banco agradece de coração. 🏦"
  };
  function zoeiraDia(d) {
    if (d === "sexta") return "Sextou, né? O cartão também. 🍻";
    if (d === "sábado" || d === "domingo") return "Fim de semana é sagrado. Pro cartão também.";
    if (d === "segunda") return "Começar a semana gastando: corajoso. 💪";
    return "No meio da semana? Respeito.";
  }
  function zoeiraMes(m) {
    if (m === "novembro") return "Black Friday mandou lembranças. 🖤";
    if (m === "dezembro") return "Natal chegou mais cedo pro cartão. 🎄";
    return "Nesse mês o cartão pediu socorro. 🆘";
  }

  function montarHistoria() {
    var r = estado.r, S = [];
    var meses = Math.max(1, r.periodo.meses || 1);
    var periodo = r.periodo.completo ? "em " + r.ano : "de " + Nucleo.MESES[r.periodo.de.getMonth()] + " a " + Nucleo.MESES[r.periodo.ate.getMonth()];
    S.push({ cor: "#c6f432", kicker: "SEU " + r.ano + " EM REAIS", grande: brl0(r.total),
      texto: "saíram da sua conta e do seu cartão " + periodo + ". Dá " + brl0(r.porDia) + " por dia.",
      zoeira: r.porDia >= 100 ? "É um jantar fora por dia. Todo santo dia. 🍝" : r.porDia >= 50 ? "Um rodízio por dia, mais ou menos. 🍣" : "Até que tá tranquilo. Até." });

    var top = r.categorias.filter(function (c) { return c.id !== "pix" && c.id !== "fatura" && c.id !== "outros"; });
    if (top.length) S.push({ cor: top[0].cor, kicker: "PRA ONDE MAIS FOI", grande: Math.round(top[0].pct) + "%",
      texto: "do seu dinheiro foi pra " + top[0].nome.toLowerCase() + " " + top[0].emoji, zoeira: ZOEIRA_CAT[top[0].id],
      extra: '<div class="chips">' + top.slice(1, 5).map(function (c) { return "<span>" + c.emoji + " " + esc(c.nome) + " " + Math.round(c.pct) + "%</span>"; }).join("") + "</div>" });

    if (r.delivery.n >= 12) S.push({ cor: "#ff5a36", kicker: "DELIVERY", grande: r.delivery.n + " pedidos",
      texto: "Dá " + r.delivery.porSemana.toFixed(1).replace(".", ",") + " por semana. No total, " + brl0(r.delivery.total) + " de comida chegando na porta.",
      zoeira: r.delivery.porSemana >= 4 ? "Já pensou em aprender a fritar um ovo? 🍳" : r.delivery.porSemana >= 2 ? "O motoboy já sabe o caminho de cor. 🛵" : "Delivery de fim de semana. Respeito." });
    if (r.transporte.n >= 12) S.push({ cor: "#3d5afe", escuro: true, kicker: "UBER, 99 E CIA", grande: r.transporte.n + " corridas",
      texto: brl0(r.transporte.total) + " rodando de carro de aplicativo. Dá " + brl0(r.transporte.total / meses) + " por mês.",
      zoeira: r.transporte.total / meses >= 500 ? "É parcela de carro, só que sem o carro. 🚗💸" : r.transporte.porSemana >= 3 ? "Tá gastando muito com Uber, hein? O motorista já te chama de chefe. 👀" : "Corrida de vez em quando, sem drama." });

    if (r.topLojas.length >= 3) S.push({ cor: "#ffb020", kicker: "OS LUGARES QUE MAIS TE VIRAM", grande: "Top 5",
      zoeira: "Se tivesse cartão fidelidade, já tinha ganhado brinde. 🎁", extra: '<ol class="ranking">' + r.topLojas.map(function (l) { return "<li><span>" + esc(l.nome) + "</span><span>" + l.n + "×</span></li>"; }).join("") + "</ol>" });

    var max = Math.max.apply(null, r.porMes.map(function (m) { return m.total; })) || 1;
    S.push({ cor: "#ff4fa3", kicker: "O MÊS MAIS CARO", grande: r.mesMaisCaro.mes, texto: brl0(r.mesMaisCaro.total) + " só nele.", zoeira: zoeiraMes(r.mesMaisCaro.mes),
      extra: '<div class="meses">' + r.porMes.map(function (m) { return '<div class="' + (m.mes === r.mesMaisCaro.mes ? "top" : "") + '" style="height:' + Math.max(3, m.total / max * 100) + '%"><i>' + m.mes[0].toUpperCase() + "</i></div>"; }).join("") + "</div>" });

    S.push({ cor: "#00b8d9", kicker: "SEU DIA DE GASTAR", grande: r.diaFavorito, texto: "É " + PLURAL[r.diaFavorito] + " que o cartão mais trabalha.", zoeira: zoeiraDia(r.diaFavorito) });

    if (r.tarifas.total >= 30) S.push({ cor: "#ef476f", escuro: true, kicker: "O BANCO AGRADECE", grande: brl0(r.tarifas.total), texto: "foram de juros, IOF e tarifa. Dinheiro que não virou nada.", zoeira: "Presente de Natal pro banco, todo mês. 🎁" });
    if (r.apostas.n >= 3) S.push({ cor: "#d7263d", escuro: true, kicker: "APOSTAS", grande: brl0(r.apostas.total), texto: "em " + r.apostas.n + " apostas e depósitos ao longo do ano.", zoeira: "A casa sempre ganha. Sempre. 🎰" });

    // a descoberta completa, de graça
    var d = r.assinaturas.descoberta;
    if (d) {
      S.push({ cor: "#a259ff", escuro: true, kicker: "ACHEI ISSO PINGANDO TODO MÊS", grande: brl0(r.assinaturas.anual) + "/ano",
        texto: r.assinaturas.ativas + (r.assinaturas.ativas > 1 ? " cobranças se repetem" : " cobrança se repete") + " todo mês no seu cartão. A que mais pesa:", zoeira: "Isso dá " + Math.max(1, Math.round(r.assinaturas.anual / 60)) + " pizzas por ano. 🍕",
        extra: '<div class="descoberta"><b>' + esc(d.nome) + "</b><span>" + brl(d.mensal) + " por mês = <strong>" + brl0(d.anual) + " por ano</strong></span>" +
          '<p class="pergunta">Você ainda usa?</p><div class="escolha acao"><button data-d="uso">Ainda uso</button><button data-d="revisar">Quero revisar</button></div>' +
          '<p class="resposta" hidden></p></div>', descoberta: true });
    }

    S.push({ cor: r.perfil.cor, escuro: true, kicker: "SEU PERFIL DE " + r.ano, grande: r.perfil.titulo, texto: r.perfil.frase,
      extra: '<button class="btn acao" id="ver-card">Ver o meu card</button>' });

    if (r.semCartao) S.splice(1, 0, { cor: "#f6f2ff", kicker: "UM AVISO", grande: "Falta a fatura",
      texto: "Você mandou só o extrato da conta. O que foi no cartão aparece como \"pagamento de fatura\", sem detalhe. Manda também os PDFs das faturas do cartão que aí eu vejo tudo." });

    estado.slides = S;
    $("#barras").innerHTML = S.map(function () { return "<span></span>"; }).join("");
  }

  function mostrar(i) {
    var S = estado.slides;
    estado.i = Math.max(0, Math.min(S.length - 1, i));
    var s = S[estado.i], el = $("#slide");
    el.className = "slide" + (s.escuro ? " escuro" : "");
    el.style.background = s.cor;
    el.innerHTML = '<p class="kicker">' + esc(s.kicker) + '</p><h2 class="grande">' + esc(s.grande) + "</h2>" +
      (s.texto ? '<p class="texto">' + esc(s.texto) + "</p>" : "") + (s.zoeira ? '<p class="zoeira">' + esc(s.zoeira) + "</p>" : "") + (s.extra ? '<div class="extra">' + s.extra + "</div>" : "") +
      (estado.i < S.length - 1 ? '<p class="dica">toque pra continuar</p>' : "");
    document.querySelectorAll("#barras span").forEach(function (b, k) { b.className = k <= estado.i ? "feita" : ""; });
    var verCard = $("#ver-card");
    if (verCard) verCard.addEventListener("click", function () { abrirCard(); });
    if (s.descoberta) ligarDescoberta(el);
    if (estado.i === S.length - 1) marcar("terminou_analise");
  }

  function ligarDescoberta(el) {
    var d = estado.r.assinaturas.descoberta, resp = el.querySelector(".resposta");
    el.querySelectorAll("[data-d]").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        var m = b.getAttribute("data-d");
        estado.marcas[d.nome] = m;
        el.querySelectorAll("[data-d]").forEach(function (x) { x.className = x === b ? "sim" : ""; });
        var outras = estado.r.assinaturas.ativas - 1;
        resp.innerHTML = m === "revisar"
          ? (d.link ? 'Cancela aqui: <a href="' + esc(d.link) + '" target="_blank" rel="noopener">' + esc(d.nome) + " →</a>. " : "Entra no app ou site de " + esc(d.nome) + " e cancela o plano. ") + "São " + brl0(d.anual) + " de volta por ano."
          : "Beleza, essa fica.";
        if (outras > 0) resp.innerHTML += " Tem mais " + outras + " pra conferir no plano de corte.";
        resp.hidden = false;
        marcar("descoberta_" + m);
      });
    });
  }

  $("#toque-ir").addEventListener("click", function () {
    if (estado.i < estado.slides.length - 1) mostrar(estado.i + 1);
  });
  $("#toque-voltar").addEventListener("click", function () { mostrar(estado.i - 1); });
  document.addEventListener("keydown", function (e) {
    if ($("#historia").hidden) return;
    if (e.key === "ArrowRight" || e.key === " ") mostrar(estado.i + 1);
    if (e.key === "ArrowLeft") mostrar(estado.i - 1);
  });
  $("#rever").addEventListener("click", function () { ir("historia"); mostrar(0); });

  // ---------------- card ----------------
  function quebrar(ctx, texto, largura) {
    var palavras = String(texto).split(" "), linhas = [], linha = "";
    palavras.forEach(function (p) {
      var t = linha ? linha + " " + p : p;
      if (ctx.measureText(t).width > largura && linha) { linhas.push(linha); linha = p; } else linha = t;
    });
    if (linha) linhas.push(linha);
    return linhas;
  }

  // o card não leva valor em reais nem nome de loja: só porcentagem, contagem e perfil
  function desenharCard() {
    var r = estado.r, W = 1080, H = 1920;
    var cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    var ctx = cv.getContext("2d");
    var FONTE = '-apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, r.perfil.cor); g.addColorStop(0.55, "#1a1233"); g.addColorStop(1, "#0f0b1a");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    for (var k = 0; k < 9; k++) { ctx.beginPath(); ctx.arc(900 - k * 30, 260 + k * 10, 380 - k * 40, 0, Math.PI * 2); ctx.fill(); }

    var M = 90, y = 190;
    ctx.fillStyle = "#c6f432"; ctx.font = "900 44px " + FONTE; ctx.fillText("MEU " + r.ano + " EM REAIS", M, y);
    y += 130;
    ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.font = "700 40px " + FONTE; ctx.fillText("Meu perfil:", M, y);
    y += 40;
    ctx.fillStyle = "#fff"; ctx.font = "900 128px " + FONTE;
    var tam = 128;
    var linhas = quebrar(ctx, r.perfil.titulo, W - 2 * M);
    while (linhas.length > 3 && tam > 80) { tam -= 8; ctx.font = "900 " + tam + "px " + FONTE; linhas = quebrar(ctx, r.perfil.titulo, W - 2 * M); }
    linhas.forEach(function (l) { y += tam * 1.02; ctx.fillText(l, M, y); });
    y += 60;
    ctx.fillStyle = "rgba(255,255,255,0.82)"; ctx.font = "600 44px " + FONTE;
    quebrar(ctx, r.perfil.frase, W - 2 * M).forEach(function (l) { y += 58; ctx.fillText(l, M, y); });

    // números sem reais
    var fatos = [];
    var top = r.categorias.filter(function (c) { return c.id !== "pix" && c.id !== "fatura" && c.id !== "outros"; })[0];
    if (top) fatos.push([Math.round(top.pct) + "%", "foi pra " + top.nome.toLowerCase()]);
    if (r.delivery.n >= 12) fatos.push([String(r.delivery.n), "pedidos de delivery"]);
    else if (r.transporte.n >= 12) fatos.push([String(r.transporte.n), "corridas de app"]);
    if (r.assinaturas.ativas) fatos.push([String(r.assinaturas.ativas), r.assinaturas.ativas > 1 ? "cobranças pingando todo mês" : "cobrança pingando todo mês"]);
    fatos.push([r.mesMaisCaro.mes, "foi o mês mais caro"]);
    fatos = fatos.slice(0, 4);

    var by = Math.max(y + 80, 960), bh = 132, gap = 22;
    fatos.forEach(function (f, i) {
      var yy = by + i * (bh + gap);
      ctx.fillStyle = "rgba(255,255,255,0.09)";
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(M, yy, W - 2 * M, bh, 32); ctx.fill(); } else ctx.fillRect(M, yy, W - 2 * M, bh);
      ctx.fillStyle = "#c6f432"; ctx.font = "900 66px " + FONTE; ctx.fillText(f[0], M + 40, yy + 89);
      var w = ctx.measureText(f[0]).width;
      ctx.fillStyle = "#fff"; ctx.font = "700 36px " + FONTE; ctx.fillText(f[1], M + 40 + w + 26, yy + 82);
    });

    ctx.fillStyle = "rgba(255,255,255,0.6)"; ctx.font = "600 34px " + FONTE;
    ctx.fillText("Descobre o seu, grátis:", M, H - 190);
    ctx.fillStyle = "#c6f432"; ctx.font = "900 56px " + FONTE; ctx.fillText(SITE, M, H - 120);
    ctx.fillStyle = "rgba(255,255,255,0.45)"; ctx.font = "600 28px " + FONTE;
    ctx.fillText(EH_PERFIL ? "link na bio · o extrato não sai do seu celular" : "o extrato não sai do seu celular", M, H - 70);
    return cv;
  }

  var cardBlob = null;
  function abrirCard() {
    var cv = desenharCard();
    cv.toBlob(function (b) {
      cardBlob = b;
      var url = URL.createObjectURL(b);
      $("#card-previa").src = url;
      $("#baixar").href = url;
    }, "image/png");
    $("#preco").textContent = C.PRECO || "R$ 19,90";
    var comprar = $("#comprar");
    if (C.CHECKOUT_URL) { comprar.href = C.CHECKOUT_URL; comprar.textContent = "Quero o plano completo"; comprar.classList.remove("desligado"); }
    else { comprar.removeAttribute("href"); comprar.textContent = "Em breve"; comprar.classList.add("desligado"); }
    $("#ver-completo-exemplo").hidden = !estado.exemplo;
    var r = estado.r, extra = Math.max(0, r.assinaturas.ativas - 1);
    $("#oferta-gancho").textContent = r.assinaturas.ativas
      ? "Você viu uma de " + r.assinaturas.ativas + ". Juntas, elas custam " + brl0(r.assinaturas.anual) + " por ano." + (extra ? " O plano completo mostra as outras " + extra + " e o que fazer com cada uma." : "")
      : "Veja onde mais o dinheiro escapa e comece 2027 com um orçamento feito do seu ano de verdade.";
    ir("card");
    if (localStorage.getItem("anoemreais_liberado") === "1" && !estado.exemplo) abrirCompleto();
  }

  $("#compartilhar").addEventListener("click", function () {
    marcar("compartilhou");
    if (!cardBlob) return;
    var arq = new File([cardBlob], "meu-ano-em-reais.png", { type: "image/png" });
    var texto = "Meu " + estado.r.ano + " em reais. Descobre o seu: " + (EH_PERFIL ? SITE + " no Instagram, link na bio" : "https://" + SITE);
    if (navigator.canShare && navigator.canShare({ files: [arq] })) {
      navigator.share({ files: [arq], text: texto }).catch(function () {});
    } else $("#baixar").click();
  });
  $("#baixar").addEventListener("click", function () { marcar("baixou_card"); });
  $("#comprar").addEventListener("click", function () { marcar("clicou_comprar"); });

  // ---------------- completo ----------------
  function abrirCompleto() {
    Completo.render($("#completo"), estado.r, { exemplo: estado.exemplo, marcas: estado.marcas });
    ir("completo");
  }
  $("#ver-completo-exemplo").addEventListener("click", function () { marcar("viu_completo"); abrirCompleto(); });

  function sha256(t) {
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
    });
  }
  $("#form-codigo").addEventListener("submit", function (e) {
    e.preventDefault();
    var cod = $("#codigo").value.trim().toUpperCase(), aviso = $("#erro-codigo");
    if (!cod) return;
    sha256(cod).then(function (h) {
      if ((C.CODIGOS || []).indexOf(h) > -1) {
        localStorage.setItem("anoemreais_liberado", "1");
        aviso.hidden = true;
        marcar("liberou_completo");
        if (estado.exemplo) { aviso.textContent = "Código certo! Agora solta o seu extrato pra ver o seu completo."; aviso.hidden = false; }
        else abrirCompleto();
      } else { aviso.textContent = "Esse código não bateu. Confere no e-mail da compra."; aviso.hidden = false; }
    });
  });
})();
