/* Páginas de venda e de entrada (retrospectiva, planilha, mensal, aluguel): preço com prazo, botão de compra, contagem e o "quero" das que ainda não abriram. */
(function () {
  "use strict";
  var C = window.CONFIG || {};
  var nb = function (s) { return String(s).replace(" ", "\u00a0"); };
  var PAG = document.body.getAttribute("data-pagina") || "pagina";
  var preco = C.PRECO || "R$ 19,90", prazo = "", prazoCurto = "uma vez só";
  try {
    if (C.PRECO_ATE && C.PRECO_DEPOIS) {
      var fim = new Date(C.PRECO_ATE + "T23:59:59"), dia = fim.getDate() + "/" + (fim.getMonth() + 1);
      if (new Date() > fim) preco = C.PRECO_DEPOIS;
      else { prazo = " Esse preço vai até " + dia + "; em janeiro, " + nb(C.PRECO_DEPOIS) + "."; prazoCurto = "até " + dia + " · depois " + nb(C.PRECO_DEPOIS); }
    }
  } catch (e) {}
  var cada = function (sel, f) { Array.prototype.forEach.call(document.querySelectorAll(sel), f); };
  cada("[data-preco]", function (el) { el.textContent = nb(preco); });
  cada("[data-prazo]", function (el) { el.textContent = prazo; });
  cada("[data-prazo-curto]", function (el) { el.textContent = prazoCurto; });
  cada("[data-preco-botao]", function (el) { el.textContent = nb(preco) + " " + (prazo ? prazoCurto : "· uma vez só"); });

  // de onde a pessoa chegou (anúncio, bio...): só o nome curto do link, limpo, e fica só nesta aba. O site principal lê o mesmo valor.
  var ORIGEM = PAG;
  try {
    var q = new URLSearchParams(location.search);
    ORIGEM = (q.get("utm_campaign") || q.get("utm_source") || q.get("r") || sessionStorage.getItem("cade_origem") || PAG).replace(/[^a-z0-9_-]/gi, "").slice(0, 40) || PAG;
    sessionStorage.setItem("cade_origem", ORIGEM);
  } catch (e) {}
  // botão de compra: o checkout da Hotmart, com a origem e o lugar do botão pro relatório de vendas
  cada("[data-checkout]", function (a) {
    if (!C.CHECKOUT_URL) { a.removeAttribute("href"); a.classList.add("desligado"); a.textContent = "Em breve"; return; }
    a.href = C.CHECKOUT_URL + (C.CHECKOUT_URL.indexOf("?") > -1 ? "&" : "?") + "src=" + encodeURIComponent(ORIGEM) + "&sck=" + encodeURIComponent(a.getAttribute("data-checkout"));
  });

  // contagem só no site de verdade (no servidor local não conta nada)
  var medir = !!C.UMAMI_ID && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname), fila = [];
  function marcar(nome) { try { if (!medir) return; if (window.umami) window.umami.track(nome); else fila.push(nome); } catch (e) {} }
  if (medir) {
    var s = document.createElement("script");
    s.defer = true; s.src = "https://cloud.umami.is/script.js"; s.setAttribute("data-website-id", C.UMAMI_ID);
    s.onload = function () { try { fila.splice(0).forEach(function (n) { window.umami.track(n); }); } catch (e) {} };
    document.head.appendChild(s);
  }
  // quem chega e não toca em nada: ficou na página? rolou até a metade? (só o nome do evento, uma vez cada)
  var seg = 0, relogio = setInterval(function () {
    if (document.visibilityState !== "visible") return;
    seg++;
    if (seg === 10) marcar(PAG + "_10s");
    if (seg >= 30) { clearInterval(relogio); marcar(PAG + "_30s"); }
  }, 1000);
  function rolou() {
    var d = document.documentElement;
    if (d.scrollHeight < window.innerHeight * 1.5 || window.scrollY + window.innerHeight < d.scrollHeight * 0.5) return;
    window.removeEventListener("scroll", rolou);
    marcar(PAG + "_rolou");
  }
  window.addEventListener("scroll", rolou, { passive: true });
  var abriuDuvida = false;
  document.addEventListener("toggle", function (e) {
    if (abriuDuvida || !e.target.open || !e.target.classList || !e.target.classList.contains("faq")) return;
    abriuDuvida = true; marcar(PAG + "_duvida");
  }, true);

  // a barra de compra aparece depois que o botão do topo saiu da tela e some quando o do fim aparece
  var barra = document.getElementById("barra-compra"), topo = document.getElementById("cta-topo"), fimCta = document.getElementById("cta-fim");
  function ajustarBarra() {
    if (!barra || !topo) return;
    var passou = topo.getBoundingClientRect().bottom < 0;
    var noFim = fimCta && fimCta.getBoundingClientRect().top < window.innerHeight;
    barra.classList.toggle("ativa", passou && !noFim);
  }
  if (barra && topo) { window.addEventListener("scroll", ajustarBarra, { passive: true }); window.addEventListener("resize", ajustarBarra); ajustarBarra(); }

  document.addEventListener("click", function (e) {
    var m = e.target.closest("[data-marcar]");
    if (m) marcar(m.getAttribute("data-marcar"));
    // compra: espera um instante pra contagem sair antes de trocar de página (mesma aba: na volta do pagamento o site já abre liberado)
    var k = e.target.closest("a[data-checkout]");
    if (k && k.href && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.button) {
      e.preventDefault();
      var destino = k.href;
      setTimeout(function () { location.href = destino; }, medir ? 180 : 0);
      return;
    }
    // produto que ainda não abriu: o toque conta como interesse e a página diz a verdade na hora
    var b = e.target.closest("[data-quero]");
    if (!b || b.disabled) return;
    marcar("quer_" + b.getAttribute("data-quero"));
    b.disabled = true; b.textContent = "Anotado ✓";
    var r = document.getElementById("resposta");
    if (r) { r.hidden = false; r.scrollIntoView({ block: "center", behavior: "smooth" }); }
  });
})();
