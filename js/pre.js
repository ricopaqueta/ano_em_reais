// Roda antes da primeira pintura. Quem chega de anúncio vai direto pro chute (ou pra fatura): a tela certa já nasce
// pintada, sem a capa piscar no caminho e sem esperar o resto do site carregar. O app (js/app.js) assume em seguida
// e tira a marca. As regras são as mesmas do entradaPeloChute, no app.js.
(function () {
  try {
    var q = new URLSearchParams(location.search), e = q.get("e"), raiz = document.documentElement;
    if (/liberar=/.test(location.search + location.hash) || e === "capa") return;
    if (e === "arquivo") { raiz.setAttribute("data-entrada", "arquivo"); return; }
    if (e !== "chute" && q.get("utm_medium") !== "paid" && !q.get("utm_campaign")) return;
    // quem já passou por aqui (comprou, guardou a fatura ou já chutou) cai em outra tela: o app decide
    if (q.get("p") || localStorage.getItem("anoemreais_liberado") || localStorage.getItem("anoemreais_fatura") || localStorage.getItem("anoemreais_palpite")) return;
    raiz.setAttribute("data-entrada", "chute");
  } catch (er) {}
})();
