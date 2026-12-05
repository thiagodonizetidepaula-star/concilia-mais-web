(() => {
  "use strict";
  const intro = document.getElementById("conciliarVideoIntro");
  if (!intro || typeof intro.showModal !== "function" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let playback = 0;
  const frame = document.createElement("iframe");
  frame.id = "conciliarIntroFrame";
  frame.title = "Apresentação ConCiliar+PLUS";
  frame.tabIndex = -1;
  frame.setAttribute("aria-hidden", "true");
  const guard = window.setTimeout(finish, 12000);
  function finish() { if (intro.open) intro.close(); }
  intro.addEventListener("close", () => {
    window.clearTimeout(guard);
    window.clearTimeout(playback);
    frame.remove();
  }, { once: true });
  frame.addEventListener("load", () => {
    // Fecha ainda no quadro final, antes de reiniciar a apresentação.
    playback = window.setTimeout(finish, 9400);
  }, { once: true });
  frame.addEventListener("error", finish, { once: true });
  try {
    intro.showModal();
    frame.src = intro.dataset.src;
    intro.appendChild(frame);
  } catch (_) {
    window.clearTimeout(guard);
    finish();
  }
})();
