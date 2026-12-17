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

  var estado = { r: null, exemplo: false, slides: [], i: 0, marcas: {}, lidos: null, ajustes: {}, vistos: {}, chute: null, voltarPara: null, naoGuardar: false, vistosSlides: {} };
  // correções de categoria que a pessoa fez (loja -> categoria). Ficam só neste aparelho.
  var CHAVE_AJUSTES = "anoemreais_ajustes";
  function ajustesSalvos() { try { return JSON.parse(localStorage.getItem(CHAVE_AJUSTES) || "{}") || {}; } catch (e) { return {}; } }
  function analisar(lidos) { return Nucleo.analisar(lidos, { ajustes: estado.exemplo ? estado.ajustes : (estado.ajustes = ajustesSalvos()) }); }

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
  var COM_NAV = { painel: "painel", card: "card", completo: "plano" };
  var telaAtual = "inicio", posHist = 0, doHistorico = false;
  function empilhar(estadoHist, trocar) { try { if (!trocar) posHist++; estadoHist.n = posHist; history[trocar ? "replaceState" : "pushState"](estadoHist, ""); } catch (e) {} }
  empilhar({ tela: "inicio" }, true);
  // o botão voltar do celular (e o gesto de voltar) anda pra trás dentro do site, em vez de fechar a página
  window.addEventListener("popstate", function (e) {
    var st = e.state || { tela: "inicio", n: 0 }, voltando = (st.n || 0) < posHist;
    posHist = st.n || 0;
    var print = document.querySelector(".modo-print");
    if (print) { print.remove(); if (voltando) return; }
    if (voltando && telaAtual === "historia" && estado.i > 0) { recuar(); empilhar({ tela: "historia" }); return; }
    var t = st.tela;
    if (t === "lendo") t = "arquivo";
    if (t !== "inicio" && !estado.r && t !== "arquivo") t = "inicio";
    // redesenha a tela de destino com o estado de agora (quem pagou não vê oferta de novo; quem saiu do exemplo não vê o exemplo)
    doHistorico = true;
    try {
      if (t === "card") abrirCard(st.aba);
      else if (t === "painel") abrirPainel();
      else if (t === "completo" && (liberado() || estado.exemplo)) abrirCompleto();
      else if (t === "completo") abrirCard("plano");
      else if (t === "historia") { ir("historia"); mostrar(estado.i); }
      else ir(t);
    } finally { doHistorico = false; }
  });
  function ir(id, aba) {
    // a tela "lendo" não fica no histórico: voltar da história leva pro arquivo, não pro carregando
    if (!doHistorico && id !== telaAtual) empilhar({ tela: id, aba: aba || null }, telaAtual === "lendo");
    telaAtual = id;
    document.querySelectorAll(".tela").forEach(function (t) { t.hidden = t.id !== id; });
    var nav = $("#nav"); aba = aba || COM_NAV[id];
    nav.hidden = !aba || !estado.r;
    document.body.classList.toggle("com-nav", !nav.hidden);
    nav.querySelectorAll("button").forEach(function (b) { b.classList.toggle("ativa", b.getAttribute("data-aba") === aba); });
    var cad = nav.querySelector("[data-cadeado]"); if (cad) cad.hidden = liberado() || estado.exemplo;
    document.body.classList.toggle("em-historia", id === "historia");
    window.scrollTo(0, 0);
    if (id === "arquivo") precarregar();
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-ir]");
    if (b) {
      e.preventDefault();
      var para = b.getAttribute("data-ir");
      if (para === "arquivo") marcar(telaAtual === "inicio" ? "abriu_arquivo" : "abriu_arquivo_" + telaAtual);
      ir(para);
    }
  });

  // ---------------- exemplo ----------------
  document.querySelectorAll("[data-exemplo]").forEach(function (b) {
    b.addEventListener("click", function () {
      estado.exemplo = true; estado.ajustes = {}; estado.naoLidos = [];
      estado.lidos = Nucleo.exemplo();
      marcar("abriu_exemplo");
      comecar(analisar(estado.lidos));
    });
  });
  // a capa mostra o produto antes de pedir a fatura: é o painel de verdade, com o ano inventado do exemplo
  try { if ($("#previa") && window.Painel) Painel.previa($("#previa"), Nucleo.analisar(Nucleo.exemplo())); } catch (e) {}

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
    if (!window.LinhasDoPDF) return Promise.reject(new Error("Esse navegador não abre PDF aqui. Tenta pelo Chrome ou Safari atualizado."));
    return arq.arrayBuffer().then(function (buf) { return window.LinhasDoPDF(new Uint8Array(buf), senha); })
      .then(function (linhas) { return Nucleo.lerFaturaPDF(arq.name, linhas); }, function (e) {
        if (e && e.name === "PasswordException") { var t = new Error(arq.name + " tem senha."); t.trancado = true; throw t; }
        if (e && e.name === "LeitorException") {
          throw new Error(navigator.onLine === false
            ? "O leitor de PDF não terminou de carregar antes do modo avião. Desliga o modo avião um instante e escolhe de novo."
            : "A internet oscilou e o leitor de PDF não carregou. Escolhe o arquivo de novo.");
        }
        throw new Error("Não consegui abrir " + arq.name + ". Confere se é o PDF da fatura que o banco mandou.");
      });
  }

  var textoSoltar = $("#soltar-texto").textContent, subSoltar = $("#soltar-sub").textContent;
  function lendo(sim) {
    soltar.classList.toggle("lendo", sim);
    entrada.disabled = sim;
    $("#soltar-texto").textContent = sim ? "Lendo sua fatura…" : textoSoltar;
    $("#soltar-sub").textContent = sim ? "Leva só uns segundos" : subSoltar;
  }
  function mostrarErro(msg, abrirAjuda) {
    erro.textContent = msg; erro.hidden = false;
    if (abrirAjuda) $("#como-pego").open = true;
    setTimeout(function () { erro.scrollIntoView({ behavior: "smooth", block: "center" }); }, 30);
  }

  function lerArquivos(lista) {
    erro.hidden = true; $("#senha-box").hidden = true;
    lendo(true);
    processar(Array.prototype.slice.call(lista), null, [], []);
  }
  function processar(arquivos, senha, jaLidos, problemas) {
    var trancados = [], print = false;
    Promise.all(arquivos.map(function (arq) {
      if (/\.pdf$/i.test(arq.name) || arq.type === "application/pdf") return lerPDF(arq, senha).catch(function (e) { if (e.trancado) trancados.push(arq); else problemas.push(e.message); return null; });
      if (/\.(png|jpe?g|heic|heif|webp|gif)$/i.test(arq.name) || /^image\//.test(arq.type)) { print = true; problemas.push("Print da tela eu não consigo ler 😕 Preciso do PDF da fatura. Olha como pegar logo abaixo."); return null; }
      if (/\.(xlsx?|docx?|zip|rar)$/i.test(arq.name)) { problemas.push(arq.name + " não é a fatura. Preciso do PDF que o banco manda por e-mail."); return null; }
      return lerTexto(arq, "utf-8").then(function (t) {
        return t.indexOf("\ufffd") > -1 ? lerTexto(arq, "iso-8859-1") : t;
      }).then(function (t) {
        try { return Nucleo.lerArquivo(arq.name, t); } catch (e) { problemas.push(e.message); return null; }
      });
    })).then(function (lidos) {
      lidos = jaLidos.concat(lidos.filter(Boolean));
      if (trancados.length) return pedirSenha(trancados, lidos, problemas, !!senha && lidos.length === jaLidos.length, senha && lidos.length > jaLidos.length ? lidos.length - jaLidos.length : 0);
      concluir(lidos, problemas, print);
    }).catch(function (e) { concluir(jaLidos, problemas.concat([e.message]), print); });
  }
  // fatura trancada: a senha é pedida aqui mesmo, no visual do site (nada de pop-up do navegador)
  function pedirSenha(trancados, lidos, problemas, errada, abriram) {
    lendo(false);
    var box = $("#senha-box"), n = trancados.length;
    var nomes = trancados.map(function (a) { return a.name; }).join(", ");
    $("#senha-titulo").textContent = abriram ? "✓ Abriu " + (abriram > 1 ? abriram + " faturas" : "1 fatura") + ". Falta " + (n > 1 ? n : "1") : errada ? "🔒 Essa senha não abriu" : n > 1 ? "🔒 " + n + " faturas vieram trancadas pelo banco" : "🔒 Essa fatura veio trancada pelo banco";
    $("#senha-texto").textContent = abriram ? nomes + (n > 1 ? " têm" : " tem") + " outra senha. Digita a senha " + (n > 1 ? "delas" : "dela") + " ou pula."
      : errada ? "Confere no e-mail do banco qual é a senha do PDF. Não é a senha do app nem a do cartão; costuma ser o começo do seu CPF."
      : "A senha do PDF não é a do app nem a do cartão. Costuma ser o começo do seu CPF: o e-mail do banco diz qual é. Ela fica só aqui no seu aparelho.";
    var pular = $("#senha-pular");
    pular.hidden = !lidos.length;
    pular.textContent = "Pular e seguir com " + (lidos.length > 1 ? "as outras " + lidos.length : "a outra");
    box.hidden = false;
    var campo = $("#senha-pdf"); campo.value = "";
    box.onsubmit = function (e) {
      e.preventDefault();
      var v = campo.value.trim(); if (!v) return campo.focus();
      box.hidden = true; lendo(true); marcar("senha_pdf");
      processar(trancados, v, lidos, problemas);
    };
    pular.onclick = function () {
      box.hidden = true;
      concluir(lidos, problemas.concat(trancados.map(function (a) { return a.name + " (tem senha)"; })));
    };
    setTimeout(function () { box.scrollIntoView({ behavior: "smooth", block: "center" }); campo.focus({ preventScroll: true }); }, 30);
    marcar("pdf_com_senha");
  }
  function concluir(lidos, problemas, print) {
    lendo(false);
    entrada.value = "";
    if (!lidos.length) {
      mostrarErro(problemas[0] || "Não consegui ler esses arquivos. Confere se é o PDF da fatura que o banco mandou.", print);
      return marcar("erro_arquivo");
    }
    if (estado.acumular && estado.lidos && !estado.exemplo) lidos = estado.lidos.concat(lidos);
    estado.acumular = false;
    estado.naoLidos = problemas;
    $("#aviso-pago").hidden = true;
    estado.exemplo = false;
    estado.lidos = lidos;
    marcar("subiu_extrato");
    comecar(analisar(lidos));
  }

  // quem chegou sem a fatura na mão guarda o link (sem pegar dado nenhum)
  $("#guardar-depois").addEventListener("click", function () {
    var url = "https://" + (C.SITE || "ano.ringue.app") + "/?utm_source=lembrete";
    marcar("guardou_pra_depois");
    var copiar = function () {
      var ok = function () { aviso("Link copiado. Cola no seu WhatsApp ou nas notas pra lembrar. E segue o @anoemreais 😉"); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, function () { aviso("Anota: " + url); });
      else aviso("Anota: " + url);
    };
    if (navigator.share) navigator.share({ title: "Ano em Reais", text: "Lembrar de ver pra onde foi meu dinheiro em 2026", url: url }).catch(function (e) { if (!e || e.name !== "AbortError") copiar(); });
    else copiar();
  });

  // o leitor de PDF fica pronto uns segundos depois da capa abrir: quem testar o modo avião não leva erro
  function precarregar() {
    if (!window.PrecarregarPDF) return;
    window.PrecarregarPDF().then(function (ok) { if (ok) $("#pronto-aviao").hidden = false; });
  }
  window.addEventListener("load", function () { setTimeout(precarregar, 1500); });
  window.addEventListener("leitor-pdf", function () { if (!$("#arquivo").hidden) precarregar(); });

  // ---------------- contagem ----------------
  function comecar(r) {
    estado.r = r; estado.marcas = {}; estado.i = 0; estado.vistos = {}; estado.chute = null; estado.voltarPara = null; estado.naoGuardar = false; estado.vistosSlides = {};
    ir("lendo");
    var frases = ["Senta que lá vem a fatura…", "Prometo não contar pra ninguém…", "A fatura não mente. Bora ver…", "Contando os iFoods… pode demorar.", "Juntando as provas…", "Respira. Vai dar tudo certo. Acho.", "Abrindo a caixa-preta do seu cartão…", "Achando o que você esqueceu que assinou…"];
    $("#lendo-frase").textContent = frases[Math.floor(Math.random() * frases.length)];
    $("#lendo p").textContent = r.periodo.completo ? "Somando o seu ano…" : (r.faturas && r.faturas.length === 1 ? "Somando a sua fatura…" : "Somando os seus gastos…");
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
    compras: "O entregador já conhece o seu portão. 📦", roupas: "O guarda-roupa agradece. O bolso, nem tanto. 👟",
    casa: "A casa tá ficando um brinco. 🛋️", digital: "Investindo no digital, hein? 💻", farmacia: "Saúde em primeiro lugar. E em segundo. 💊",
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
    var F = r.faturas || [], curto = meses < 3;
    var dm = function (d) { return d.getDate() + "/" + Nucleo.MESES[d.getMonth()].slice(0, 3); };
    var periodo = r.periodo.completo ? "em " + r.ano
      : F.length && F[0].de && F[F.length - 1].ate ? "de " + dm(F[0].de) + " a " + dm(F[F.length - 1].ate)
      : "de " + Nucleo.MESES[r.periodo.de.getMonth()] + " a " + Nucleo.MESES[r.periodo.ate.getMonth()];

    // primeiro: o que eu li, com o período de cada fatura e se bateu com o total do banco
    if (F.length) {
      var bateTudo = F.every(function (f) { return f.bate === true; }), semTotal = F.some(function (f) { return f.total == null; });
      var naoLidos = (estado.naoLidos || []).length ? '<p class="nao-lidos">⚠️ Ficou de fora: ' + estado.naoLidos.map(esc).join(" · ") + "</p>" : "";
      var nomeF = function (f) { return f.mes ? "Fatura de " + f.mes : "Fatura"; };
      var maisFaturas = curto ? '<p class="inclui">Com ' + (F.length > 1 ? F.length + " faturas" : "uma fatura só") + " eu te mostro esse período. Pra ver o ano todo e o que se repete todo mês, junta mais faturas.</p>" +
        '<button class="btn acao" data-mais-faturas>+ Adicionar mais faturas</button>' : "";
      S.push({ cor: "#f6f2ff", kicker: "CONFERI " + (F.length > 1 ? "SUAS FATURAS" : "SUA FATURA"),
        grande: F.length > 1 ? F.length + " faturas" : nomeF(F[0]),
        texto: F.length > 1 ? "Do cartão, " + periodo + "." : "Do cartão, com as compras " + periodo + (F[0].total != null ? ": " + brl(F[0].total) : "") + ".",
        zoeira: bateTudo ? "✓ Bate com o total que o banco cobrou." : semTotal ? "Somei as compras que achei. Confere com o total da fatura no app do banco." : "O total ficou um pouco diferente do que o banco cobrou. Pode ser juros ou ajuste que não entra como compra.",
        extra: (F.length > 1 ? '<ol class="ranking">' + F.map(function (f) {
          return "<li><span>" + esc(nomeF(f)) + (f.de && f.ate ? " <small>(" + dm(f.de) + " a " + dm(f.ate) + ")</small>" : "") + "</span><span>" + (f.total != null ? brl0(f.total) : brl0(f.soma)) + (f.bate === true ? " ✓" : "") + "</span></li>";
        }).join("") + "</ol>" : "") + naoLidos + maisFaturas });
    }

    var temConta = r.gastos.some(function (g) { return g.origem === "conta"; });
    var kickerTotal = r.periodo.completo ? "SEU " + r.ano + " EM REAIS" : F.length === 1 && F[0].mes ? "SUA FATURA DE " + F[0].mes.toUpperCase() : "SEUS ÚLTIMOS " + meses + " MESES";
    // uma fatura que bateu com o banco: mostra o mesmo número do banco, com centavos
    var totalBanco = F.length && F.every(function (f) { return f.bate && f.total != null; }) ? F.reduce(function (t, f) { return t + f.total; }, 0) : null;
    S.push({ cor: "#c6f432", kicker: kickerTotal, grande: totalBanco !== null && F.length === 1 ? brl(totalBanco) : brl0(totalBanco !== null ? totalBanco : r.total),
      texto: (temConta ? "saíram da sua conta e do seu cartão " : "passaram no seu cartão ") + periodo + ". Dá " + brl0(r.porDia) + " por dia.",
      zoeira: r.porDia >= 100 ? "É um jantar fora por dia. Todo santo dia. 🍝" : r.porDia >= 50 ? "Um rodízio por dia, mais ou menos. 🍣" : "Até que tá tranquilo. Até." });

    // o raio-x: cada categoria com as lojas que entraram nela (pra ninguém ficar na dúvida do que é o quê)
    var top = r.categorias.filter(function (c) { return c.id !== "pix" && c.id !== "fatura" && c.id !== "outros"; });
    var naoId = r.categorias.filter(function (c) { return c.id === "outros"; })[0];
    var linhasRx = r.categorias.filter(function (c) { return c.id !== "outros" && c.id !== "fatura"; });
    var aberto = liberado() || estado.exemplo; // sem o plano: as 3 maiores de graça, o resto fica pro raio-x completo
    var visiveis = linhasRx.slice(0, aberto ? (naoId ? 5 : 6) : 3), menores = linhasRx.slice(visiveis.length);
    if (visiveis.length) {
      var maxRx = Math.max.apply(null, visiveis.concat(aberto && naoId ? [naoId] : []).map(function (c) { return c.total; }));
      var fechadas = menores.concat(naoId ? [naoId] : []);
      var linhaRx = function (c) {
        var nomes = c.id === "assinaturas" && !liberado() && !estado.exemplo ? "🔒 " + r.assinaturas.lista.length + (r.assinaturas.lista.length > 1 ? " assinaturas" : " assinatura") + " · no plano de corte"
          : c.lojas.slice(0, 3).map(function (l) { return esc(l.nome); }).join(", ") + (c.nLojas > 3 ? " +" + (c.nLojas - 3) : "");
        return '<div class="rx"><span class="rx-e">' + c.emoji + '</span><div class="rx-m"><b>' + esc(c.nome) + "</b><small>" + nomes + "</small>" +
          '<i><u style="width:' + Math.max(4, c.total / maxRx * 100) + "%;background:" + c.cor + '"></u></i></div>' +
          '<div class="rx-v"><b>' + brl0(c.total) + "</b><small>" + (c.pct < 1 ? "<1" : Math.round(c.pct)) + "%</small></div></div>";
      };
      S.push({ cor: visiveis[0].cor, medio: true, kicker: "O RAIO-X " + (F.length === 1 ? "DA SUA FATURA" : "DOS SEUS GASTOS"), grande: "Pra onde foi cada real",
        extra: aberto
          ? '<div class="raiox">' + visiveis.map(linhaRx).join("") + (naoId ? linhaRx(naoId) : "") + "</div>" +
            (menores.length ? '<p class="rx-mais">+ ' + menores.length + (menores.length > 1 ? " categorias menores" : " categoria menor") + ": " + brl0(menores.reduce(function (t, c) { return t + c.total; }, 0)) + "</p>" : "")
          : '<div class="raiox">' + visiveis.map(linhaRx).join("") + "</div>" +
            (fechadas.length ? '<button class="rx-tranca acao" data-oferta><b>🔒 Mais ' + fechadas.length + (fechadas.length > 1 ? " categorias" : " categoria") + " · " + brl0(fechadas.reduce(function (t, c) { return t + c.total; }, 0)) + "</b><span>" +
              fechadas.slice(0, 4).map(function (c) { return esc(c.nome); }).join(", ") + (fechadas.length > 4 ? "…" : "") + ".</span><i>Abrir tudo · " + esc(C.PRECO || "R$ 19,90") + " →</i></button>" : "") });
    }

    // parcelas: quanto já chegou comprometido e quanto ainda vem
    var pc = r.parcelado;
    if (pc && pc.n >= 3 && pc.total >= r.total * 0.1) {
      S.push({ cor: "#ffb020", kicker: "PARCELAS", grande: brl0(pc.total),
        texto: Math.round(pc.total / r.total * 100) + "% " + (F.length === 1 ? "dessa fatura" : "do que passou no cartão") + " são parcelas. Foram " + pc.n + " no período.",
        zoeira: "O você do passado mandou a conta. 🧾",
        extra: pc.futuro > 0 ? '<div class="descoberta"><span>Ainda vêm pela frente</span><b>' + brl0(pc.futuro) + "</b><span>em parcelas de " + pc.abertas + (pc.abertas > 1 ? " compras" : " compra") + " nas próximas faturas." +
          (aberto ? (pc.maior ? " A maior: " + esc(pc.maior.nome) + ", faltam " + pc.maior.faltam + "× de " + brl(pc.maior.valor) + "." : "") : "") + "</span>" + (aberto ? "" : '<button class="mini-oferta acao" data-oferta>🔒 Ver quais são e até quando vão →</button>') + "</div>" : "" });
    }

    // a descoberta completa, de graça, logo no começo: é a promessa do anúncio e o momento em que o plano faz mais sentido. Antes, a pessoa chuta: errar o chute é o que faz o número doer.
    var d = r.assinaturas.descoberta;
    if (d) {
      var real = r.assinaturas.anual;
      var redondo = function (v) { var p = v >= 2000 ? 500 : v >= 500 ? 100 : v >= 150 ? 50 : 10; return Math.max(p, Math.round(v / p) * p); };
      var noMeio = Math.round(real) % 2 === 0; // a resposta certa não fica sempre no mesmo botão
      var c1 = redondo(real * (noMeio ? 0.6 : 0.4)), c2 = redondo(real * (noMeio ? 1.4 : 0.75));
      if (c2 <= c1) c2 = c1 * 2;
      var certa = real <= c1 ? "ate" : real <= c2 ? "meio" : "mais";
      S.push({ cor: "#a259ff", medio: true, chute: true, kicker: "CHUTA", grande: "Quanto vai embora por ano em assinatura?",
        texto: "Streaming, app, academia: tudo que cobra sozinho todo mês no seu cartão.",
        extra: '<div class="chute">' + [["ate", "Até " + brl0(c1)], ["meio", "De " + brl0(c1) + " a " + brl0(c2)], ["mais", "Mais de " + brl0(c2)]].map(function (o) {
          return '<button class="acao" data-chute="' + o[0] + '" data-certa="' + (o[0] === certa ? 1 : 0) + '">' + esc(o[1]) + "</button>"; }).join("") + "</div>" });
      S.push({ cor: "#a259ff", escuro: true, kicker: meses < 2 ? "ACHEI ISSO PINGANDO NO CARTÃO" : "ACHEI ISSO PINGANDO TODO MÊS", grande: brl0(r.assinaturas.anual) + "/ano",
        texto: curto
          ? r.assinaturas.ativas + (r.assinaturas.ativas > 1 ? " assinaturas" : " assinatura") + " no seu cartão. Se cobram todo mês, dão isso no ano. A que mais pesa:"
          : r.assinaturas.ativas + (r.assinaturas.ativas > 1 ? " cobranças se repetem" : " cobrança se repete") + " todo mês no seu cartão. A que mais pesa:", zoeira: "Isso dá " + Math.max(1, Math.round(r.assinaturas.anual / 60)) + " pizzas por ano. 🍕",
        extra: '<div class="descoberta"><b>' + esc(d.nome) + "</b><span>" + brl(d.mensal) + " por mês = <strong>" + brl0(d.anual) + " por ano</strong></span>" +
          '<p class="pergunta">Você ainda usa?</p><div class="escolha acao"><button data-d="uso">Vou manter</button><button data-d="revisar">Quero cancelar</button></div>' +
          '<p class="escolha-nota">Tocar não cancela nada: eu só te mostro o caminho.</p><p class="resposta" hidden></p></div>', descoberta: true });
    }

    if (r.delivery.n >= 12) S.push({ cor: "#ff5a36", kicker: "DELIVERY", grande: r.delivery.n + " pedidos",
      texto: "Dá " + r.delivery.porSemana.toFixed(1).replace(".", ",") + " por semana. No total, " + brl0(r.delivery.total) + " de comida chegando na porta.",
      zoeira: r.delivery.porSemana >= 4 ? "Já pensou em aprender a fritar um ovo? 🍳" : r.delivery.porSemana >= 2 ? "O motoboy já sabe o caminho de cor. 🛵" : "Delivery de fim de semana. Respeito." });
    if (r.transporte.n >= 12) S.push({ cor: "#3d5afe", escuro: true, kicker: "UBER, 99 E CIA", grande: r.transporte.n + " corridas",
      texto: brl0(r.transporte.total) + " rodando de carro de aplicativo. " + (meses > 1 ? "Dá " + brl0(r.transporte.total / meses) + " por mês." : "Dá " + r.transporte.porSemana.toFixed(1).replace(".", ",") + " corridas por semana."),
      zoeira: r.transporte.total / meses >= 500 ? "É parcela de carro, só que sem o carro. 🚗💸" : r.transporte.porSemana >= 3 ? "Tá gastando muito com Uber, hein? O motorista já te chama de chefe. 👀" : "Corrida de vez em quando, sem drama." });

    // as formiguinhas: compra pequena que ninguém sente e que junta vira conta
    var compras = r.gastos.filter(function (g) { return g.categoria !== "pix" && g.categoria !== "fatura" && g.categoria !== "tarifas" && !g.parcela; });
    var miudas = compras.filter(function (g) { return g.valor < 30; });
    var somaMiudas = miudas.reduce(function (t, g) { return t + g.valor; }, 0);
    if (miudas.length >= 8 && somaMiudas >= 100) S.push({ cor: "#ff9d5c", kicker: "AS FORMIGUINHAS", grande: miudas.length + " comprinhas",
      texto: "de menos de R$ 30 cada. Sozinha, nenhuma pesa. Juntas: " + brl0(somaMiudas) + ".", zoeira: "O cafezinho, o lanche, a corrida curta. 🐜" });

    if (r.topLojas.length >= 3) S.push({ cor: "#ffb020", kicker: "OS LUGARES QUE MAIS TE VIRAM", grande: "Top 5",
      zoeira: "Se tivesse cartão fidelidade, já tinha ganhado brinde. 🎁", extra: '<ol class="ranking">' + r.topLojas.map(function (l) { return "<li><span>" + esc(l.nome) + "</span><span>" + l.n + "×</span></li>"; }).join("") + "</ol>" });

    var max = Math.max.apply(null, r.porMes.map(function (m) { return m.total; })) || 1;
    if (F.length >= 2) {
      var fm = F.filter(function (f) { return f.mes; }).sort(function (a, b) { return b.gastos - a.gastos; })[0];
      if (fm) S.push({ cor: "#ff4fa3", kicker: "A FATURA MAIS CARA", grande: fm.mes, texto: brl0(fm.gastos) + " só nela.", zoeira: zoeiraMes(fm.mes) });
    } else if (!F.length && meses >= 2) S.push({ cor: "#ff4fa3", kicker: "O MÊS MAIS CARO", grande: r.mesMaisCaro.mes, texto: brl0(r.mesMaisCaro.total) + " só nele" + (r.mesMaisCaro.ano && r.mesMaisCaro.ano !== r.ano ? " (" + r.mesMaisCaro.mes + " de " + r.mesMaisCaro.ano + ")." : "."), zoeira: zoeiraMes(r.mesMaisCaro.mes),
      extra: '<div class="meses">' + r.porMes.map(function (m) { return '<div class="' + (m.mes === r.mesMaisCaro.mes ? "top" : "") + '" style="height:' + Math.max(3, m.total / max * 100) + '%"><i>' + m.mes[0].toUpperCase() + "</i></div>"; }).join("") + "</div>" });

    // quantos dias o cartão descansou, e o dia em que ele mais apanhou (parcela não conta: não foi compra daquele dia)
    var porData = {};
    compras.forEach(function (g) { var k = g.data.toDateString(), d = porData[k] = porData[k] || { data: g.data, total: 0, n: 0 }; d.total += g.valor; d.n++; });
    var datas = Object.keys(porData).map(function (k) { return porData[k]; });
    var folga = r.periodo.dias - datas.length;
    S.push({ cor: "#00b8d9", kicker: "SEU DIA DE GASTAR", grande: r.diaFavorito,
      texto: "É " + PLURAL[r.diaFavorito] + " que o cartão mais trabalha." + (F.length && r.periodo.dias <= 62 && folga >= 0 ? " Em " + r.periodo.dias + " dias, ele só descansou " + folga + "." : ""), zoeira: zoeiraDia(r.diaFavorito) });
    var diaCaro = datas.sort(function (a, b) { return b.total - a.total; })[0];
    if (diaCaro && diaCaro.n >= 2 && diaCaro.total >= 2.5 * r.porDia) S.push({ cor: "#ff4fa3", kicker: "O DIA MAIS CARO", grande: diaCaro.data.getDate() + " de " + Nucleo.MESES[diaCaro.data.getMonth()],
      texto: brl0(diaCaro.total) + " em " + diaCaro.n + " compras, num dia só. Caiu " + ["num domingo", "numa segunda", "numa terça", "numa quarta", "numa quinta", "numa sexta", "num sábado"][diaCaro.data.getDay()] + ".",
      zoeira: "Nesse dia o cartão pediu arrego. 🥵" });

    if (r.tarifas.total >= 30) S.push({ cor: "#ef476f", escuro: true, kicker: "O BANCO AGRADECE", grande: brl0(r.tarifas.total), texto: "foram de juros, IOF e tarifa. Dinheiro que não virou nada.", zoeira: "Presente de Natal pro banco, todo mês. 🎁" });
    if (r.apostas.n >= 3) S.push({ cor: "#d7263d", escuro: true, kicker: "APOSTAS", grande: brl0(r.apostas.total), texto: "em " + r.apostas.n + " apostas e depósitos ao longo do ano.", zoeira: "A casa sempre ganha. Sempre. 🎰" });

    // pra onde isso vai: o ritmo de hoje esticado pro ano que vem (é a deixa pro plano)
    if (!r.periodo.completo && !r.semCartao) S.push({ cor: "#7c5cff", kicker: "NESSE RITMO", grande: brl0(r.total / meses * 12),
      texto: "é quanto " + (temConta ? "sai" : "o cartão leva") + " em 2027 se " + (F.length === 1 ? "todo mês for igual a esse." : "o ritmo continuar igual."), zoeira: "Dá pra baixar esse número. Olha o próximo. 👉" });

    // o plano completo, oferecido no meio da história (com os números da pessoa)
    var ofertaSlide = slideOferta(r);
    if (ofertaSlide) S.push(ofertaSlide);

    S.push({ cor: r.perfil.cor, escuro: true, medio: r.perfil.titulo.length > 16, kicker: r.periodo.completo ? "SEU PERFIL DE " + r.ano : "SEU PERFIL DE GASTOS", grande: r.perfil.titulo, texto: r.perfil.frase,
      perfil: !estado.exemplo,
      extra: estado.exemplo
        ? '<p class="inclui">Gostou? Esse era um ano inventado. O seu leva 1 minuto.</p><button class="btn btn-grande acao" data-ir="arquivo">Ver o meu, grátis</button><button class="btn-fantasma acao" id="ver-painel">Ver compra por compra do exemplo</button>'
        : '<button class="btn btn-grande acao" id="ver-card">Ver o meu card</button><button class="btn-fantasma acao" id="ver-painel">' + (liberado() ? "Abrir meu plano" : aberto ? "Ver compra por compra" : "Abrir o meu raio-x") + "</button>" });

    if (r.semCartao) S.splice(1, 0, { cor: "#f6f2ff", kicker: "UM AVISO", grande: "Falta a fatura",
      texto: "Você mandou só o extrato da conta. O que foi no cartão aparece como \"pagamento de fatura\", sem detalhe. Manda também os PDFs das faturas do cartão que aí eu vejo tudo." });

    estado.slides = S;
    $("#barras").innerHTML = S.map(function () { return "<span></span>"; }).join("");
  }

  // ---------------- a oferta (mesmos números no slide e na tela do card) ----------------
  var CHAVE_LIBERADO = "anoemreais_liberado", CHAVE_DADOS = "anoemreais_fatura";
  function liberado() { try { return localStorage.getItem(CHAVE_LIBERADO) === "1"; } catch (e) { return false; } }

  // as outras cobranças que se repetem (a descoberta grátis fica de fora)
  function outrasCobrancas(r) {
    var d = r.assinaturas.descoberta;
    return r.assinaturas.lista.filter(function (a) { return a.ativa && !(d && a.nome === d.nome); })
      .sort(function (a, b) { return b.anual - a.anual; });
  }
  function soma(l) { return l.reduce(function (t, a) { return t + a.anual; }, 0); }

  // nome escondido de verdade: no lugar do nome vai uma barra, o nome nem entra na página
  function linhasBorradas(lista, max) {
    return '<div class="borrados">' + lista.slice(0, max).map(function (a, i) {
      return '<div><i style="width:' + (46 + (a.nome.length * 7 + i * 13) % 70) + '%"></i><span>' + brl(a.mensal) + "/mês</span></div>";
    }).join("") + (lista.length > max ? '<p class="mais">e mais ' + (lista.length - max) + "…</p>" : "") + "</div>";
  }

  var COMO_COMPRA = '<details class="como-compra"><summary>🔒 É seguro? Como funciona a compra</summary><ul><li><b>Quem cobra é a Hotmart</b>, com Pix ou cartão. Ela pede nome, e-mail e CPF (é exigência da nota fiscal). A sua fatura ela nunca vê.</li><li><b>Depois de pagar</b>, o plano abre sozinho aqui. E o guia com o seu código chega no e-mail, pra abrir quando quiser.</li><li><b>Não curtiu?</b> São 7 dias pra pedir o dinheiro de volta pela própria Hotmart.</li></ul><a href="privacidade.html">Privacidade, contato e reembolso →</a></details>';
  function botaoOferta() {
    if (estado.exemplo) return '<button class="btn btn-grande acao" data-abrir-completo>Ver o plano do exemplo</button>';
    if (liberado()) return '<button class="btn btn-grande acao" data-abrir-completo>Abrir meu plano completo</button>';
    if (!C.CHECKOUT_URL) return '<span class="btn btn-grande desligado">Em breve</span>';
    return '<a class="btn btn-grande btn-oferta acao" data-comprar href="' + esc(C.CHECKOUT_URL) + '" target="_blank" rel="noopener">Quero meu plano · ' + esc(C.PRECO || "R$ 19,90") + "</a>";
  }

  function slideOferta(r) {
    var outras = outrasCobrancas(r), eco = r.orcamento.economiaAno, pc = r.parcelado || {};
    var nCats = r.categorias.filter(function (c) { return c.id !== "fatura"; }).length;
    var grande, texto;
    if (outras.length) {
      grande = "+" + outras.length;
      texto = (r.periodo.meses < 3 ? (outras.length > 1 ? "assinaturas" : "assinatura") + " no seu cartão que eu ainda não te mostrei. Se cobram todo mês, dão "
        : (outras.length > 1 ? "cobranças se repetem" : "cobrança se repete") + " no seu cartão e eu ainda não te mostrei. Juntas: ") + brl0(soma(outras)) + " por ano.";
    } else if (pc.futuro > 0) {
      grande = brl0(pc.futuro);
      texto = "ainda vêm em parcelas nas próximas faturas. No raio-x completo: quais são e até quando cada uma vai.";
    } else if (eco >= 100) {
      grande = brl0(eco);
      texto = "é o que dá pra sobrar em 2027, com um plano feito do seu ano de verdade.";
    } else {
      grande = r.n + " compras";
      texto = "abertas uma por uma no raio-x completo, em " + nCats + " categorias.";
    }
    return { cor: "#14102a", escuro: true, oferta: true, kicker: "SEU PLANO DE CORTE", grande: grande, texto: texto,
      extra: (outras.length ? linhasBorradas(outras, 3) : "") +
        '<p class="inclui">+ as ' + nCats + " categorias abertas compra por compra" + (pc.futuro > 0 && outras.length ? ", as parcelas que ainda vêm" : "") + ", orçamento de 2027 e a planilha</p>" + botaoOferta() +
        COMO_COMPRA.replace("🔒 É seguro? Como funciona a compra", "🔒 Pagamento único · 7 dias de garantia · é seguro?") };
  }

  // a oferta da tela do card: tudo que o plano tem, com os números da pessoa
  function ofertaCompleta(r) {
    var outras = outrasCobrancas(r), itens = [], pc = r.parcelado || {};
    var nCats = r.categorias.filter(function (c) { return c.id !== "fatura"; }).length;
    itens.push(["🔎", "Raio-x completo", "as " + nCats + " categorias abertas, compra por compra, e você corrige o que cair errado", r.n + " compras"]);
    if (pc.futuro > 0) itens.push(["🧾", "Parcelas que ainda vêm", "quais são e até quando cada uma vai", brl0(pc.futuro)]);
    if (outras.length) itens.push(["🔁", (outras.length > 1 ? outras.length + " cobranças que se repetem" : "1 cobrança que se repete"), "nome, quanto custa e o caminho pra cancelar", brl0(soma(outras)) + "/ano", linhasBorradas(outras, 4)]);
    if (r.tarifas.total >= 30) itens.push(["🏦", "Juros, IOF e tarifas", "e como parar de pagar", brl0(r.tarifas.total) + "/ano"]);
    if (r.delivery.n >= 12) itens.push(["🛵", "Delivery", "um pedido a menos por semana", brl0(r.delivery.ticket * 52) + "/ano"]);
    if (r.transporte.n >= 12) itens.push(["🚗", "Corridas de app", "uma em cada 4 a menos", brl0(r.transporte.total / 4) + "/ano"]);
    itens.push(["📅", "Orçamento de 2027", "meta por categoria, feita do seu ano", "até " + brl0(r.orcamento.economiaAno)]);
    itens.push(["📊", "A planilha", r.n + " gastos já separados por categoria", "Excel"]);
    var maior = outras.length ? outras[0] : r.assinaturas.descoberta;
    var argumento = maior && maior.anual > 25 ? "Cancelando uma cobrança só, o plano já pode se pagar." : "Custa menos que um delivery.";
    return { titulo: outras.length ? "Tem mais " + brl0(soma(outras)) + " por ano pingando aí" : "Seu plano de 2027 tá pronto",
      corpo: '<ul class="itens-oferta">' + itens.map(function (it) {
        return "<li><span class=\"ico\">" + it[0] + "</span><div><b>" + esc(it[1]) + "</b><small>" + esc(it[2]) + "</small></div><strong>" + esc(it[3]) + "</strong>" + (it[4] ? '<div class="largura">' + it[4] + "</div>" : "") + "</li>";
      }).join("") + "</ul>", argumento: argumento };
  }

  function ligarBotaoOferta(el) {
    el.querySelectorAll("[data-comprar]").forEach(function (b) {
      b.addEventListener("click", function (e) { e.stopPropagation(); guardarParaDepois(); marcar("clicou_comprar"); });
    });
    el.querySelectorAll("[data-abrir-completo]").forEach(function (b) {
      b.addEventListener("click", function (e) { e.stopPropagation(); e.preventDefault(); marcar("viu_completo"); abrirCompleto(); });
    });
  }

  // antes de ir pro pagamento: a análise fica guardada só neste aparelho, pra abrir sozinha quando voltar
  function guardarParaDepois() {
    if (estado.exemplo || !estado.lidos) return;
    try { localStorage.setItem(CHAVE_DADOS, JSON.stringify({ lidos: estado.lidos, marcas: estado.marcas, vistos: estado.vistos })); } catch (e) {}
  }
  function recuperarGuardado() {
    try {
      var j = JSON.parse(localStorage.getItem(CHAVE_DADOS) || "null");
      if (!j || !j.lidos) return null;
      j.lidos.forEach(function (a) {
        a.lancamentos.forEach(function (l) { l.data = new Date(l.data); });
        if (a.fatura) ["venc", "de", "ate"].forEach(function (k) { if (a.fatura[k]) a.fatura[k] = new Date(a.fatura[k]); });
      });
      return j;
    } catch (e) { return null; }
  }
  function apagarGuardado() { try { localStorage.removeItem(CHAVE_DADOS); } catch (e) {} }

  var ICONES = [[/CONFERI/, "✅"], [/PARCELAS/, "🧾"], [/DELIVERY/, "🛵"], [/UBER/, "🚗"], [/LUGARES/, "📍"], [/MAIS CAR/, "📈"], [/DIA DE GASTAR/, "📅"], [/FORMIG/, "🐜"], [/CHUTA/, "🤔"], [/NESSE RITMO/, "🔮"],
    [/BANCO/, "🏦"], [/APOSTAS/, "🎰"], [/PINGANDO/, "💧"], [/PLANO DE CORTE/, "✂️"], [/PERFIL/, "🏆"], [/AVISO/, "⚠️"], [/FATURA DE|EM REAIS|ÚLTIMOS/, "💳"]];

  // o número grande sobe contando (R$ 0 → R$ 4.874,52)
  var contando = 0;
  function contar(el, texto) {
    var m = String(texto).match(/^(\D*?)(\d[\d.]*)(.*)$/), vez = ++contando;
    if (!el || !m) return;
    var alvo = +m[2].replace(/\./g, "");
    if (!(alvo >= 10) || !window.requestAnimationFrame) return;
    var t0 = performance.now(), dur = 650;
    (function passo(t) {
      if (vez !== contando) return;
      var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = p < 1 ? m[1] + Math.round(alvo * e).toLocaleString("pt-BR") + m[3] : texto;
      if (p < 1) requestAnimationFrame(passo);
    })(t0);
  }

  function mostrar(i) {
    estado.irOferta = 0;
    var S = estado.slides;
    estado.i = Math.max(0, Math.min(S.length - 1, i));
    var s = S[estado.i], el = $("#slide");
    el.className = "slide escuro" + (s.medio ? " medio" : "") + (s.oferta ? " oferta-slide" : "") + (s.extra ? " tem-extra" : "");
    el.style.setProperty("--c", s.oferta ? "#d4ff3a" : s.cor);
    var icone = ""; ICONES.some(function (ic) { if (ic[0].test(s.kicker)) { icone = ic[1]; return true; } });
    el.innerHTML = '<p class="topo-slide"><b>R$</b> ano em reais' + (estado.exemplo ? '<span class="tag-exemplo">EXEMPLO · ano inventado</span>' : "") + "</p>" + (partilhavel(s) ? '<button class="partilhar" id="partilhar-slide">Postar ↗</button>' : "") + (icone ? '<span class="emoji-fundo" aria-hidden="true">' + icone + "</span>" : "") + '<p class="kicker">' + esc(s.kicker) + '</p><h2 class="grande">' + esc(s.grande) + "</h2>" +
      (s.texto ? '<p class="texto">' + esc(s.texto) + "</p>" : "") + (s.zoeira ? '<p class="zoeira">' + esc(s.zoeira) + "</p>" : "") + (s.extra ? '<div class="extra">' + s.extra + "</div>" : "");
    // o que a pessoa chutou aparece em cima do número de verdade
    if (s.descoberta && estado.chute) el.querySelector(".kicker").insertAdjacentHTML("afterend", '<p class="chute-res">' + (estado.chute.certa ? "🎯 Na mosca. Você chutou " : "Você chutou ") + esc(estado.chute.texto.charAt(0).toLowerCase() + estado.chute.texto.slice(1)) + (estado.chute.certa ? "." : ". Olha o número de verdade:") + "</p>");
    el.querySelectorAll("[data-chute]").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        estado.chute = { texto: b.textContent, certa: b.getAttribute("data-certa") === "1" };
        marcar("chutou"); mostrar(estado.i + 1);
      });
    });
    ligarOferta(el);
    if (!s.oferta) estado.voltarPara = null;
    var ultimo = estado.i === S.length - 1;
    $("#hist-conta").textContent = (estado.i + 1) + " de " + S.length;
    $("#hist-voltar").style.visibility = estado.i ? "visible" : "hidden";
    $("#hist-ir").hidden = ultimo;
    $("#hist-ir").textContent = estado.voltarPara != null ? "Continuar a história →" : estado.i === 0 ? "Começar →" : s.chute ? "Não sei, me mostra →" : "Continuar →";
    document.querySelectorAll("#barras span").forEach(function (b, k) { b.className = k <= estado.i ? "feita" : ""; });
    var verCard = $("#ver-card");
    if (verCard) verCard.addEventListener("click", function () { abrirCard(); });
    var verPainel = $("#ver-painel");
    if (verPainel) verPainel.addEventListener("click", function () { if (liberado() && !estado.exemplo) abrirCompleto(); else abrirPainel(); });
    var post = $("#partilhar-slide");
    if (post) post.addEventListener("click", function (e) {
      e.stopPropagation(); marcar("compartilhou_slide");
      (s.perfil ? desenharCard() : desenharSlide(s, icone)).toBlob(function (b) { compartilharImagem(b, "meu-cartao-em-reais.png", frasePost(s) + " " + convite("slide")); }, "image/png");
    });
    if (s.descoberta) ligarDescoberta(el);
    if (s.oferta) { ligarBotaoOferta(el); marcar("viu_oferta_historia"); }
    contar(el.querySelector(".grande"), s.grande);
    var mais = el.querySelector("[data-mais-faturas]");
    if (mais) mais.addEventListener("click", function (e) { e.stopPropagation(); pedirMaisFaturas(); });
    if (estado.i === S.length - 1) marcar("terminou_analise");
    if (!estado.vistosSlides[estado.i]) { estado.vistosSlides[estado.i] = 1; marcar("slide_" + (estado.i + 1)); }
  }

  // cadeado tocado no meio da história: pula pro slide da oferta e sabe voltar pra onde a pessoa estava
  function ligarOferta(el) {
    el.querySelectorAll("[data-oferta]").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        var k = -1; estado.slides.forEach(function (x, j) { if (x.oferta) k = j; });
        marcar("tocou_cadeado");
        if (k < 0) return irProPlano();
        if (k !== estado.i) estado.voltarPara = estado.i;
        mostrar(k);
      });
    });
  }
  function avancar() {
    if (estado.irOferta && estado.slides[estado.i] && estado.slides[estado.i].descoberta) {
      estado.irOferta = 0;
      var k = -1; estado.slides.forEach(function (x, j) { if (x.oferta) k = j; });
      if (k > estado.i) { estado.voltarPara = estado.i; marcar("foi_pras_outras"); return mostrar(k); }
    }
    estado.irOferta = 0;
    var v = estado.voltarPara;
    if (v != null) { estado.voltarPara = null; return mostrar(v + 1); }
    if (estado.i < estado.slides.length - 1) mostrar(estado.i + 1);
  }
  function recuar() {
    var v = estado.voltarPara;
    if (v != null) { estado.voltarPara = null; return mostrar(v); }
    mostrar(estado.i - 1);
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
          : "Beleza, essa fica na lista das que você mantém.";
        el.classList.add("escolheu");
        if (outras > 0 && m === "revisar" && !(liberado() || estado.exemplo)) { estado.irOferta = outras; $("#hist-ir").textContent = "Ver as outras " + outras + " →"; }
        if (outras > 0) resp.innerHTML += liberado() || estado.exemplo ? " Tem mais " + outras + " pra conferir no plano de corte."
          : ' <button class="mini-oferta acao" data-oferta>🔒 Tem mais ' + outras + " no seu cartão. Ver →</button>";
        ligarOferta(resp);
        if (liberado() && !estado.exemplo && !estado.naoGuardar) guardarParaDepois();
        resp.hidden = false;
        marcar("descoberta_" + m);
      });
    });
  }

  $("#toque-ir").addEventListener("click", avancar);
  $("#toque-voltar").addEventListener("click", recuar);
  $("#hist-ir").addEventListener("click", avancar);
  $("#hist-voltar").addEventListener("click", recuar);
  document.addEventListener("keydown", function (e) {
    if ($("#historia").hidden) return;
    if (e.key === "ArrowRight" || e.key === " ") avancar();
    if (e.key === "ArrowLeft") recuar();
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

  var FONTE = '"Inter Tight", -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  function caixa(ctx, x, y, w, h, raio) { if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, raio); } else { ctx.beginPath(); ctx.rect(x, y, w, h); } }
  function telaDeImagem(cor) {
    var W = 1080, H = 1920, M = 90;
    var cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    var ctx = cv.getContext("2d");
    var rgba = function (hex, a) { var n = parseInt(hex.slice(1), 16); return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")"; };
    ctx.fillStyle = "#09090f"; ctx.fillRect(0, 0, W, H);
    var g1 = ctx.createRadialGradient(80, 120, 0, 80, 120, 1250);
    g1.addColorStop(0, rgba(cor, 0.85)); g1.addColorStop(0.55, rgba(cor, 0.18)); g1.addColorStop(1, "rgba(9,9,15,0)");
    ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H);
    var g2 = ctx.createRadialGradient(W, H, 0, W, H, 1000);
    g2.addColorStop(0, rgba(cor, 0.38)); g2.addColorStop(1, "rgba(9,9,15,0)");
    ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
    // o topo (~270px) e o pé (~250px) do story ficam embaixo da interface do Instagram: nada importante ali
    ctx.fillStyle = "#d4ff3a"; caixa(ctx, M, 250, 76, 76, 22); ctx.fill();
    ctx.fillStyle = "#09090f"; ctx.font = "900 32px " + FONTE; ctx.fillText("R$", M + 15, 300);
    ctx.fillStyle = "#fff"; ctx.font = "800 44px " + FONTE; ctx.fillText("ano em reais", M + 98, 304);
    ctx.fillStyle = "rgba(255,255,255,0.6)"; ctx.font = "600 34px " + FONTE;
    ctx.fillText("Descobre o seu, grátis:", M, H - 372);
    ctx.fillStyle = "#d4ff3a"; ctx.font = "900 56px " + FONTE; ctx.fillText(SITE, M, H - 302);
    ctx.fillStyle = "rgba(255,255,255,0.5)"; ctx.font = "600 28px " + FONTE;
    ctx.fillText("@anoemreais · a fatura não sai do seu celular", M, H - 252);
    return { cv: cv, ctx: ctx, W: W, H: H, M: M };
  }
  var EMBUTIDO = /Instagram|FBAN|FBAV|FB_IAB|FBIOS|Line\/|TikTok|musical_ly/i.test(navigator.userAgent);
  var TOQUE = window.matchMedia && matchMedia("(pointer: coarse)").matches;
  function compartilharImagem(blob, nome, texto) {
    var arq = new File([blob], nome, { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [arq] })) {
      navigator.share({ files: [arq], text: texto }).then(function () { aviso("No story, põe o adesivo de link com " + SITE + " 😉"); }, function (e) { if (e && e.name !== "AbortError") modoPrint(blob); });
      return;
    }
    if (EMBUTIDO || TOQUE) return modoPrint(blob); // navegador do Instagram e celular sem compartilhar: download não funciona, print sempre funciona
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); a.remove();
    aviso("A imagem foi pros seus downloads.");
  }
  // a imagem em tela cheia: segura o dedo pra salvar, ou tira um print
  function modoPrint(blob) {
    marcar("modo_print");
    var fr = new FileReader();
    fr.onload = function () {
      var m = document.createElement("div");
      m.className = "modo-print";
      m.innerHTML = '<img alt="Sua imagem pros stories" src="' + fr.result + '"><p><b>Segura o dedo na imagem e toca em Salvar</b><br>Ou tira um print desta tela 📸</p>' +
        '<div class="mp-botoes"><button class="btn" data-copiar>Copiar o link pro adesivo</button><button class="btn-fantasma" data-fechar>Fechar</button></div>';
      document.body.appendChild(m);
      empilhar({ tela: telaAtual, print: 1 });
      m.querySelector("[data-fechar]").addEventListener("click", function () { history.back(); });
      m.querySelector("[data-copiar]").addEventListener("click", copiarLink);
    };
    fr.readAsDataURL(blob);
  }
  function copiarLink() {
    var url = "https://" + SITE;
    var ok = function () { aviso("Link copiado. No story, usa o adesivo de LINK e cola 😉"); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, function () { aviso(url); });
    else aviso(url);
  }
  var convite = function (origem) { return "Descobre o seu, grátis: " + (EH_PERFIL ? SITE + " no Instagram, link na bio" : "https://" + SITE + "/?r=" + (origem || "post")); };
  // a frase que vai junto do post: puxa conversa, sem valor em reais
  function frasePost(s) {
    if (/DELIVERY/.test(s.kicker)) return "Pedi " + s.grande.replace(" pedidos", "") + " deliveries esse ano 🛵 Duvido você pedir menos.";
    if (/UBER/.test(s.kicker)) return s.grande + " de app esse ano 🚗 E você?";
    if (/FORMIG/.test(s.kicker)) return s.grande + " de menos de 30 conto 🐜 Juntas viraram um estrago.";
    if (/DIA DE GASTAR/.test(s.kicker)) return "Meu dia de gastar é " + s.grande + " 😅 E o seu?";
    if (/MAIS CAR/.test(s.kicker)) return "Meu mês mais caro foi " + s.grande + " 💸 E o seu?";
    if (s.perfil) return "Meu perfil de gastos: " + s.grande + " 👀 Qual é o seu?";
    return s.grande + " 👀 E o seu?";
  }

  // um slide vira imagem de stories: só o número e a frase. Slide com valor em reais ou nome de loja não entra.
  var PARTILHAVEL = /DELIVERY|UBER|DIA DE GASTAR|MAIS CAR|FORMIG/;
  function partilhavel(s) { return !estado.exemplo && (s.perfil || (PARTILHAVEL.test(s.kicker) && !/R\$/.test(s.grande))); }
  function desenharSlide(s, icone) {
    var t = telaDeImagem(s.cor), ctx = t.ctx, W = t.W, M = t.M, y = 640;
    if (icone) { ctx.fillStyle = "#fff"; ctx.font = '230px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'; ctx.fillText(icone, W - M - 250, 520); }
    ctx.font = "800 30px " + FONTE;
    var lk = ctx.measureText(s.kicker).width;
    ctx.fillStyle = "rgba(255,255,255,0.1)"; caixa(ctx, M, y, lk + 86, 68, 34); ctx.fill();
    ctx.fillStyle = s.cor; ctx.beginPath(); ctx.arc(M + 34, y + 34, 10, 0, 6.3); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.fillText(s.kicker, M + 58, y + 45);
    y += 110;
    var tam = 200; ctx.font = "900 " + tam + "px " + FONTE;
    var linhas = quebrar(ctx, s.grande, W - 2 * M);
    while ((linhas.length > 2 || ctx.measureText(linhas[0]).width > W - 2 * M) && tam > 90) { tam -= 10; ctx.font = "900 " + tam + "px " + FONTE; linhas = quebrar(ctx, s.grande, W - 2 * M); }
    ctx.fillStyle = "#fff";
    linhas.forEach(function (l) { y += tam * 0.98; ctx.fillText(l, M, y); });
    if (s.zoeira) {
      y += 90; ctx.font = "700 46px " + FONTE;
      var lz = quebrar(ctx, s.zoeira, W - 2 * M - 90), hz = lz.length * 62 + 64;
      ctx.fillStyle = "rgba(255,255,255,0.08)"; caixa(ctx, M, y, W - 2 * M, hz, 30); ctx.fill();
      ctx.fillStyle = s.cor; caixa(ctx, M, y, 10, hz, 5); ctx.fill();
      ctx.fillStyle = "#fff";
      lz.forEach(function (l, i) { ctx.fillText(l, M + 46, y + 78 + i * 62); });
    }
    return t.cv;
  }

  // o card não leva valor em reais nem nome de loja: só porcentagem, contagem e perfil
  function desenharCard() {
    var r = estado.r, t = telaDeImagem(r.perfil.cor), ctx = t.ctx, W = t.W, H = t.H, M = t.M, y = 330;
    y += 90;
    ctx.fillStyle = "#d4ff3a"; ctx.font = "800 34px " + FONTE; ctx.fillText(r.periodo.completo ? "MEU " + r.ano + " EM REAIS" : "MEU CARTÃO EM REAIS", M, y);
    y += 20;
    y += 80;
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
    if (r.periodo.meses >= 2) fatos.push([r.mesMaisCaro.mes, "foi o mês mais caro"]);
    else fatos.push([r.diaFavorito, "é o meu dia de gastar"]);
    fatos = fatos.slice(0, 4);

    var by = Math.max(y + 70, 900), bh = 118, gap = 18;
    while (fatos.length > 2 && by + fatos.length * (bh + gap) - gap > H - 430) fatos.pop();
    fatos.forEach(function (f, i) {
      var yy = by + i * (bh + gap);
      ctx.fillStyle = "rgba(255,255,255,0.07)"; ctx.strokeStyle = "rgba(255,255,255,0.14)"; ctx.lineWidth = 2;
      caixa(ctx, M, yy, W - 2 * M, bh, 32); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#d4ff3a"; ctx.font = "900 62px " + FONTE; ctx.fillText(f[0], M + 40, yy + 81);
      var w = ctx.measureText(f[0]).width;
      ctx.fillStyle = "#fff"; ctx.font = "700 34px " + FONTE; ctx.fillText(f[1], M + 40 + w + 26, yy + 75);
    });

    return t.cv;
  }

  var cardBlob = null;
  function abrirCard(aba) {
    var cv = desenharCard();
    cv.toBlob(function (b) {
      cardBlob = b;
      var url = URL.createObjectURL(b);
      $("#card-previa").src = url;
      $("#baixar").href = url;
    }, "image/png");
    $("#preco").textContent = C.PRECO || "R$ 19,90";
    var of = ofertaCompleta(estado.r);
    $("#oferta-titulo").textContent = of.titulo;
    $("#oferta-corpo").innerHTML = of.corpo;
    $("#oferta-argumento").textContent = of.argumento;
    $("#oferta-botao").innerHTML = botaoOferta();
    ligarBotaoOferta($("#oferta-botao"));
    var ex = estado.exemplo, pago = liberado() && !ex;
    $("#card-exemplo").hidden = !ex;
    $("#compartilhar").hidden = ex; $("#baixar").hidden = ex; $("#dica-link").hidden = ex;
    $("#oferta").hidden = pago;
    ir("card", aba);
    if (!pago) marcar("viu_oferta_card");
  }

  $("#compartilhar").addEventListener("click", function () {
    marcar("compartilhou");
    if (!cardBlob) return;
    compartilharImagem(cardBlob, "meu-ano-em-reais.png", "Meu perfil de gastos: " + estado.r.perfil.titulo + " 👀 Qual é o seu? " + convite("card"));
  });
  $("#baixar").addEventListener("click", function (e) {
    marcar("baixou_card");
    if ((EMBUTIDO || TOQUE) && cardBlob) { e.preventDefault(); modoPrint(cardBlob); }
  });
  $("#copiar-link").addEventListener("click", copiarLink);

  function pedirMaisFaturas() {
    estado.acumular = true; marcar("mais_faturas"); ir("arquivo");
    var av = $("#aviso-pago"); av.textContent = "Escolhe as outras faturas. As que você já mandou continuam aqui."; av.hidden = false;
  }

  // ---------------- painel (a home do app) ----------------
  function aviso(texto) {
    var t = $("#toast"); t.textContent = texto; t.hidden = false;
    clearTimeout(aviso.t); aviso.t = setTimeout(function () { t.hidden = true; }, 2600);
  }
  function irProPlano() {
    if (liberado() || estado.exemplo) { marcar("viu_completo"); return abrirCompleto(); }
    abrirCard("plano");
    // o preço e o botão de comprar precisam aparecer sem rolar
    setTimeout(function () { $("#oferta-botao").scrollIntoView({ behavior: "smooth", block: "center" }); }, 60);
  }
  function abrirPainel(categoria) {
    Painel.render($("#painel"), estado.r, { exemplo: estado.exemplo, liberado: liberado() || estado.exemplo, abrirCategoria: categoria, preco: C.PRECO,
      aoPedirPlano: irProPlano, aoPedirFaturas: pedirMaisFaturas,
      aoAjustar: function (chave, para, nome) {
        estado.ajustes[chave] = para;
        if (!estado.exemplo) { try { localStorage.setItem(CHAVE_AJUSTES, JSON.stringify(estado.ajustes)); } catch (e) {} }
        estado.r = analisar(estado.lidos);
        montarHistoria();
        marcar("ajustou_categoria");
        abrirPainel();
        aviso("Pronto: " + nome + " agora é " + Nucleo.CATEGORIAS[para].nome.toLowerCase() + ".");
      } });
    ir("painel");
    marcar("viu_painel");
  }
  $("#nav").addEventListener("click", function (e) {
    var b = e.target.closest("[data-aba]");
    if (!b) return;
    var a = b.getAttribute("data-aba");
    if (a === "painel") abrirPainel();
    if (a === "card") abrirCard("card");
    if (a === "plano") irProPlano();
  });

  // ---------------- completo ----------------
  function abrirCompleto(confirmado) {
    montarHistoria(); // quem liberou vê a história e o raio-x sem cadeado
    var salvar = function () { if (!estado.exemplo && !estado.naoGuardar) guardarParaDepois(); };
    Completo.render($("#completo"), estado.r, { exemplo: estado.exemplo, marcas: estado.marcas, vistos: estado.vistos, aoAbrirRaioX: function () { abrirPainel(); },
      aoSalvar: salvar, aoApagar: function () { estado.naoGuardar = true; apagarGuardado(); }, marcar: marcar, embutido: EMBUTIDO });
    if (confirmado) $("#completo").insertAdjacentHTML("afterbegin", '<p class="confirmado">✓ Pagamento confirmado. Seu plano tá liberado e fica salvo neste navegador.</p>');
    ir("completo");
    salvar(); // quem pagou abre o site de novo e o plano tá lá (fica só no aparelho, e dá pra apagar)
  }

  // liberou (pagamento ou código): abre o plano com o que tiver à mão
  function abrirGuardado(g, confirmado) {
    estado.exemplo = false; estado.naoGuardar = false; estado.lidos = g.lidos; estado.marcas = g.marcas || {}; estado.vistos = g.vistos || {};
    estado.r = analisar(g.lidos);
    abrirCompleto(confirmado);
  }
  function liberar(doPagamento) {
    try { localStorage.setItem(CHAVE_LIBERADO, "1"); } catch (e) {}
    // pede pro navegador não limpar o que tá guardado deste site
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
    $("#volta").hidden = true; $("#ja-capa").hidden = true; $("#ja-topo").hidden = true;
    marcar(doPagamento ? "liberou_pagamento" : "liberou_completo");
    if (estado.r && !estado.exemplo) return abrirCompleto(doPagamento);
    var g = recuperarGuardado();
    if (g) { try { return abrirGuardado(g, doPagamento); } catch (e) {} }
    // pagou em outro aparelho (ou limpou o navegador): escolhe as faturas de novo e o plano abre direto
    estado.exemplo = false;
    ir("arquivo");
    var av = $("#aviso-pago"); av.hidden = false;
  }

  // a outra aba (a do pagamento) liberou: esta abre o plano sozinha
  window.addEventListener("storage", function (e) {
    if (e.key === CHAVE_LIBERADO && e.newValue === "1" && estado.r && !estado.exemplo) abrirCompleto(true);
  });

  function sha256(t) {
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
    });
  }
  // o código vale na oferta ("pagou e não abriu?") e na capa ("já comprei"): é por ele que o acesso volta em outro aparelho
  document.querySelectorAll("form[data-codigo]").forEach(function (f) {
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var cod = f.querySelector("input").value.trim().toUpperCase(), aviso = f.parentNode.querySelector(".erro");
      if (!cod) return;
      sha256(cod).then(function (h) {
        if ((C.CODIGOS || []).indexOf(h) > -1) {
          aviso.hidden = true;
          if (estado.exemplo) { try { localStorage.setItem(CHAVE_LIBERADO, "1"); } catch (x) {} marcar("liberou_completo"); aviso.textContent = "Código certo! Agora solta a sua fatura pra ver o seu plano."; aviso.hidden = false; }
          else liberar(false);
        } else { aviso.textContent = "Esse código não bateu. Confere no guia que chegou no e-mail da compra."; aviso.hidden = false; }
      });
    });
  });

  $("#ja-topo").addEventListener("click", function () {
    var d = $("#ja-capa"); d.hidden = false; d.open = true;
    d.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(function () { d.querySelector("input").focus({ preventScroll: true }); }, 400);
  });
  // quem já pagou e volta: a capa mostra o caminho de volta pro plano
  (function boasVindas() {
    if (!liberado() || /liberar=/.test(location.search + location.hash)) return;
    var caixa = $("#volta"), g = recuperarGuardado();
    $("#ja-capa").hidden = true; $("#ja-topo").hidden = true;
    caixa.innerHTML = g
      ? '<b>✓ Seu plano tá salvo neste navegador</b><button class="btn btn-grande" id="abrir-salvo">Abrir meu plano →</button>'
      : "<b>✓ Seu acesso tá liberado neste navegador</b><span>Solta a fatura e o seu plano completo abre.</span>";
    caixa.hidden = false;
    if (g) $("#abrir-salvo").addEventListener("click", function () {
      var atual = recuperarGuardado();
      if (!atual) { caixa.hidden = true; return; }
      try { abrirGuardado(atual); marcar("voltou_pro_plano"); } catch (e) { caixa.hidden = true; }
    });
  })();

  (function voltaDoPagamento() {
    var m = (location.search + location.hash).match(/liberar=([A-Za-z0-9-]+)/);
    if (!m) return;
    try { history.replaceState(null, "", location.pathname); } catch (e) {}
    sha256(m[1].trim().toUpperCase()).then(function (h) {
      if ((C.CODIGOS || []).indexOf(h) > -1) liberar(true);
    });
  })();
})();
