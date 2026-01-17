// Enedis Downloader - Content script
// But: capturer l'URL quand la page déclenche le téléchargement (fetch / XHR / lien)
(() => {
  const REGEX = /\/personnes\/\d+\/prms\/\d+\//i;

  function notify(url) {
    try {
      if (!url || !REGEX.test(String(url))) return;
      chrome.runtime.sendMessage({ type: "CAPTURE_URL", url: String(url) });
    } catch (_) {}
  }

  // Patch fetch
  const originalFetch = window.fetch;
  window.fetch = function(input, init) {
    try {
      const url = (typeof input === "string") ? input : (input && input.url);
      notify(url);
    } catch (_) {}
    return originalFetch.apply(this, arguments);
  };

  // Patch XHR
  const originalOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(method, url) {
    try { notify(url); } catch (_) {}
    return originalOpen.apply(this, arguments);
  };

  // Capture clicks on links that contain the ids
  document.addEventListener("click", (e) => {
    const a = e.target && e.target.closest ? e.target.closest("a") : null;
    if (a && a.href) notify(a.href);
  }, true);
})();
