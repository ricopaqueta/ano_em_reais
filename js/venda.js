/* A página de venda com movimento: o palco que troca de capítulo conforme a rolagem, o celular de exemplo,
   o chute com controle deslizante, a demonstração do modo avião e as entradas suaves das seções.
   Sem biblioteca: só muda classe e variável de CSS, e o navegador anima com transform e opacity. */
(function () {
  "use strict";
  var raiz = document.documentElement;
  function desistir() { raiz.classList.remove("js"); window.__vendaOk = true; }
  try {
    var $ = function (s, el) { return (el || document).querySelector(s); };
    var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
    var calmo = false;
    try { calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
    var brl = function (v) { return "R$\u00a0" + String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); };
    var ja = {};
    var marcar = function (nome) { try { if (!ja[nome] && window.CadeMarcar) { ja[nome] = 1; window.CadeMarcar(nome); } } catch (e) {} };

    // ---------------- o palco ----------------
    var tour = $("#tour"), palco = $("#palco"), fone = $("#fone");
    var caps = $$(".cap", palco), slides = $$(".sl", fone), barras = $$(".t-barras i", fone), fundos = $$(".fundo", palco), conta = $("#conta");
    var atual = -1, tela = -1, passo = 0, fixo = false, medido = "";

    // os números grandes do celular sobem de zero quando a tela entra
    function contar(sl) {
      var el = sl && $("[data-n]", sl), no = el && el.firstChild;
      if (!no || no.nodeType !== 3 || calmo || !window.requestAnimationFrame || el._ja) return;
      el._ja = true; // só na primeira vez: voltar pro capítulo não refaz a contagem
      var alvo = +el.getAttribute("data-n"), t0 = 0;
      cancelAnimationFrame(el._q || 0);
      el._q = requestAnimationFrame(function quadro(t) {
        if (!t0) t0 = t;
        var p = Math.min(1, (t - t0) / 900);
        no.nodeValue = brl(alvo * (1 - Math.pow(1 - p, 3)));
        if (p < 1) el._q = requestAnimationFrame(quadro);
      });
    }
    function trocarTela(i) {
      if (i === tela) return;
      tela = i;
      slides.forEach(function (s, k) { s.classList.toggle("on", k === i); s.classList.toggle("foi", k < i); });
      barras.forEach(function (b, k) { b.classList.toggle("on", k <= i); });
      contar(slides[i]);
    }
    function mostrar(i) {
      if (i === atual) return;
      atual = i;
      palco.setAttribute("data-i", i);
      caps.forEach(function (c, k) { c.classList.toggle("on", k === i); c.classList.toggle("saiu", k < i); });
      // a camada de cor do capítulo k cobre as anteriores: fica ligada do capítulo k em diante
      fundos.forEach(function (f, k) { f.classList.toggle("on", fixo && k < i); });
      if (conta) conta.textContent = (i + 1) + " / " + caps.length;
      trocarTela(i);
      auto();
      if (i >= 1) marcar("retro_tour");
      if (i === caps.length - 1) marcar("retro_tour_fim");
      try { document.dispatchEvent(new Event("cade:capitulo")); } catch (e) {}
    }

    // na capa, antes de rolar, o aparelho passa as telas sozinho (igual stories): o produto aparece funcionando sem a pessoa fazer nada.
    // Saiu da capa, quem manda é a rolagem.
    var tAuto = 0;
    function auto() {
      clearTimeout(tAuto);
      if (calmo || atual !== 0 || slides.length < 2) return;
      tAuto = setTimeout(function () {
        if (atual === 0 && !document.hidden) trocarTela((tela + 1) % slides.length);
        auto();
      }, tela <= 0 ? 3000 : 2400);
    }

    // mede a tela e decide: palco fixo (cabe a capa inteira) ou coluna normal (celular deitado, janela baixa)
    function medir() {
      var chave = window.innerWidth + "x" + window.innerHeight;
      if (chave === medido) return;
      medido = chave;
      raiz.classList.add("js");
      // o palco tem a altura da tela com a barra do navegador recolhida; a capa precisa caber na tela de agora
      var h = palco.clientHeight, visivel = Math.min(h, window.innerHeight);
      if (visivel < 430 || Math.max(caps[0].offsetHeight, caps[0].scrollHeight) > visivel + 1) {
        raiz.classList.remove("js");
        fixo = false; tour.style.height = "";
        if (atual !== 0) { atual = -1; mostrar(0); }
        palco.classList.add("pronto");
        return;
      }
      fixo = true;
      passo = Math.round(h * 0.8);
      tour.style.height = (h + passo * (caps.length - 1) + Math.round(passo * 0.5)) + "px";
      // no celular o aparelho fica logo abaixo do texto: na capa, espiando; nos capítulos, embaixo do capítulo mais alto
      var y1 = 0;
      caps.forEach(function (c, k) { if (k) y1 = Math.max(y1, c.offsetHeight); });
      palco.style.setProperty("--y0", (caps[0].offsetHeight - 6) + "px");
      palco.style.setProperty("--y1", (y1 - 8) + "px");
      rolar();
      // só depois da primeira medida o aparelho passa a deslizar (senão ele "voa" do lugar errado na abertura)
      requestAnimationFrame(function () { requestAnimationFrame(function () { palco.classList.add("pronto"); }); });
    }
    var pedido = false;
    function rolar() {
      pedido = false;
      if (!fixo) return;
      var r = -tour.getBoundingClientRect().top;
      mostrar(Math.max(0, Math.min(caps.length - 1, Math.floor(r / passo + 0.55))));
    }
    if (tour && palco && fone && caps.length) {
      window.addEventListener("scroll", function () { if (!pedido) { pedido = true; requestAnimationFrame(rolar); } }, { passive: true });
      var tResize = 0;
      window.addEventListener("resize", function () { clearTimeout(tResize); tResize = setTimeout(medir, 150); });
      window.addEventListener("load", function () { medido = ""; medir(); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { medido = ""; medir(); });
      medir();
      if (atual < 0) mostrar(0);
      // tocar no aparelho passa pra próxima tela, igual stories
      fone.addEventListener("click", function () {
        marcar("retro_fone");
        if (!fixo) { trocarTela((tela + 1) % slides.length); auto(); return; }
        var topo = tour.getBoundingClientRect().top + window.pageYOffset;
        var alvo = atual < caps.length - 1 ? topo + passo * (atual + 1) : topo + tour.offsetHeight;
        try { window.scrollTo({ top: alvo, behavior: calmo ? "auto" : "smooth" }); } catch (e) { window.scrollTo(0, alvo); }
      });
    }

    // ---------------- as seções entram quando chegam na tela ----------------
    var rvs = $$(".rv");
    if ("IntersectionObserver" in window && !calmo) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("viu"); io.unobserve(e.target); } });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.1 });
      rvs.forEach(function (el) { io.observe(el); });
    } else rvs.forEach(function (el) { el.classList.add("viu"); });

    // ---------------- o chute ----------------
    // as mesmas três perguntas e as mesmas faixas do chute do site: o link leva o chute junto e a fatura confere
    var Q = [
      { nome: "Delivery", em: "delivery", sub: "iFood, Rappi, Zé Delivery… tudo que chega na porta e passa no cartão.", max: 1000, v: 300, cortes: [100, 300, 600] },
      { nome: "Assinaturas", em: "assinatura", sub: "Streaming, app, academia: tudo que cobra sozinho todo mês no cartão.", max: 500, v: 100, cortes: [50, 150, 300] },
      { nome: "Uber e 99", em: "Uber, 99 e transporte", sub: "Corrida de app, táxi, metrô e ônibus que passam no cartão.", max: 600, v: 150, cortes: [50, 150, 400] }
    ];
    var qi = 0, mexeu = false, faixaR = $("#mesa-r"), chips = $$(".chip-b"), ir = $("#chute-ir");
    function faixa(q) { return q.v <= q.cortes[0] ? 0 : q.v <= q.cortes[1] ? 1 : q.v <= q.cortes[2] ? 2 : 3; }
    function desenhar() {
      var q = Q[qi], soma = 0, aberto = false;
      $("#mesa-q").textContent = q.sub;
      $("#mesa-v").firstChild.nodeValue = brl(q.v) + (q.v >= q.max ? "+" : "");
      faixaR.max = q.max; faixaR.value = q.v;
      faixaR.style.setProperty("--f", q.v / q.max);
      faixaR.setAttribute("aria-label", "Quanto vai por mês em " + q.em);
      faixaR.setAttribute("aria-valuetext", brl(q.v) + " por mês");
      $("#mesa-max").textContent = brl(q.max) + "+";
      Q.forEach(function (x) { soma += x.v; if (x.v >= x.max) aberto = true; });
      $("#mesa-ano").textContent = (aberto ? "mais de " : "") + brl(soma * 12);
      $("#mesa-res").textContent = Q.map(function (x) { return x.nome + " " + brl(x.v) + (x.v >= x.max ? "+" : ""); }).join(" · ");
      // o chute só viaja no link depois que a pessoa mexeu: número que ela não escolheu não vira "o chute dela"
      if (ir) ir.href = "../?e=arquivo" + (mexeu ? "&p=" + Q.map(faixa).join("") : "");
    }
    if (faixaR && chips.length) {
      faixaR.addEventListener("input", function () {
        Q[qi].v = +faixaR.value;
        chips[qi].classList.add("feito");
        if (!mexeu) { mexeu = true; marcar("retro_chute"); }
        desenhar();
      });
      chips.forEach(function (b, k) {
        b.addEventListener("click", function () {
          qi = k;
          chips.forEach(function (c, j) { c.classList.toggle("on", j === k); c.setAttribute("aria-pressed", j === k ? "true" : "false"); });
          desenhar();
        });
      });
      desenhar();
    }

    // ---------------- a demonstração do modo avião ----------------
    var chave = $("#chave"), av = $("#aviao"), tAv = 0;
    if (chave && av) chave.addEventListener("click", function () {
      var liga = chave.getAttribute("aria-checked") !== "true";
      chave.setAttribute("aria-checked", liga ? "true" : "false");
      clearTimeout(tAv); av.classList.remove("lendo");
      $("#av-net").textContent = liga ? "desligada" : "ligada";
      $("#av-pdf").textContent = liga ? "lendo…" : "esperando";
      if (!liga) return;
      marcar("retro_aviao");
      void av.offsetWidth;
      av.classList.add("lendo");
      tAv = setTimeout(function () { $("#av-pdf").textContent = "lida aqui mesmo ✓"; }, calmo ? 0 : 1300);
    });

    window.__vendaOk = true;
  } catch (erro) { desistir(); }
})();
