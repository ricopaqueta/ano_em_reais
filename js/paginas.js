/* Páginas de entrada (planilha, mensal, aluguel): preço com prazo, contagem e o botão "quero" das que ainda não abriram. */
(function () {
  "use strict";
  var C = window.CONFIG || {};
  var nb = function (s) { return String(s).replace(" ", "\u00a0"); };
  var preco = C.PRECO || "R$ 19,90", prazo = "";
  try {
    if (C.PRECO_ATE && C.PRECO_DEPOIS) {
      var fim = new Date(C.PRECO_ATE + "T23:59:59");
      if (new Date() > fim) preco = C.PRECO_DEPOIS;
      else prazo = " Esse preço vai até " + fim.getDate() + "/" + (fim.getMonth() + 1) + "; em janeiro, " + nb(C.PRECO_DEPOIS) + ".";
    }
  } catch (e) {}
  document.querySelectorAll("[data-preco]").forEach(function (el) { el.textContent = nb(preco); });
  document.querySelectorAll("[data-prazo]").forEach(function (el) { el.textContent = prazo; });
  // contagem só no site de verdade (no servidor local não conta nada)
  var medir = !!C.UMAMI_ID && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname), fila = [];
  function marcar(nome) { try { if (!medir) return; if (window.umami) window.umami.track(nome); else fila.push(nome); } catch (e) {} }
  if (medir) {
    var s = document.createElement("script");
    s.defer = true; s.src = "https://cloud.umami.is/script.js"; s.setAttribute("data-website-id", C.UMAMI_ID);
    s.onload = function () { try { fila.splice(0).forEach(function (n) { window.umami.track(n); }); } catch (e) {} };
    document.head.appendChild(s);
  }
  document.addEventListener("click", function (e) {
    var m = e.target.closest("[data-marcar]");
    if (m) marcar(m.getAttribute("data-marcar"));
    // produto que ainda não abriu: o toque conta como interesse e a página diz a verdade na hora
    var b = e.target.closest("[data-quero]");
    if (!b || b.disabled) return;
    marcar("quer_" + b.getAttribute("data-quero"));
    b.disabled = true; b.textContent = "Anotado ✓";
    var r = document.getElementById("resposta");
    if (r) { r.hidden = false; r.scrollIntoView({ block: "center", behavior: "smooth" }); }
  });
})();
