(() => {
  "use strict";

  const intro = document.getElementById("conciliarVideoIntro");
  const video = document.getElementById("conciliarIntroVideo");
  const skip = document.getElementById("conciliarIntroSkip");

  if (typeof intro.showModal !== "function" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const guard = window.setTimeout(finish, 12000);

  function finish() {
    if (intro.open) intro.close();
  }

  intro.addEventListener("close", () => {
    window.clearTimeout(guard);
    video.pause();
    video.removeAttribute("src");
    video.load();
  }, { once: true });

  skip.addEventListener("click", finish);
  video.addEventListener("ended", finish, { once: true });
  video.addEventListener("error", finish, { once: true });

  intro.showModal();
  video.muted = true;
  video.src = video.dataset.src;
  video.play().catch(finish);
})();
