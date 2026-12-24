/* As telas: arquivo → contagem → história → card → oferta → completo. */
(function () {
  "use strict";
  var C = window.CONFIG || {};
  var $ = function (s) { return document.querySelector(s); };
  var brl0 = function (v) { return "R$\u00a0" + Math.round(v).toLocaleString("pt-BR"); };
  var brl = function (v) { return "R$\u00a0" + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var SITE = (C.SITE || "ano.ringue.app").replace(/^www\./, "");
  var EH_PERFIL = SITE.charAt(0) === "@";
  var IG = "@" + (C.INSTAGRAM || "cade.fatura");
  document.querySelectorAll("[data-ig]").forEach(function (a) { if (a.tagName === "A") a.href = "https://instagram.com/" + IG.slice(1); if (!a.children.length) a.textContent = IG; });
  // preço com prazo de verdade: até o dia marcado vale o PRECO e o site avisa a data; depois ele passa a mostrar o novo, sozinho
  var PRAZO = "", PRAZO_CURTO = "";
  try {
    if (C.PRECO_ATE && C.PRECO_DEPOIS) {
      var fimPreco = new Date(C.PRECO_ATE + "T23:59:59");
      if (new Date() > fimPreco) C.PRECO = C.PRECO_DEPOIS;
      else PRAZO = (C.PRECO || "R$ 19,90").replace(" ", "\u00a0") + " só até " + fimPreco.getDate() + "/" + (fimPreco.getMonth() + 1) + ". Em janeiro vai pra " + C.PRECO_DEPOIS.replace(" ", "\u00a0") + ".";
      if (PRAZO) PRAZO_CURTO = (C.PRECO || "R$ 19,90").replace(" ", "\u00a0") + " até " + fimPreco.getDate() + "/" + (fimPreco.getMonth() + 1) + " · depois " + C.PRECO_DEPOIS.replace(" ", "\u00a0");
    }
  } catch (e) {}
  document.querySelectorAll("[data-prazo]").forEach(function (el) { el.textContent = PRAZO; el.hidden = !PRAZO; });
  document.querySelectorAll("[data-preco]").forEach(function (el) { el.textContent = (C.PRECO || "R$ 19,90").replace(" ", "\u00a0"); });
  // e-mail de contato só aparece se estiver preenchido no config (vazio = só o direct)
  var CONTATO = C.CONTATO_EMAIL ? ' ou no e-mail <a href="mailto:' + esc(C.CONTATO_EMAIL) + '">' + esc(C.CONTATO_EMAIL) + "</a>" : "";
  document.querySelectorAll("[data-contato-email]").forEach(function (el) { el.innerHTML = CONTATO; });
  // de onde a pessoa chegou (anúncio, bio...): só o nome curto do link, limpo, e fica só nesta aba
  var ORIGEM = "direto";
  try {
    var q = new URLSearchParams(location.search);
    ORIGEM = (q.get("utm_campaign") || q.get("utm_source") || q.get("r") || sessionStorage.getItem("cade_origem") || "direto").replace(/[^a-z0-9_-]/gi, "").slice(0, 40) || "direto";
    sessionStorage.setItem("cade_origem", ORIGEM);
  } catch (e) {}

  // quem veio de anúncio da Meta: o código daquele clique (o "fbclid" que a própria Meta põe no link) segue junto pro checkout da Hotmart,
  // pra plataforma de anúncio saber que o anúncio gerou a venda. Fica só nesta aba e nenhum dado da fatura vai junto. Está dito na página de privacidade.
  var CLIQUE = "";
  try {
    CLIQUE = (new URLSearchParams(location.search).get("fbclid") || sessionStorage.getItem("cade_clique") || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 600);
    if (CLIQUE) sessionStorage.setItem("cade_clique", CLIQUE);
  } catch (e) {}

  var estado = { r: null, exemplo: false, slides: [], i: 0, marcas: {}, lidos: null, ajustes: {}, vistos: {}, chute: null, voltarPara: null, naoGuardar: false, vistosSlides: {} };
  // correções de categoria que a pessoa fez (loja -> categoria). Ficam só neste aparelho.
  var CHAVE_AJUSTES = "anoemreais_ajustes";
  function ajustesSalvos() { try { return JSON.parse(localStorage.getItem(CHAVE_AJUSTES) || "{}") || {}; } catch (e) { return {}; } }
  function analisar(lidos) { return Nucleo.analisar(lidos, { ajustes: estado.exemplo ? estado.ajustes : (estado.ajustes = ajustesSalvos()) }); }

  // contagem de eventos (o nome do evento e, no máximo, o lugar do botão e a origem; nenhum dado do extrato sai daqui).
  // o que acontece antes do Umami carregar espera na fila, em vez de se perder
  var fila = [];
  // no servidor local (meus testes) nada é contado: a medição é só de visita de verdade
  var MEDIR = !!C.UMAMI_ID && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  // semExemplo: evento da capa, que conta igual mesmo pra quem já abriu o exemplo e voltou
  function marcar(evento, dados, semExemplo) {
    var nome = evento + (estado.exemplo && !semExemplo ? "_exemplo" : "");
    try {
      if (!MEDIR) return;
      if (window.umami) { if (dados) window.umami.track(nome, dados); else window.umami.track(nome); }
      else fila.push([nome, dados]);
    } catch (e) {}
  }
  if (MEDIR) {
    var s = document.createElement("script");
    s.defer = true; s.src = "https://cloud.umami.is/script.js"; s.setAttribute("data-website-id", C.UMAMI_ID);
    s.onload = function () {
      try { fila.splice(0).forEach(function (x) { if (x[1]) window.umami.track(x[0], x[1]); else window.umami.track(x[0]); }); } catch (e) {}
    };
    document.head.appendChild(s);
  }

  // ---------------- navegação ----------------
  var COM_NAV = { painel: "painel", card: "card", completo: "plano" };
  var telaAtual = "inicio", abaAtual = null, posHist = 0, doHistorico = false;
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
    if (t !== "inicio" && !estado.r && t !== "arquivo" && t !== "chute") t = "inicio";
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
    document.documentElement.removeAttribute("data-entrada"); // a tela pintada antes do site carregar (js/pre.js) dá lugar à de verdade
    document.body.setAttribute("data-tela", id); // o CSS sabe qual tela tá aberta (a capa usa a largura toda no notebook)
    // capa, arquivo e contagem são o papel da revista; dentro (história, painel, capa, dossiê) são as páginas pretas
    document.body.classList.toggle("papel", id === "inicio" || id === "arquivo" || id === "lendo" || id === "chute");
    document.querySelectorAll(".tela").forEach(function (t) { t.hidden = t.id !== id; });
    var nav = $("#nav"); aba = aba || COM_NAV[id]; abaAtual = aba || null;
    nav.hidden = !aba || !estado.r;
    document.body.classList.toggle("com-nav", !nav.hidden);
    nav.querySelectorAll("button").forEach(function (b) { b.classList.toggle("ativa", b.getAttribute("data-aba") === aba); });
    var cad = nav.querySelector("[data-cadeado]"); if (cad) cad.hidden = liberado() || estado.exemplo;
    document.body.classList.toggle("em-historia", id === "historia");
    window.scrollTo(0, 0);
    if (id === "arquivo") { precarregar(); $("#chute-guardado").hidden = !palpiteSalvo() || !$("#aviso-pago").hidden; }
    if (id === "inicio" && rvs) setTimeout(verRv, 0);
  }
  // capa: o que fica abaixo da primeira tela aparece quando entra na tela (sem isso, tudo já nasce visível)
  var rvs = [].slice.call(document.querySelectorAll(".capa-resto .rv"));
  function verRv() {
    if (telaAtual !== "inicio" || !rvs.length) return;
    var alt = window.innerHeight;
    rvs = rvs.filter(function (el) { if (el.getBoundingClientRect().top < alt * 0.92) { el.classList.add("viu"); return false; } return true; });
  }
  try {
    if (rvs.length && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) {
      document.documentElement.classList.add("rv-on");
      window.addEventListener("scroll", verRv, { passive: true });
      window.addEventListener("resize", verRv);
      verRv();
    } else rvs = [];
  } catch (e) { rvs = []; document.documentElement.classList.remove("rv-on"); }
  // a entrada da capa (palavras subindo, cartão chegando) roda só na chegada, não a cada volta pra capa
  setTimeout(function () { document.documentElement.classList.remove("chegou"); }, 2200);
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-ir]");
    if (b) {
      e.preventDefault();
      var para = b.getAttribute("data-ir");
      if (para === "arquivo") marcar(telaAtual === "inicio" ? "abriu_arquivo" : "abriu_arquivo_" + telaAtual);
      ir(para);
    }
  });

  // quem chega e não toca em nada: leu a capa? (só o nome do evento, uma vez cada)
  function rolouCapa() {
    if (telaAtual !== "inicio" || window.scrollY < window.innerHeight * 0.4) return;
    window.removeEventListener("scroll", rolouCapa);
    marcar("rolou_capa", null, true);
  }
  window.addEventListener("scroll", rolouCapa, { passive: true });
  // quem cai direto no chute e não toca: chegou a olhar a pergunta (3s, 10s) ou saiu na hora?
  var segundosNoChute = 0, relogioChute = setInterval(function () {
    if (telaAtual !== "chute" || document.visibilityState !== "visible") return;
    segundosNoChute++;
    if (segundosNoChute === 3) marcar("chute_3s", null, true);
    if (segundosNoChute >= 10) { clearInterval(relogioChute); marcar("chute_10s", null, true); }
  }, 1000);
  var segundosNaCapa = 0, relogioCapa = setInterval(function () {
    if (telaAtual !== "inicio" || document.visibilityState !== "visible") { segundosNaCapa = 0; return; }
    if (++segundosNaCapa >= 15) { clearInterval(relogioCapa); marcar("ficou_15s", null, true); }
  }, 1000);

  // ---------------- exemplo ----------------
  document.querySelectorAll("[data-exemplo]").forEach(function (b) {
    b.addEventListener("click", function () {
      estado.exemplo = true; estado.ajustes = {}; estado.naoLidos = [];
      estado.lidos = Nucleo.exemplo().filter(function (x) { return x.tipo === "cartao"; }); // o exemplo é a retrospectiva do cartão, igual à prévia da capa
      marcar("abriu_exemplo");
      comecar(analisar(estado.lidos));
    });
  });
  // a capa mostra o produto antes de pedir a fatura: é o painel de verdade, com o ano inventado do exemplo
  try { if ($("#previa") && window.Painel) Painel.previa($("#previa"), Nucleo.analisar(Nucleo.exemplo().filter(function (x) { return x.tipo === "cartao"; }))); } catch (e) {}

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
      : "A senha do PDF não é a do app nem a do cartão: em muitos bancos são os primeiros números do CPF (o e-mail do banco diz qual é). Ela só destranca o arquivo aqui e não fica salva.";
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
      box.hidden = true; marcar("pulou_senha");
      concluir(lidos, problemas.concat(trancados.map(function (a) { return a.name + " (tem senha)"; })));
    };
    setTimeout(function () { box.scrollIntoView({ behavior: "smooth", block: "center" }); campo.focus({ preventScroll: true }); }, 30);
    marcar("pdf_com_senha");
  }
  // qual erro derrubou quem chegou (só o tipo; o nome do arquivo e o texto da mensagem não saem daqui)
  function tipoErro(m) {
    return /extrato da conta/.test(m) ? "extrato" : /^Print/.test(m) ? "print" : /não é a fatura/.test(m) ? "formato"
      : /mais de uma fatura/.test(m) ? "varias_faturas" : /boleto/.test(m) ? "boleto" : /Não achei as compras/.test(m) ? "sem_compras"
      : /leitor|internet/.test(m) ? "leitor" : /Não consegui abrir/.test(m) ? "pdf_invalido" : "outro";
  }
  function concluir(lidos, problemas, print) {
    lendo(false);
    entrada.value = "";
    if (!lidos.length) {
      var msg = problemas[0] || "Não consegui ler esses arquivos. Confere se é o PDF da fatura que o banco mandou.";
      mostrarErro(msg, print || /extrato da conta|Não achei as compras|mais de uma fatura|boleto/.test(msg));
      return marcar("erro_arquivo", { tipo: tipoErro(problemas[0] || "") });
    }
    if (estado.acumular && estado.lidos && !estado.exemplo) lidos = estado.lidos.concat(lidos);
    estado.acumular = false;
    estado.naoLidos = problemas.map(function (p) { return /^Print da tela/.test(p) ? "o print (preciso do PDF da fatura)" : p; });
    $("#aviso-pago").hidden = true;
    estado.exemplo = false;
    estado.lidos = lidos;
    marcar("subiu_extrato");
    comecar(analisar(lidos));
  }

  // quem chegou sem a fatura na mão guarda o link (sem pegar dado nenhum)
  function guardarPraDepois() {
    // o chute (só as três faixas tocadas) vai junto no link: quem volta por outro navegador não perde a comparação
    var pal = palpiteSalvo();
    var url = "https://" + (C.SITE || "ano.ringue.app") + "/?utm_source=lembrete" + (pal ? "&p=" + PERGUNTAS.map(function (q) { return pal[q.id]; }).join("") : "");
    marcar("guardou_pra_depois", null, true);
    var copiar = function () {
      var ok = function () { aviso("Link copiado. Cola no seu WhatsApp ou nas notas pra lembrar. E segue o " + IG + " 😉"); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, function () { aviso("Anota: " + url); });
      else aviso("Anota: " + url);
    };
    if (navigator.share) navigator.share({ title: "CADÊ?", text: pal ? "Conferir meu chute com a fatura do cartão" : "Lembrar de investigar pra onde foi meu dinheiro", url: url }).catch(function (e) { if (!e || e.name !== "AbortError") copiar(); });
    else copiar();
  }
  $("#guardar-depois").addEventListener("click", guardarPraDepois);

  // ---------------- o chute antes da fatura ----------------
  // quem chega sem o PDF na mão começa por aqui: cinco toques (duas perguntas fáceis e três chutes) e a fatura vira o jeito de conferir.
  // As faixas são por mês, no cartão, e batem com as categorias do raio-x.
  var CHAVE_PALPITE = "anoemreais_palpite";
  var PERGUNTAS = [
    { id: "delivery", emoji: "🛵", nome: "Delivery", titulo: "Quanto você acha que vai por mês em <em>delivery?</em>", sub: "iFood, Rappi, Zé Delivery… tudo que chega na porta e passa no cartão.", cortes: [100, 300, 600] },
    { id: "assinaturas", emoji: "📺", nome: "Assinaturas", titulo: "E em <em>assinatura?</em>", sub: "Streaming, app, academia: tudo que cobra sozinho todo mês no cartão.", cortes: [50, 150, 300] },
    { id: "transporte", emoji: "🚗", nome: "Uber, 99 e transporte", titulo: "E em Uber, 99 e <em>transporte?</em>", sub: "Corrida de app, táxi, metrô e ônibus que passam no cartão.", cortes: [50, 150, 400] }
  ];
  function palpiteValido(p) { return !!p && PERGUNTAS.every(function (q) { return p[q.id] === 0 || p[q.id] === 1 || p[q.id] === 2 || p[q.id] === 3; }); }
  function palpiteSalvo() { try { var p = JSON.parse(localStorage.getItem(CHAVE_PALPITE) || "null"); return palpiteValido(p) ? p : null; } catch (e) { return null; } }
  function faixa(q, k) { var c = q.cortes; return k === 0 ? "até " + brl0(c[0]) : k === 3 ? "mais de " + brl0(c[2]) : brl0(c[k - 1]) + " a " + brl0(c[k]); }
  function faixaDe(q, v) { return v <= q.cortes[0] ? 0 : v <= q.cortes[1] ? 1 : v <= q.cortes[2] ? 2 : 3; }
  // antes dos chutes, duas perguntas fáceis sobre a relação com a fatura (um toque cada): a resposta vira o que eu destaco no fim.
  // Ficam guardadas à parte do chute, só no aparelho.
  var CHAVE_PERFIL = "anoemreais_perfil";
  var PERFIL = [
    { id: "susto", titulo: "Quando a fatura do cartão chega, <em>o que acontece?</em>", sub: "5 toques, sem cadastro. No fim você descobre se conhece a própria fatura.",
      ops: ["Pago e nem abro", "Olho o total e levo um susto", "Confiro compra por compra", "Já tive que parcelar a fatura"],
      eco: ["Então tem coisa aí dentro que você nunca viu.", "O total você já conhece. Falta saber do que ele é feito.", "Boa. Então você vai saber dizer se eu acertei.", "Sem julgamento. O primeiro passo é ver do que ela é feita."] },
    { id: "dor", titulo: "E o que mais te <em>incomoda</em> nela?", sub: "Escolhe a que mais pega. É por ela que eu começo.",
      ops: ["Não sei pra onde o dinheiro vai", "Assinatura que eu nem uso mais", "Parcela que não acaba nunca", "Delivery e Uber somando demais"],
      eco: ["Anotado. As coisas que mais levaram seu dinheiro são a primeira coisa que eu te mostro.", "Anotado. Assinatura é a primeira coisa que eu procuro na fatura.", "Anotado. Eu somo quanto de parcela ainda vem pela frente.", "Anotado. Eu somo delivery e corrida, um por um."] }
  ];
  var PASSOS = PERFIL.map(function (q) { return { perfil: true, q: q }; }).concat(PERGUNTAS.map(function (q) { return { perfil: false, q: q }; }));
  function perfilSalvo() {
    try { var p = JSON.parse(localStorage.getItem(CHAVE_PERFIL) || "null") || {}, o = {}; PERFIL.forEach(function (q) { var k = p[q.id]; if (k === 0 || k === 1 || k === 2 || k === 3) o[q.id] = k; }); return o; } catch (e) { return {}; }
  }
  var passoChute = 0, palpite = {}, perfil = {};
  function chuteNaCapa() { var b = $("#ir-chute"); if (b && palpiteSalvo()) b.textContent = "Seu chute tá guardado · conferir com a fatura →"; }
  var chuteDireto = false; // chegou do anúncio e caiu direto na primeira pergunta
  function abrirChute(direto) {
    var salvo = palpiteSalvo();
    palpite = salvo || {}; perfil = salvo ? perfilSalvo() : {}; passoChute = salvo ? PASSOS.length : 0;
    chuteDireto = direto === true;
    marcar(salvo ? "voltou_pro_chute" : chuteDireto ? "chute_direto" : "abriu_chute", null, true);
    ir("chute"); desenharChute();
  }
  // o que o chute dá no ano: soma das faixas tocadas, vezes 12
  function chuteNoAno(p) {
    var lo = 0, hi = 0, aberto = false;
    PERGUNTAS.forEach(function (q) { var k = p[q.id], c = q.cortes; lo += k ? c[k - 1] : 0; if (k === 3) aberto = true; else hi += c[k]; });
    return aberto ? "mais de " + brl0(lo * 12) : lo === 0 ? "até " + brl0(hi * 12) : brl0(lo * 12) + " a " + brl0(hi * 12);
  }
  // a resposta de volta, em uma linha, no topo da pergunta seguinte. No chute é só a conta: a faixa por mês, vezes 12.
  function ecoDoPasso(i) {
    var p = PASSOS[i], q = p.q;
    if (p.perfil) return q.eco[perfil[q.id]] || "";
    var k = palpite[q.id], c = q.cortes;
    return q.nome + ": " + (k === 0 ? "até " + brl0(c[0] * 12) : k === 3 ? "mais de " + brl0(c[2] * 12) : "de " + brl0(c[k - 1] * 12) + " a " + brl0(c[k] * 12)) + " no ano, pelo seu chute.";
  }
  // o que só a fatura responde (tudo isso aparece na leitura grátis); o que a pessoa disse que mais incomoda sobe pro topo
  var SO_FATURA = [
    ["O total que passou no cartão", "R$ ?"],
    ["As 3 coisas que mais levaram seu dinheiro", "?"],
    ["Quantas assinaturas tão te cobrando", "?"],
    ["Quanto de parcela ainda vem pela frente", "R$ ?"],
    ["Delivery e corrida: seu chute contra o real", "?"]
  ];
  function barraChute() { var b = $("#chute-barra"); if (b) b.style.width = Math.max(6, Math.round(Math.min(passoChute, PASSOS.length) / PASSOS.length * 100)) + "%"; }
  function desenharChute() {
    var el = $("#chute-corpo"), n = PASSOS.length;
    barraChute();
    // a primeira pergunta já vem escrita no index.html (pra aparecer antes do site carregar): não redesenha por cima dela
    var pronta = el.getAttribute("data-pronto") === "0"; el.removeAttribute("data-pronto");
    if (pronta && passoChute === 0) { window.scrollTo(0, 0); return; }
    if (passoChute < n) {
      var p = PASSOS[passoChute], q = p.q, primeira = passoChute === 0, primeiroChute = !p.perfil && PASSOS[passoChute - 1] && PASSOS[passoChute - 1].perfil;
      var eco = passoChute > 0 ? ecoDoPasso(passoChute - 1) : "";
      el.innerHTML = (eco ? '<p class="chute-eco">' + esc(eco) + "</p>" : "") +
        '<p class="kicker">' + (primeira ? "RETROSPECTIVA DO CARTÃO" : p.perfil ? "PERGUNTA" : "CHUTA") + " · " + (passoChute + 1) + " DE " + n + "</p><h2>" + (primeiroChute ? "Agora chuta: quanto vai por mês em <em>delivery?</em>" : q.titulo) + '</h2><p class="sub-arquivo">' + esc(q.sub) + (primeiroChute ? " Depois a sua fatura diz se você acertou." : "") + '</p><div class="palpites">' +
        [0, 1, 2, 3].map(function (k) { var t = p.perfil ? q.ops[k] : faixa(q, k); return '<button type="button" data-palpite="' + k + '">' + esc(t.charAt(0).toUpperCase() + t.slice(1)) + "</button>"; }).join("") +
        '</div><p class="chute-nota">' + (primeira ? "5 toques · grátis · sem cadastro" : p.perfil ? "" : "Sem pensar muito: vale o primeiro número que vier na cabeça.") + "</p>";
    } else {
      var dor = perfil.dor, ordem = [0, 1, 2], topo = dor === 0 ? 1 : dor === 1 ? 2 : dor === 2 ? 3 : dor === 3 ? 4 : -1;
      if (topo > -1) ordem = [topo].concat([0, 1, 2, 3, 4].filter(function (k) { return k !== topo; })).slice(0, 3); // três linhas: no celular pequeno o botão ainda cabe na primeira tela
      el.innerHTML = '<p class="kicker">SEU CHUTE</p><h2>Pelo seu chute, vão <em>' + chuteNoAno(palpite) + '</em> por ano nisso.</h2>' +
        '<p class="so-fatura-t">Chute é chute. O que só a sua fatura responde:</p><ul class="so-fatura">' +
        ordem.map(function (k, i) { return "<li" + (i === 0 && topo > -1 ? ' class="sua"' : "") + "><span>" + (i === 0 && topo > -1 ? "<small>O que mais te incomoda</small>" : "") + esc(SO_FATURA[k][0]) + "</span><b>" + SO_FATURA[k][1] + "</b></li>"; }).join("") + "</ul>" +
        '<button class="btn btn-grande" data-ir="arquivo">Ver o número de verdade →</button>' +
        '<p class="sob-botao">A fatura chega todo mês no seu e-mail: busca <b>fatura</b> e baixa o PDF. Eu leio em segundos e comparo com o seu chute.<br>Grátis · sem cadastro · a fatura não sai do seu celular</p>' +
        '<div class="depois"><button class="btn-link" type="button" data-guardar>Tá sem a fatura agora? Guarda o link pra depois</button>' +
        '<button class="btn-link" type="button" id="chute-refazer">Responder de novo</button></div>';
    }
    window.scrollTo(0, 0);
  }
  $("#chute-corpo").addEventListener("click", function (e) {
    var b = e.target.closest("[data-palpite]");
    if (b) {
      var p = PASSOS[passoChute], k = +b.getAttribute("data-palpite");
      if (!p || !(k >= 0 && k <= 3)) return;
      if (p.perfil) { perfil[p.q.id] = k; try { localStorage.setItem(CHAVE_PERFIL, JSON.stringify(perfil)); } catch (er) {} marcar(p.q.id + "_" + k, null, true); }
      else palpite[p.q.id] = k;
      passoChute++;
      if (passoChute === PASSOS.length) { try { localStorage.setItem(CHAVE_PALPITE, JSON.stringify(palpite)); } catch (er) {} marcar("chutou_tudo", null, true); chuteNaCapa(); }
      else marcar("chutou_" + passoChute, null, true);
      desenharChute(); return;
    }
    if (e.target.closest("[data-guardar]")) guardarPraDepois();
    if (e.target.closest("#chute-refazer")) { palpite = {}; perfil = {}; passoChute = 0; try { localStorage.removeItem(CHAVE_PALPITE); localStorage.removeItem(CHAVE_PERFIL); } catch (er) {} marcar("chutou_de_novo", null, true); desenharChute(); }
  });
  $("#chute-voltar").addEventListener("click", function () {
    if (passoChute > 0 && passoChute < PASSOS.length) { passoChute--; desenharChute(); } else ir("inicio");
  });
  $("#ir-chute").addEventListener("click", abrirChute);
  // "Ver a completa por dentro", no quadro de graça × completa da capa: leva pra página de venda
  var verCompleta = $("#ver-completa");
  if (verCompleta) verCompleta.addEventListener("click", function () { marcar("capa_ver_completa", null, true); });
  // o chute que veio no link guardado (outro navegador) e a entrada direta pelo chute (?e=chute)
  try {
    var qc = new URLSearchParams(location.search), pLink = (qc.get("p") || "").match(/^[0-3]{3}$/);
    if (pLink && !palpiteSalvo()) { var pl = {}; PERGUNTAS.forEach(function (q, k) { pl[q.id] = +pLink[0][k]; }); localStorage.setItem(CHAVE_PALPITE, JSON.stringify(pl)); }
    chuteNaCapa();
  } catch (e) {}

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
    if (!estado.exemplo && palpiteSalvo()) marcar("subiu_com_chute");
    ir("lendo");
    var frases = ["Senta que lá vem a fatura…", "Prometo não contar pra ninguém…", "A fatura não mente. Bora ver…", "Contando os iFoods… pode demorar.", "Juntando as provas…", "Respira. Vai dar tudo certo. Acho.", "Abrindo a caixa-preta do seu cartão…", "Achando o que você esqueceu que assinou…"];
    $("#lendo-frase").textContent = frases[Math.floor(Math.random() * frases.length)];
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

    var temConta = r.gastos.some(function (g) { return g.origem === "conta"; });
    var naoLidos = (estado.naoLidos || []).length ? '<p class="nao-lidos">⚠️ Ficou de fora: ' + estado.naoLidos.map(esc).join(" · ") + "</p>" : "";

    // primeiro: o que eu li, com o período de cada fatura e se bateu com o total do banco
    if (F.length) {
      var bateTudo = F.every(function (f) { return f.bate === true; });
      var nomeF = function (f) { return f.gastouEm ? "Gastos de " + f.gastouEm : f.mes ? "Fatura de " + f.mes : "Fatura"; };
      var maisFaturas = curto ? '<p class="inclui">Com ' + (F.length > 1 ? F.length + " faturas" : "uma fatura") + " eu te mostro esse período. Junta mais pra ver o ano e confirmar o que cobra todo mês.</p>" +
        '<button class="btn-fantasma acao" data-mais-faturas>Tem mais faturas? Junta aqui</button>' : "";
      // uma fatura só: se o total do banco não bate com a soma das compras, explica aqui (senão o slide seguinte parece conta errada)
      var textoConferi;
      if (F.length > 1) textoConferi = "Do cartão, " + periodo + "." + (bateTudo ? " ✓ Todas batem com o que o banco cobrou." : "");
      else {
        var f1 = F[0], s1 = temConta ? f1.soma : r.total;
        textoConferi = f1.total == null ? "Do cartão, com as compras " + periodo + ". Somei o que achei: " + brl0(s1) + ". Confere com o total da fatura no app do banco."
          : f1.bate ? "Do cartão, com as compras " + periodo + ": " + brl(f1.total) + ". ✓ Bate com o que o banco cobrou."
          : "O banco cobrou " + brl(f1.total) + ". As compras que eu achei somam " + brl0(s1) + ". " + (s1 > f1.total ? "Pode ser crédito, estorno ou pagamento adiantado que o banco já descontou." : "Pode ser saldo da fatura anterior, juros ou tarifa.") + " Daqui pra frente eu conto só as compras.";
      }
      S.push({ cor: "#f6f2ff", kicker: "CONFERI " + (F.length > 1 ? "SUAS FATURAS" : "SUA FATURA"),
        grande: F.length > 1 ? F.length + " faturas" : nomeF(F[0]),
        texto: textoConferi,
        extra: (F.length > 1 ? '<ol class="ranking">' + F.map(function (f) {
          return "<li><span>" + esc(nomeF(f)) + (f.de && f.ate ? " <small>(" + dm(f.de) + " a " + dm(f.ate) + ")</small>" : "") + "</span><span>" + (f.total != null ? brl0(f.total) : brl0(f.soma)) + (f.bate === true ? " ✓" : "") + "</span></li>";
        }).join("") + "</ol>" : "") + naoLidos + maisFaturas });
    }

    var kickerTotal = r.periodo.completo ? "SEU " + r.ano + " INVESTIGADO" : F.length === 1 && (F[0].gastouEm || F[0].mes) ? (F[0].gastouEm ? "SEUS GASTOS DE " + F[0].gastouEm.toUpperCase() : "SUA FATURA DE " + F[0].mes.toUpperCase())
      : meses === 1 ? "SEUS GASTOS DE " + Nucleo.MESES[r.periodo.ate.getMonth()].toUpperCase() : "SEUS ÚLTIMOS " + meses + " MESES";
    // uma fatura que bateu com o banco: mostra o mesmo número do banco, com centavos
    var totalBanco = F.length && F.every(function (f) { return f.bate && f.total != null; }) ? F.reduce(function (t, f) { return t + f.total; }, 0) : null;
    S.push({ cor: "#ffd23f", kicker: kickerTotal, grande: totalBanco !== null && F.length === 1 ? brl(totalBanco) : brl0(totalBanco !== null ? totalBanco : r.total),
      texto: (temConta ? "saíram da sua conta e do seu cartão " : "passaram no seu cartão ") + periodo + ". Dá " + brl0(r.porDia) + " por dia.",
      zoeira: r.porDia >= 100 ? "É um jantar fora por dia. Todo santo dia. 🍝" : r.porDia >= 50 ? "Um rodízio por dia, mais ou menos. 🍣" : "Até que tá tranquilo. Até.",
      extra: !F.length && naoLidos ? naoLidos : "" });

    // quem chutou antes de mandar a fatura recebe a resposta aqui, logo depois do total
    var pal = !estado.exemplo && palpiteSalvo();
    if (pal) {
      var linhasP = PERGUNTAS.map(function (q) {
        var c = r.categorias.filter(function (x) { return x.id === q.id; })[0], v = (c ? c.total : 0) / meses;
        return { q: q, v: v, certo: pal[q.id] === faixaDe(q, v), menos: pal[q.id] < faixaDe(q, v) };
      });
      var nCertos = linhasP.filter(function (l) { return l.certo; }).length;
      S.push({ cor: "#a259ff", medio: true, kicker: "SEU CHUTE × A FATURA",
        grande: nCertos === linhasP.length ? "Na mosca nas " + nCertos + " 🎯" : nCertos === 0 ? "Errou as " + linhasP.length + " 👀" : "Acertou " + nCertos + " de " + linhasP.length,
        texto: meses > 1 ? "O que você chutou por mês e a média do que passou no cartão." : "O que você chutou por mês e o que passou nessa fatura.",
        extra: '<div class="confere">' + linhasP.map(function (l) {
          return '<div class="cf' + (l.certo ? " cf-ok" : "") + '"><span class="cf-e">' + l.q.emoji + '</span><div class="cf-m"><b>' + esc(l.q.nome) + "</b><small>Você chutou " + faixa(l.q, pal[l.q.id]) + '</small></div>' +
            '<div class="cf-v"><b>' + brl0(l.v) + "</b><small>" + (l.certo ? "🎯 acertou" : l.menos ? "chutou pra menos" : "chutou pra mais") + "</small></div></div>";
        }).join("") + "</div>" });
    }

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
        var nA = r.assinaturas.ativas, quebra = c.id === "assinaturas" && !liberado() && !estado.exemplo && r.assinaturas.descoberta && nA;
        var nomes = quebra ? (nA > 1 ? "🔒 " + nA + " assinaturas · a que mais pesa eu te mostro já já" : "1 assinatura · eu te mostro já já")
          : c.id === "assinaturas" && !liberado() && !estado.exemplo ? "🔒 " + r.assinaturas.lista.length + (r.assinaturas.lista.length > 1 ? " assinaturas" : " assinatura") + " · na retrospectiva completa"
          : c.lojas.slice(0, 3).map(function (l) { return esc(l.nome); }).join(", ") + (c.nLojas > 3 ? " +" + (c.nLojas - 3) : "");
        return '<div class="rx"><span class="rx-e">' + c.emoji + '</span><div class="rx-m"><b>' + esc(c.nome) + "</b><small" + (quebra ? ' class="rx-quebra"' : "") + ">" + nomes + "</small>" +
          '<i><u style="width:' + Math.max(4, c.total / maxRx * 100) + "%;background:" + c.cor + '"></u></i></div>' +
          '<div class="rx-v"><b>' + brl0(c.total) + "</b><small>" + (c.pct < 1 ? "<1" : Math.round(c.pct)) + "%</small></div></div>";
      };
      S.push({ cor: visiveis[0].cor, medio: true, kicker: "O RAIO-X " + (F.length === 1 ? "DA SUA FATURA" : "DOS SEUS GASTOS"), grande: "Pra onde foi cada real",
        extra: aberto
          ? '<div class="raiox">' + visiveis.map(linhaRx).join("") + (naoId ? linhaRx(naoId) : "") + "</div>" +
            (menores.length ? '<p class="rx-mais">+ ' + menores.length + (menores.length > 1 ? " categorias menores" : " categoria menor") + ": " + brl0(menores.reduce(function (t, c) { return t + c.total; }, 0)) + "</p>" : "") +
            (estado.exemplo ? '<p class="rx-mais">No exemplo tá tudo aberto. Na sua fatura, as 3 maiores são grátis.</p>' : "")
          : '<div class="raiox">' + visiveis.map(linhaRx).join("") + "</div>" +
            (fechadas.length ? '<button class="rx-tranca acao" data-oferta><b>🔒 Mais ' + fechadas.length + (fechadas.length > 1 ? " categorias" : " categoria") + " · " + brl0(fechadas.reduce(function (t, c) { return t + c.total; }, 0)) + "</b><span>" +
              fechadas.slice(0, 4).map(function (c) { return esc(c.nome); }).join(", ") + (fechadas.length > 4 ? "…" : "") + ".</span><i>Ver tudo na completa · " + esc(C.PRECO || "R$ 19,90") + " →</i></button>" : "") });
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
      if (!pal) S.push({ cor: "#a259ff", medio: true, chute: true, kicker: "CHUTA", grande: "Quanto vai embora por ano em assinatura?",
        texto: "Streaming, app, academia: tudo que cobra sozinho todo mês no seu cartão.",
        extra: '<div class="chute">' + [["ate", "Até " + brl0(c1)], ["meio", "De " + brl0(c1) + " a " + brl0(c2)], ["mais", "Mais de " + brl0(c2)]].map(function (o) {
          return '<button class="acao" data-chute="' + o[0] + '" data-certa="' + (o[0] === certa ? 1 : 0) + '">' + esc(o[1]) + "</button>"; }).join("") + "</div>" });
      // "todo mês" só com 3 faturas ou mais (a mesma promessa da tela do arquivo); cobrança que veio uma vez só não "se repete"
      var nAt = r.assinaturas.ativas, nFixas = r.assinaturas.lista.filter(function (a) { return a.ativa && !a.avulsa; }).length, nUma = nAt - nFixas;
      S.push({ cor: "#a259ff", escuro: true, kicker: d.avulsa ? "ACHEI ISSO NO CARTÃO" : curto ? "ACHEI ISSO PINGANDO NO CARTÃO" : "ACHEI ISSO PINGANDO TODO MÊS", grande: brl0(r.assinaturas.anual) + (d.avulsa ? "" : "/ano"),
        texto: d.avulsa
          ? (nAt > 1 ? "Achei " + nAt + " cobranças de assinatura, e cada uma veio uma vez só. A que mais pesa:" : "Achei 1 cobrança de assinatura. Essa veio uma vez só:")
          : curto
          ? nAt + (nAt > 1 ? " assinaturas" : " assinatura") + " no seu cartão. Se cobram todo mês, dão isso no ano. A que mais pesa:"
          : nFixas + (nFixas > 1 ? " cobranças se repetem" : " cobrança se repete") + " todo mês no seu cartão" + (nUma ? (nUma > 1 ? " e " + nUma + " vieram" : " e 1 veio") + " uma vez só" : "") + ". A que mais pesa:",
        zoeira: "Isso dá " + Math.max(1, Math.round(r.assinaturas.anual / 60)) + (d.avulsa ? " pizzas. 🍕" : " pizzas por ano. 🍕"),
        extra: '<div class="descoberta"><b>' + esc(d.nome) + "</b><span>" + (d.avulsa ? "Cobrou <strong>" + brl(d.total) + "</strong> uma vez só: pode ser plano anual ou compra avulsa"
            : brl(d.mensal) + " por mês = <strong>" + brl0(d.anual) + " por ano</strong>") + "</span>" +
          (r.periodo.meses < 2 && /apple|playstation|xbox|microsoft|kindle/i.test(d.nome) ? '<span class="nota-avulsa">Se foi compra avulsa (app, jogo, livro), não repete.</span>' : "") +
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
    // dois cartões do mesmo mês não viram "mês mais caro": precisa de pelo menos 2 meses diferentes
    var mesesF = {}; F.forEach(function (f) { var k = f.gastouEm || f.mes; if (k) mesesF[k] = 1; });
    if (F.length >= 2) {
      var fm = Object.keys(mesesF).length >= 2 && F.filter(function (f) { return f.mes; }).sort(function (a, b) { return b.gastos - a.gastos; })[0];
      if (fm) S.push({ cor: "#ff4fa3", kicker: "O MÊS MAIS CARO", grande: fm.gastouEm || fm.mes, texto: brl0(fm.gastos) + " só nela.", zoeira: zoeiraMes(fm.mes) });
    } else if (!F.length && meses >= 2) S.push({ cor: "#ff4fa3", kicker: "O MÊS MAIS CARO", grande: r.mesMaisCaro.mes, texto: brl0(r.mesMaisCaro.total) + " só nele" + (r.mesMaisCaro.ano && r.mesMaisCaro.ano !== r.ano ? " (" + r.mesMaisCaro.mes + " de " + r.mesMaisCaro.ano + ")." : "."), zoeira: zoeiraMes(r.mesMaisCaro.mes),
      extra: '<div class="meses">' + r.porMes.map(function (m) { return '<div class="' + (m.mes === r.mesMaisCaro.mes ? "top" : "") + '" style="height:' + Math.max(3, m.total / max * 100) + '%"><i>' + m.mes[0].toUpperCase() + "</i></div>"; }).join("") + "</div>" });

    // quantos dias o cartão descansou, e o dia em que ele mais apanhou (parcela não conta: não foi compra daquele dia)
    var porData = {};
    compras.forEach(function (g) { var k = g.data.toDateString(), d = porData[k] = porData[k] || { data: g.data, total: 0, n: 0 }; d.total += g.valor; d.n++; });
    var datas = Object.keys(porData).map(function (k) { return porData[k]; });
    var folga = r.periodo.dias - datas.length;
    S.push({ cor: "#00b8d9", kicker: "SEU DIA DE GASTAR", grande: r.diaFavorito,
      texto: "É " + PLURAL[r.diaFavorito] + " que o cartão mais trabalha." + (F.length && r.periodo.dias <= 62 && folga >= 0 ? " Em " + r.periodo.dias + " dias, ele trabalhou em " + datas.length + "." + (datas.length > r.periodo.dias / 2 ? " Folga quase nenhuma." : " Descansou " + folga + ".") : ""), zoeira: zoeiraDia(r.diaFavorito) });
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
        ? '<p class="inclui">Gostou? Esse era um ano inventado, com tudo aberto. Na sua fatura, as 3 maiores categorias, quanto pinga por ano e a assinatura que mais pesa são grátis. O resto abre na retrospectiva completa: ' + esc(C.PRECO || "R$ 19,90") + ', uma vez só.</p><button class="btn btn-grande acao" data-ir="arquivo">Fazer a minha, grátis</button><button class="btn-fantasma acao" id="ver-painel">Ver compra por compra do exemplo</button>'
        : '<button class="btn btn-grande acao" id="ver-card">Ver a minha capa</button><button class="btn-fantasma acao" id="ver-painel">' + (liberado() ? "Abrir minha retrospectiva completa" : aberto ? "Ver compra por compra" : "Ver meus gastos") + "</button>" });

    if (r.semCartao) S.splice(1, 0, { cor: "#f6f2ff", kicker: "UM AVISO", grande: "Falta a fatura",
      texto: "Você mandou só o extrato da conta. O que foi no cartão aparece como \"pagamento de fatura\", sem detalhe. Manda também os PDFs das faturas do cartão que aí eu vejo tudo." });

    // o exemplo é a amostra: curto, pra chegar logo no "agora faz o seu"
    if (estado.exemplo) {
      var manter = /INVESTIGADO|RAIO-X|CHUTA|PINGANDO|DELIVERY/;
      S = S.filter(function (x, j) { return j === S.length - 1 || x.oferta || manter.test(x.kicker || ""); });
    }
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
      return '<div><i style="width:' + (46 + (a.nome.length * 7 + i * 13) % 70) + '%"></i><span>' + (a.avulsa ? brl(a.total) + " · 1 vez" : brl(a.mensal) + "/mês") + "</span></div>";
    }).join("") + (lista.length > max ? '<p class="mais">e mais ' + (lista.length - max) + "…</p>" : "") + "</div>";
  }

  var COMO_COMPRA = '<details class="como-compra"><summary>🔒 É seguro? Como funciona a compra</summary><ul><li><b>Quem cobra é a Hotmart</b>, com Pix ou cartão. Ela pede nome, e-mail e CPF (é exigência da nota fiscal). A sua fatura ela nunca vê.</li><li><b>Vale pras próximas faturas</b>: neste aparelho fica salvo; em outro, é só entrar com o código do guia.</li><li><b>Depois de pagar</b>, a retrospectiva completa abre sozinha aqui. A Hotmart também te manda um e-mail com o acesso à área de membros: lá tem um guia curto em PDF com o seu código, pra abrir em outro celular ou no computador. O produto é o site, não o PDF.</li><li><b>Não curtiu?</b> São 7 dias pra pedir o dinheiro de volta pela própria Hotmart.</li><li><b>Ficou com dúvida?</b> Chama no direct do <a data-ig href="https://instagram.com/' + IG.slice(1) + '" target="_blank" rel="noopener">' + IG + '</a><span data-contato-email>' + CONTATO + '</span>.</li></ul><a href="privacidade.html">Privacidade, contato e reembolso →</a></details>';
  // lugar = de qual botão saiu a compra (slide, capa, completa); vai junto com a origem pro relatório de vendas da Hotmart
  function botaoOferta(lugar) {
    if (estado.exemplo) return '<button class="btn btn-grande acao" data-abrir-completo>Ver a retrospectiva completa do exemplo</button>';
    if (liberado()) return '<button class="btn btn-grande acao" data-abrir-completo>Abrir minha retrospectiva completa</button>';
    if (!C.CHECKOUT_URL) return '<span class="btn btn-grande desligado">Em breve</span>';
    var href = C.CHECKOUT_URL + (C.CHECKOUT_URL.indexOf("?") > -1 ? "&" : "?") + "src=" + encodeURIComponent(ORIGEM) + "&sck=" + encodeURIComponent(lugar) + (CLIQUE ? "&fbclid=" + CLIQUE : "");
    return '<a class="btn btn-grande btn-oferta acao" data-comprar data-lugar="' + esc(lugar) + '" href="' + esc(href) + '" target="_blank" rel="noopener"><b>Ver a retrospectiva completa</b><small>' + (PRAZO_CURTO ? esc(PRAZO_CURTO) : esc(C.PRECO || "R$ 19,90").replace(" ", "\u00a0") + " · uma vez só") + "</small></a>";
  }

  // o brilho das páginas pretas fica na paleta do CADÊ?: vermelho pro que é alerta, amarelo pro resto
  function corDaMarca(c) { return /^#(d7263d|ef476f|e2231a|ff5a5f|d6336c)$/i.test(c || "") ? "#e2231a" : "#ffd23f"; }

  function slideOferta(r) {
    var outras = outrasCobrancas(r), eco = r.orcamento.economiaAno, pc = r.parcelado || {};
    var nCats = r.categorias.filter(function (c) { return c.id !== "fatura"; }).length;
    var grande, texto;
    if (outras.length) {
      var achei = r.assinaturas.ativas, mostrei = Math.max(0, achei - outras.length);
      grande = brl0(soma(outras)) + "/ano";
      // menos de 3 faturas não prova que repete: fala "se cobrar todo mês". E cobrança que veio uma vez só não "se repete"
      var umaVez = outras.some(function (a) { return a.avulsa; });
      texto = umaVez || r.periodo.meses < 3
        ? (umaVez ? (outras.length > 1 ? "é o que as outras " + outras.length + " cobranças somam no ano." : "é o que a outra cobrança soma.")
            : outras.length > 1 ? "é o que as outras " + outras.length + " assinaturas levam no ano, se cobrarem todo mês." : "é o que a outra assinatura leva no ano, se cobrar todo mês.") +
          " Achei " + achei + " no seu cartão; te mostrei " + mostrei + "."
        : (outras.length > 1 ? "é o que as outras " + outras.length + " cobranças levam" : "é o que a outra cobrança leva") +
          ". Das " + achei + " que se repetem no seu cartão (" + brl0(r.assinaturas.anual) + "/ano no total), " +
          (mostrei ? "só te mostrei " + mostrei + "." : "ainda não te mostrei nenhuma.");
    } else if (pc.futuro > 0) {
      grande = brl0(pc.futuro);
      texto = "ainda vêm em parcelas nas próximas faturas. Na retrospectiva completa: quais são e até quando cada uma vai.";
    } else if (eco >= 100) {
      grande = brl0(eco);
      texto = "é o que dá pra sobrar em 2027, com uma meta feita do seu ano de verdade.";
    } else {
      // o mesmo critério do raio-x: o que ficou trancado depois das 3 maiores
      var linhasRx = r.categorias.filter(function (c) { return c.id !== "outros" && c.id !== "fatura"; });
      var temOutros = r.categorias.some(function (c) { return c.id === "outros"; });
      var fechadasN = Math.max(0, linhasRx.length - 3) + (temOutros ? 1 : 0);
      if (!fechadasN) return { cor: "#e2231a", escuro: true, kicker: "POUCA PROVA", grande: "As categorias já tão todas aí",
        texto: "Nessa fatura, as categorias já apareceram todas. Com mais faturas aparece o que se repete todo mês e qual mês pesou mais.",
        extra: '<button class="btn-fantasma acao" data-mais-faturas>Tem mais faturas? Junta aqui</button>' };
      grande = r.n + (r.n === 1 ? " compra" : " compras");
      texto = (r.n === 1 ? "aberta" : "abertas uma por uma") + " na retrospectiva completa, em " + nCats + (nCats === 1 ? " categoria." : " categorias.");
    }
    return { cor: "#e2231a", escuro: true, oferta: true, kicker: "A RETROSPECTIVA COMPLETA", grande: grande, texto: texto,
      extra: (outras.length ? linhasBorradas(outras, 3) : "") +
        // o que abre ao pagar, em lista de bater o olho (antes era um parágrafo corrido)
        '<ul class="inclui abre-lista"><li class="abre-t">Abre na hora, aqui no site:</li>' +
        (outras.length ? "<li>" + (outras.length > 1 ? "O nome dessas " + outras.length : "O nome dessa") + " e o caminho pra cancelar</li>" : "") +
        "<li>" + (nCats === 1 ? "A categoria" : "As " + nCats + " categorias") + ", compra por compra</li>" +
        (pc.futuro > 0 ? "<li>As parcelas que ainda vêm, uma por uma</li>" : "") +
        "<li>A meta de 2027 e a planilha pronta</li></ul>" + botaoOferta("slide") +
        COMO_COMPRA.replace("🔒 É seguro? Como funciona a compra", "🔒 Sem mensalidade · Pix ou cartão · 7 dias de garantia") };
  }

  // a oferta da tela do card: tudo que o plano tem, com os números da pessoa
  function ofertaCompleta(r) {
    var outras = outrasCobrancas(r), itens = [], pc = r.parcelado || {}, n = 0;
    var nCats = r.categorias.filter(function (c) { return c.id !== "fatura"; }).length;
    // mesma ordem e mesmos nomes dos passos do completo (completo.js)
    if (r.assinaturas.ativas) itens.push(["🔁", ++n + " · Decide suas assinaturas",
      outras.length ? (outras.length > 1 ? "as outras " + outras.length : "a outra") + (r.periodo.meses < 3 || outras.some(function (a) { return a.avulsa; }) ? " que achei" : outras.length > 1 ? " que se repetem" : " que se repete") + ": nome, quanto custa e o caminho pra cancelar" : "a que eu te mostrei, com o caminho pra cancelar",
      brl0(outras.length ? soma(outras) : r.assinaturas.anual) + "/ano", outras.length ? linhasBorradas(outras, 4) : ""]);
    if (pc.lista && pc.lista.length) itens.push(["🧾", ++n + " · Vê as parcelas que ainda vêm", "quais são e até quando cada uma vai", brl0(pc.futuro)]);
    // valor curto na direita (o "sobra" vai no texto) pra não espremer o nome do passo no celular
    var sobra = r.orcamento.economiaAno >= 1;
    itens.push(["🎯", ++n + " · Pega sua meta de 2027", (sobra ? "quanto dá pra sobrar, com " : "") + "meta por categoria, feita do seu ano", sobra ? "até " + brl0(r.orcamento.economiaAno) + "/ano" : ""]);
    if (r.tarifas.total >= 30) itens.push(["🏦", "Juros, IOF e tarifas", "e como parar de pagar", brl0(r.tarifas.total) + "/ano"]);
    if (r.delivery.n >= 12) itens.push(["🛵", "Delivery", "um pedido a menos por semana", brl0(r.delivery.ticket * 52) + "/ano"]);
    if (r.transporte.n >= 12) itens.push(["🚗", "Corridas de app", "uma em cada 4 a menos", brl0(r.transporte.total / 4) + "/ano"]);
    itens.push(["🔎", ++n + " · Vê compra por compra", (nCats === 1 ? "a categoria aberta" : "as " + nCats + " categorias abertas") + ", e você corrige o que cair errado", r.n === 1 ? "1 compra" : r.n + " compras"]);
    itens.push(["📊", "+ A planilha", r.n + " gastos separados por categoria · abre no Excel e no Google Planilhas", "Planilha"]);
    var maior = outras.length ? outras[0] : r.assinaturas.descoberta;
    var argumento = maior && maior.anual > 25 ? "Cancelando uma cobrança só, ela já se paga." : "Custa menos que um delivery.";
    return { titulo: outras.length ? (outras.length > 1 ? outras.length + " cobranças" : "1 cobrança") + " que você ainda não viu" : "Sua retrospectiva completa tá pronta",
      corpo: '<ul class="itens-oferta">' + itens.map(function (it) {
        return "<li><span class=\"ico\">" + it[0] + "</span><div><b>" + esc(it[1]) + "</b><small>" + esc(it[2]) + "</small></div><strong>" + esc(it[3]) + "</strong>" + (it[4] ? '<div class="largura">' + it[4] + "</div>" : "") + "</li>";
      }).join("") + "</ul>", argumento: argumento };
  }

  function ligarBotaoOferta(el) {
    el.querySelectorAll("[data-comprar]").forEach(function (b) {
      b.addEventListener("click", function (e) { e.stopPropagation(); guardarParaDepois(); marcar("clicou_comprar", { lugar: b.getAttribute("data-lugar"), origem: ORIGEM }); });
    });
    el.querySelectorAll("[data-abrir-completo]").forEach(function (b) {
      b.addEventListener("click", function (e) { e.stopPropagation(); e.preventDefault(); marcar("viu_completo"); abrirCompleto(); });
    });
  }

  // antes de ir pro pagamento: a análise fica guardada só neste aparelho, pra abrir sozinha quando voltar
  function guardarParaDepois() {
    if (estado.exemplo || !estado.lidos) return;
    // onde a pessoa tava (tela e slide), pra voltar de onde parou
    try { localStorage.setItem(CHAVE_DADOS, JSON.stringify({ lidos: estado.lidos, marcas: estado.marcas, vistos: estado.vistos, tela: telaAtual, aba: abaAtual, i: estado.i })); } catch (e) {}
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
  // quem sai no meio pra ler a privacidade ou ir no Instagram volta pra própria investigação (ainda trancada)
  document.addEventListener("click", function (e) {
    var a = e.target.closest('a[href^="privacidade.html"], a[data-ig]');
    if (a && estado.r && !estado.exemplo && !estado.naoGuardar) guardarParaDepois();
  }, true);

  var ICONES = [[/CONFERI/, "✅"], [/PARCELAS/, "🧾"], [/DELIVERY/, "🛵"], [/UBER/, "🚗"], [/LUGARES/, "📍"], [/MAIS CAR/, "📈"], [/DIA DE GASTAR/, "📅"], [/FORMIG/, "🐜"], [/SEU CHUTE/, "🎯"], [/CHUTA/, "🤔"], [/NESSE RITMO/, "🔮"],
    [/BANCO/, "🏦"], [/APOSTAS/, "🎰"], [/PINGANDO/, "💧"], [/COMPLETA/, "🔓"], [/PERFIL/, "🏆"], [/AVISO/, "⚠️"], [/FATURA DE|GASTOS DE|INVESTIGADO|ÚLTIMOS/, "💳"]];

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
    el.style.setProperty("--c", s.oferta ? "#ffd23f" : corDaMarca(s.cor));
    el.scrollTop = 0; // o slide da oferta rola com a explicação aberta: o próximo começa do topo
    var icone = ""; ICONES.some(function (ic) { if (ic[0].test(s.kicker)) { icone = ic[1]; return true; } });
    el.innerHTML = '<p class="topo-slide"><b>?</b>CADÊ?' + (estado.exemplo ? '<span class="tag-exemplo">EXEMPLO</span>' : "") + "</p>" + '<button class="fechar-hist" id="fechar-hist" aria-label="Fechar">✕</button>' + (estado.exemplo ? '<button class="fazer-meu" id="fazer-meu">Fazer o meu →</button>' : "") + (partilhavel(s) ? '<button class="partilhar" id="partilhar-slide">Postar ↗</button>' : "") + (icone ? '<span class="emoji-fundo" aria-hidden="true">' + icone + "</span>" : "") + '<p class="kicker">' + esc(s.kicker) + '</p><h2 class="grande">' + esc(s.grande) + "</h2>" +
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
    $("#fechar-hist").addEventListener("click", function (e) { e.stopPropagation(); fecharHistoria(); });
    var fm = $("#fazer-meu");
    if (fm) fm.addEventListener("click", function (e) { e.stopPropagation(); marcar("fazer_o_meu"); ir("arquivo"); });
    if (!s.oferta) estado.voltarPara = null;
    var ultimo = estado.i === S.length - 1;
    $("#hist-conta").textContent = (estado.i + 1) + " de " + S.length;
    $("#hist-voltar").style.visibility = estado.i ? "visible" : "hidden";
    $("#hist-ir").hidden = ultimo;
    $("#hist-ir").textContent = estado.voltarPara != null ? "Continuar a história →" : estado.i === 0 ? "Começar →" : s.chute ? "Não sei, me mostra →" : "Continuar →";
    // na oferta, o único botão amarelo é o de comprar: o de baixo vira fantasma
    if (s.oferta) $("#hist-ir").textContent = estado.voltarPara != null ? "Continuar a história →" : "Agora não →";
    $("#hist-ir").classList.toggle("fantasma", !!s.oferta);
    document.querySelectorAll("#barras span").forEach(function (b, k) { b.className = k <= estado.i ? "feita" : ""; });
    var verCard = $("#ver-card");
    if (verCard) verCard.addEventListener("click", function () { abrirCard(); });
    var verPainel = $("#ver-painel");
    if (verPainel) verPainel.addEventListener("click", function () { if (liberado() && !estado.exemplo) abrirCompleto(); else abrirPainel(); });
    var post = $("#partilhar-slide");
    if (post) post.addEventListener("click", function (e) {
      e.stopPropagation(); marcar("compartilhou_slide");
      (s.perfil ? desenharCard() : desenharSlide(s, icone)).toBlob(function (b) { compartilharImagem(b, "cade-revelado.png", frasePost(s) + " " + convite("slide")); }, "image/png");
    });
    if (s.descoberta) ligarDescoberta(el);
    if (s.oferta) { ligarBotaoOferta(el); marcar("viu_oferta_historia"); }
    var cc = el.querySelector(".como-compra");
    if (cc) cc.addEventListener("toggle", function () { if (!cc.open) el.scrollTop = 0; });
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
  // ✕ do topo: o exemplo volta pra capa; a fatura de verdade vai pros gastos (nada se perde)
  function fecharHistoria() {
    if (estado.exemplo) { marcar("fechou_exemplo"); ir("inicio"); scrollTo(0, 0); return; }
    marcar("fechou_historia"); abrirPainel();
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
        if (outras > 0) resp.innerHTML += liberado() || estado.exemplo ? " Tem mais " + outras + " pra conferir na retrospectiva completa."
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
  // as imagens de compartilhar são capas de revista: papel creme, o CADÊ? no alto e o link no pé
  var PAPEL = "#f3ecdd", TINTA = "#16130f", VERMELHO = "#e2231a", AMARELO = "#ffd23f";
  function espacar(ctx, px) { if ("letterSpacing" in ctx) ctx.letterSpacing = px + "px"; }
  function carimbo(ctx, texto, x, y, ang) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.font = "900 44px " + FONTE; espacar(ctx, 6);
    var w = ctx.measureText(texto).width + 56;
    ctx.globalAlpha = 0.9; ctx.strokeStyle = VERMELHO; ctx.lineWidth = 7; ctx.strokeRect(-w / 2, -44, w, 88);
    ctx.lineWidth = 2; ctx.strokeRect(-w / 2 + 9, -35, w - 18, 70);
    ctx.fillStyle = VERMELHO; ctx.textAlign = "center"; ctx.fillText(texto, 0, 16); ctx.restore();
  }
  function telaDeImagem() {
    var W = 1080, H = 1920, M = 90;
    var cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    var ctx = cv.getContext("2d");
    ctx.fillStyle = PAPEL; ctx.fillRect(0, 0, W, H);
    // textura de papel impresso
    for (var k = 0; k < 9000; k++) { ctx.fillStyle = "rgba(60,40,20," + (Math.random() * 0.06).toFixed(3) + ")"; ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
    // o topo (~270px) e o pé (~250px) do story ficam embaixo da interface do Instagram: nada importante ali
    ctx.fillStyle = VERMELHO; ctx.fillRect(0, 282, W, 58);
    ctx.fillStyle = "#fff"; ctx.font = "800 26px " + FONTE; espacar(ctx, 5);
    ctx.fillText("A RETROSPECTIVA DO SEU CARTÃO", M, 321); espacar(ctx, 0);
    ctx.fillStyle = TINTA; ctx.font = "900 210px " + FONTE; espacar(ctx, -8);
    ctx.fillText("CADÊ", M - 8, 548);
    var wc = ctx.measureText("CADÊ").width; espacar(ctx, 0);
    ctx.fillStyle = AMARELO; caixa(ctx, M + wc + 4, 378, 160, 186, 18); ctx.fill();
    ctx.strokeStyle = TINTA; ctx.lineWidth = 6; ctx.stroke();
    ctx.fillStyle = TINTA; ctx.textAlign = "center"; ctx.fillText("?", M + wc + 84, 540); ctx.textAlign = "left";
    ctx.fillRect(M, 598, W - 2 * M, 8); ctx.fillRect(M, 616, W - 2 * M, 2);
    // o pé
    ctx.fillRect(M, H - 420, W - 2 * M, 3);
    ctx.fillStyle = "rgba(22,19,15,0.7)"; ctx.font = "600 34px " + FONTE; ctx.fillText("Investiga a sua, grátis:", M, H - 360);
    ctx.font = "900 58px " + FONTE; var ws = ctx.measureText(SITE).width;
    ctx.fillStyle = AMARELO; ctx.fillRect(M - 10, H - 344, ws + 20, 66);
    ctx.fillStyle = TINTA; ctx.fillText(SITE, M, H - 292);
    ctx.fillStyle = "rgba(22,19,15,0.6)"; ctx.font = "600 28px " + FONTE;
    ctx.fillText(IG + " · a fatura não sai do seu celular", M, H - 236);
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
  function etiqueta(ctx, texto, x, y) {
    ctx.font = "800 30px " + FONTE; espacar(ctx, 4);
    var w = ctx.measureText(texto).width;
    ctx.fillStyle = VERMELHO; ctx.fillRect(x, y, w + 44, 60);
    ctx.fillStyle = "#fff"; ctx.fillText(texto, x + 22, y + 41); espacar(ctx, 0);
  }
  function desenharSlide(s, icone) {
    var t = telaDeImagem(), ctx = t.ctx, W = t.W, H = t.H, M = t.M, y = 700;
    etiqueta(ctx, s.kicker, M, y);
    if (icone) { ctx.font = '120px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'; ctx.fillText(icone, W - M - 130, y + 100); }
    y += 120;
    var tam = 200; ctx.font = "900 " + tam + "px " + FONTE;
    var linhas = quebrar(ctx, s.grande, W - 2 * M);
    while ((linhas.length > 2 || ctx.measureText(linhas[0]).width > W - 2 * M) && tam > 90) { tam -= 10; ctx.font = "900 " + tam + "px " + FONTE; linhas = quebrar(ctx, s.grande, W - 2 * M); }
    ctx.fillStyle = TINTA; espacar(ctx, -4);
    linhas.forEach(function (l) { y += tam * 0.96; ctx.fillText(l, M, y); }); espacar(ctx, 0);
    if (s.zoeira) {
      y += 80; ctx.font = "700 46px " + FONTE;
      var lz = quebrar(ctx, s.zoeira, W - 2 * M - 80), hz = lz.length * 62 + 64;
      ctx.fillStyle = AMARELO; ctx.fillRect(M, y, W - 2 * M, hz);
      ctx.strokeStyle = TINTA; ctx.lineWidth = 4; ctx.strokeRect(M, y, W - 2 * M, hz);
      ctx.fillStyle = TINTA; lz.forEach(function (l, i) { ctx.fillText(l, M + 40, y + 78 + i * 62); });
      y += hz;
    }
    carimbo(ctx, "REVELADO", W - M - 210, Math.min(Math.max(y + 140, 1250), H - 520), -0.14);
    return t.cv;
  }

  // a capa não leva valor em reais nem nome de loja: só porcentagem, contagem e perfil
  function desenharCard() {
    var r = estado.r, t = telaDeImagem(), ctx = t.ctx, W = t.W, H = t.H, M = t.M, y = 660;
    etiqueta(ctx, r.periodo.completo ? "MEU " + r.ano + " INVESTIGADO" : "MINHA FATURA INVESTIGADA", M, y);
    carimbo(ctx, "REVELADO", W - M - 170, y + 130, 0.12);
    y += 130;
    ctx.fillStyle = "rgba(22,19,15,0.7)"; ctx.font = "700 40px " + FONTE; ctx.fillText("O suspeito é:", M, y);
    y += 30;
    var titulo = r.perfil.titulo.toUpperCase(), tam = 112;
    ctx.font = "900 " + tam + "px " + FONTE; espacar(ctx, -4);
    var linhas = quebrar(ctx, titulo, W - 2 * M);
    while ((linhas.length > 3 || linhas.some(function (l) { return ctx.measureText(l).width > W - 2 * M; })) && tam > 70) { tam -= 8; ctx.font = "900 " + tam + "px " + FONTE; linhas = quebrar(ctx, titulo, W - 2 * M); }
    ctx.fillStyle = TINTA; linhas.forEach(function (l) { y += tam * 0.98; ctx.fillText(l, M, y); }); espacar(ctx, 0);
    y += 40;
    ctx.fillStyle = "rgba(22,19,15,0.78)"; ctx.font = "600 42px " + FONTE;
    quebrar(ctx, r.perfil.frase, W - 2 * M).forEach(function (l) { y += 56; ctx.fillText(l, M, y); });

    // as manchetes: números sem reais
    var fatos = [];
    var top = r.categorias.filter(function (c) { return c.id !== "pix" && c.id !== "fatura" && c.id !== "outros"; })[0];
    // o nome da categoria de corrida leva marca ("Uber, 99 e transporte"): na capa vai sem
    if (top) fatos.push([Math.round(top.pct) + "%", "foi pra " + (top.id === "transporte" ? "corrida e transporte" : top.nome.toLowerCase())]);
    if (r.delivery.n >= 12) fatos.push([String(r.delivery.n), "pedidos de delivery"]);
    else if (r.transporte.n >= 12) fatos.push([String(r.transporte.n), "corridas de app"]);
    if (r.assinaturas.ativas) fatos.push([String(r.assinaturas.ativas), r.assinaturas.ativas > 1 ? "cobranças pingando todo mês" : "cobrança pingando todo mês"]);
    if (r.periodo.meses >= 2) fatos.push([r.mesMaisCaro.mes, "foi o mês mais caro"]);
    else fatos.push([r.diaFavorito, "é o meu dia de gastar"]);
    fatos = fatos.slice(0, 4);
    var by = y + 46, bh = 96;
    while (fatos.length > 1 && by + fatos.length * bh > H - 450) fatos.pop();
    fatos.forEach(function (f, i) {
      var yy = by + i * bh;
      ctx.fillStyle = TINTA; ctx.fillRect(M, yy, W - 2 * M, 3);
      ctx.fillStyle = VERMELHO; ctx.font = "900 60px " + FONTE; ctx.fillText(f[0], M, yy + 74);
      var w = ctx.measureText(f[0]).width;
      ctx.fillStyle = TINTA; ctx.font = "700 34px " + FONTE; ctx.fillText(f[1], M + w + 24, yy + 68);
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
    $("#oferta-botao").innerHTML = botaoOferta(aba === "plano" ? "completa" : "capa");
    ligarBotaoOferta($("#oferta-botao"));
    var ex = estado.exemplo, pago = liberado() && !ex;
    // na aba Completa (antes de pagar) a tela abre direto no que você leva, sem a capa em cima
    $("#card").classList.toggle("so-oferta", aba === "plano" && !pago && !ex);
    var pcO = estado.r.parcelado || {}, nPassos = 2 + (estado.r.assinaturas.ativas ? 1 : 0) + (pcO.lista && pcO.lista.length ? 1 : 0);
    $("#oferta-nota").textContent = "Já tá calculado com a sua fatura. Abre na hora, aqui no site: " + nPassos + " passos + a planilha (abre no Excel e no Google Planilhas):";
    $("#card-exemplo").hidden = !ex;
    $("#compartilhar").hidden = ex; $("#baixar").hidden = ex; $("#dica-link").hidden = ex;
    $("#oferta").hidden = pago;
    ir("card", aba);
    if (!pago) marcar("viu_oferta_card");
  }

  $("#compartilhar").addEventListener("click", function () {
    marcar("compartilhou");
    if (!cardBlob) return;
    compartilharImagem(cardBlob, "minha-capa-cade.png", "Olha o que o CADÊ? descobriu sobre mim: " + estado.r.perfil.titulo + " 👀 E você? " + convite("card"));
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
    // a aba Completa abre pelo topo: título, preço e o que você leva, nessa ordem
    window.scrollTo(0, 0);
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
    if (confirmado) $("#completo").insertAdjacentHTML("afterbegin", '<p class="confirmado">✓ Pagamento confirmado. Sua retrospectiva completa tá liberada e fica salva neste navegador.</p>');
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
      // código colado do PDF às vezes vem com espaço ou com outro tipo de traço
      var cod = f.querySelector("input").value.toUpperCase().replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\s+/g, ""), aviso = f.parentNode.querySelector(".erro");
      if (!cod) return;
      var tentativas = [sha256(cod)];
      if (!/^ANO26-/.test(cod)) tentativas.push(sha256("ANO26-" + cod.replace(/^ANO26/, "")));
      Promise.all(tentativas).then(function (hs) {
        if (hs.some(function (h) { return (C.CODIGOS || []).indexOf(h) > -1; })) {
          aviso.hidden = true;
          if (estado.exemplo) { try { localStorage.setItem(CHAVE_LIBERADO, "1"); } catch (x) {} marcar("liberou_completo"); aviso.textContent = "Código certo! Agora solta a sua fatura pra ver a sua retrospectiva completa."; aviso.hidden = false; }
          else liberar(false);
        } else { aviso.textContent = "Esse código não bateu. Confere no guia da área de membros da Hotmart (o acesso tá no e-mail da compra). Travou? Chama no direct do " + IG + "."; aviso.hidden = false; }
      });
    });
  });

  $("#ja-topo").addEventListener("click", function () {
    var d = $("#ja-capa"); d.hidden = false; d.open = true;
    d.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(function () { d.querySelector("input").focus({ preventScroll: true }); }, 400);
  });
  // quem volta: a capa mostra o caminho de volta pra investigação (quem pagou abre o completo; quem não pagou volta de onde parou)
  function boasVindas() {
    if (/liberar=/.test(location.search + location.hash)) return;
    var caixa = $("#volta");
    if (!liberado()) {
      var g0 = recuperarGuardado();
      if (!g0) return;
      caixa.innerHTML = '<b>Sua retrospectiva continua aqui</b><span>A fatura que você soltou ficou guardada só neste aparelho.</span>' +
        '<button class="btn btn-grande" id="continuar">Voltar pra minha retrospectiva →</button><button class="btn-link" id="esquecer">Apagar e começar do zero</button>';
      caixa.hidden = false;
      // não usa o abrirGuardado: ele abre o completo pago. Aqui o cadeado continua fechado
      $("#continuar").addEventListener("click", function () {
        var g = recuperarGuardado();
        if (!g) { caixa.hidden = true; return; }
        try {
          estado.exemplo = false; estado.naoGuardar = false; estado.naoLidos = [];
          estado.lidos = g.lidos; estado.marcas = g.marcas || {}; estado.vistos = g.vistos || {};
          estado.i = 0; estado.voltarPara = null; estado.vistosSlides = {};
          estado.r = analisar(g.lidos);
          montarHistoria();
          // volta de onde parou: o mesmo slide da história, o painel ou a capa; quem saiu pra comprar volta pra oferta
          if (g.tela === "historia" && typeof g.i === "number") { ir("historia"); mostrar(Math.min(g.i, estado.slides.length - 1)); marcar("voltou_pra_historia"); }
          else if (g.tela === "painel") { abrirPainel(); marcar("voltou_pro_painel"); }
          else if (g.tela === "card" && g.aba === "card") { abrirCard("card"); marcar("voltou_pra_capa"); }
          else { irProPlano(); marcar("voltou_pra_oferta"); }
        } catch (e) { caixa.hidden = true; }
      });
      $("#esquecer").addEventListener("click", function () { apagarGuardado(); caixa.hidden = true; });
      return;
    }
    var g = recuperarGuardado();
    $("#ja-capa").hidden = true; $("#ja-topo").hidden = true;
    caixa.innerHTML = g
      ? '<b>✓ Sua retrospectiva completa tá salva neste navegador</b><button class="btn btn-grande" id="abrir-salvo">Abrir minha retrospectiva completa →</button>'
      : "<b>✓ Seu acesso tá liberado neste navegador</b><span>Solta a fatura e a sua retrospectiva completa abre.</span>";
    caixa.hidden = false;
    if (g) $("#abrir-salvo").addEventListener("click", function () {
      var atual = recuperarGuardado();
      if (!atual) { caixa.hidden = true; return; }
      try { abrirGuardado(atual); marcar("voltou_pro_plano"); } catch (e) { caixa.hidden = true; }
    });
  }
  boasVindas();

  // quem vem de anúncio começa pela primeira pergunta do chute, não pela capa: na capa, 9 em cada 10 saíam sem tocar em nada.
  // ?e=capa força a capa; ?e=chute força o chute.
  (function entradaPeloChute() {
    try {
      var q = new URLSearchParams(location.search), e = q.get("e");
      if (/liberar=/.test(location.search + location.hash) || e === "capa" || telaAtual !== "inicio") return;
      if (e === "arquivo") { marcar("abriu_arquivo_direto", null, true); ir("arquivo"); return; }
      var deAnuncio = q.get("utm_medium") === "paid" || !!q.get("utm_campaign");
      if (e !== "chute" && (!deAnuncio || liberado() || !$("#volta").hidden)) return;
      abrirChute(true);
    } catch (er) {}
  })();
  // se o site decidiu ficar na capa (quem já passou por aqui), a tela pintada antes da hora (js/pre.js) sai
  document.documentElement.removeAttribute("data-entrada");

  (function voltaDoPagamento() {
    var m = (location.search + location.hash).match(/liberar=([A-Za-z0-9-]+)/);
    if (!m) return;
    try { history.replaceState(null, "", location.pathname); } catch (e) {}
    sha256(m[1].trim().toUpperCase()).then(function (h) {
      if ((C.CODIGOS || []).indexOf(h) > -1) return liberar(true);
      // o link da volta não bateu: quem acabou de pagar não pode cair na capa de quem nunca comprou
      ir("inicio");
      // já liberado neste aparelho (link antigo): mostra o caminho de quem pagou, sem pedir código (a URL já tá limpa aqui)
      if (liberado()) { boasVindas(); marcar("volta_token_errado"); return; }
      var d = $("#ja-capa"), er = d.querySelector(".erro");
      d.hidden = false; d.open = true;
      er.textContent = "Voltou da Hotmart e não abriu sozinha? Usa aqui o código do guia. O guia tá na área de membros da Hotmart, e o acesso chega no e-mail da compra.";
      er.hidden = false;
      d.scrollIntoView({ block: "center" });
      marcar("volta_token_errado");
    });
  })();
})();
