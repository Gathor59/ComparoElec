// Enedis Downloader - Service Worker (MV3)
const REGEX_IDS = /\/personnes\/(\d+)\/prms\/(\d+)\//i; // plus large (pas seulement donnees-energetiques/file)

async function saveIds(personneId, prmId, lastSeenUrl) {
  await chrome.storage.local.set({ personneId, prmId, lastSeenUrl, lastSeenAt: Date.now() });
  chrome.action.setBadgeText({ text: "OK" });
  chrome.action.setBadgeBackgroundColor({ color: "#1aa34a" });
  setTimeout(() => chrome.action.setBadgeText({ text: "" }), 2000);
}

function tryExtractAndSave(url) {
  try {
    const m = String(url || "").match(REGEX_IDS);
    if (!m) return false;
    const personneId = m[1];
    const prmId = m[2];
    saveIds(personneId, prmId, url);
    return true;
  } catch (_) {
    return false;
  }
}

// Backup: écoute réseau (fonctionne si Chrome autorise l'observation du host)
chrome.webRequest.onBeforeRequest.addListener(
  (details) => { tryExtractAndSave(details.url); },
  {
    urls: ["https://alex.microapplications.enedis.fr/*"],
    types: ["xmlhttprequest", "main_frame", "sub_frame", "other"]
  }
);

// Interception côté page (content.js) -> message vers SW
chrome.runtime.onMessage.addListener((msg, _, sendResponse) => {
  (async () => {
    try {
      if (msg?.type === "CAPTURE_URL") {
        const ok = tryExtractAndSave(msg.url);
        sendResponse({ ok });
        return;
      }

      if (msg?.type === "GET_STATE") {
        const state = await chrome.storage.local.get(["personneId", "prmId", "lastSeenUrl", "lastSeenAt"]);
        sendResponse({ ok: true, ...state });
        return;
      }

      if (msg?.type === "SET_IDS") {
        const personneId = String(msg.personneId || "").trim();
        const prmId = String(msg.prmId || "").trim();
        await chrome.storage.local.set({ personneId: personneId || null, prmId: prmId || null, lastSeenAt: Date.now() });
        sendResponse({ ok: true });
        return;
      }

      if (msg?.type === "CLEAR_IDS") {
        await chrome.storage.local.remove(["personneId", "prmId", "lastSeenUrl", "lastSeenAt"]);
        sendResponse({ ok: true });
        return;
      }

      if (msg?.type !== "START_DOWNLOADS") return;

      let personneId = String(msg.personneId || "").trim();
      let prmId = String(msg.prmId || "").trim();

      if (!personneId || !prmId) {
        const stored = await chrome.storage.local.get(["personneId", "prmId"]);
        personneId = String(stored.personneId || "").trim();
        prmId = String(stored.prmId || "").trim();
      }

      if (!personneId || !prmId) {
        sendResponse({ ok: false, error: "IDs non détectés. Clique sur “Télécharger” sur Enedis (ou saisis-les manuellement) puis réessaie." });
        return;
      }

      await chrome.storage.local.set({ personneId, prmId });

      const p = msg.payload || {};
      const dateDebut = new Date(p.dateDebut);
      const dateFin = new Date(p.dateFin);
      const intervalle = Number(p.intervalleJours ?? 7);
      const chevauchement = Number(p.chevauchement ?? 1);
      const delai = Number(p.delaiMs ?? 2500);

      if (isNaN(dateDebut) || isNaN(dateFin) || dateDebut > dateFin) {
        sendResponse({ ok: false, error: "Dates invalides." });
        return;
      }
      if (intervalle < 1 || chevauchement < 0 || chevauchement >= intervalle) {
        sendResponse({ ok: false, error: "Paramètres invalides : chevauchement doit être < intervalle." });
        return;
      }

      const mesuresTypeCode = p.mesuresTypeCode || "COURBE";
      const mesuresCorrigees = Boolean(p.mesuresCorrigees ?? false);
      const typeDonnees = p.typeDonnees || "CONS";
      const format = p.format || "EXCEL";
      const segments = (p.segments || "C5").trim() || "C5";

      function formatDate(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, "0");
        const d = String(date.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
      }
      const base = "https://alex.microapplications.enedis.fr/mes-mesures-prm/api/private/v2";

      function buildUrl(d1, d2) {
        const params = new URLSearchParams({
          mesuresTypeCode,
          mesuresCorrigees: String(mesuresCorrigees),
          typeDonnees,
          dateDebut: d1,
          dateFin: d2,
          format,
          segments
        });
        return `${base}/personnes/${personneId}/prms/${prmId}/donnees-energetiques/file?${params.toString()}`;
      }

      const periodes = [];
      let current = new Date(dateDebut.getTime());
      while (current <= dateFin) {
        const fin = new Date(current.getTime());
        fin.setDate(fin.getDate() + (intervalle - 1));
        if (fin > dateFin) fin.setTime(dateFin.getTime());
        periodes.push([new Date(current.getTime()), new Date(fin.getTime())]);
        current.setDate(current.getDate() + (intervalle - chevauchement));
        if (current > dateFin) break;
      }

      for (let i = 0; i < periodes.length; i++) {
        const [d1, d2] = periodes[i];
        const url = buildUrl(formatDate(d1), formatDate(d2));
        await chrome.downloads.download({ url, conflictAction: "uniquify", saveAs: false });
        await new Promise(r => setTimeout(r, delai));
      }

      sendResponse({ ok: true, count: periodes.length });
    } catch (e) {
      sendResponse({ ok: false, error: String(e?.message || e) });
    }
  })();

  return true;
});
