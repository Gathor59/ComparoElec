// Enedis Downloader - Background Script (Firefox MV3)
// Firefox MV3 does not support background.service_worker like Chrome.
// We run the same logic as the Chrome service worker, but as a background script.

const ext = globalThis.browser ?? globalThis.chrome;

// --- FIX NOM DES FICHIERS (évite file, file(2), file(3)... sur Firefox)
function extFromFormat(format) {
  const f = String(format || "").toUpperCase();
  if (f.includes("CSV")) return "csv";
  if (f.includes("JSON")) return "json";
  return "xlsx"; // EXCEL
}

function safeName(s) {
  return String(s || "")
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}


function getExtFromFormat(format) {
  const f = String(format || "").toUpperCase();
  if (f.includes("CSV")) return "csv";
  if (f.includes("JSON")) return "json";
  return "xlsx";
}






if (ext.downloads?.onDeterminingFilename?.addListener) ext.downloads.onDeterminingFilename.addListener((item, suggest) => {
  try {
    const u = new URL(item.url);

    // On ne touche qu'aux téléchargements Enedis, endpoint "file"
    if (!u.hostname.endsWith("enedis.fr")) return;
    if (!u.pathname.includes("/donnees-energetiques/file")) return;

    const dateDebut = u.searchParams.get("dateDebut") || "start";
    const dateFin = u.searchParams.get("dateFin") || "end";
    const format = u.searchParams.get("format") || "EXCEL";
    const extFile = extFromFormat(format);

    // Extraire prmId depuis l'URL générée dans buildUrl()
    const m = u.pathname.match(/\/personnes\/(\d+)\/prms\/(\d+)\//i);
    const prmId = m?.[2] || "prm";

    const filename = safeName(`Enedis_${prmId}_${dateDebut}_to_${dateFin}.${extFile}`);

    suggest({ filename, conflictAction: "uniquify" });
  } catch (_) {}
});



const REGEX_IDS = /\/personnes\/(\d+)\/prms\/(\d+)\//i; // large

async function saveIds(personneId, prmId, lastSeenUrl) {
  await ext.storage.local.set({ personneId, prmId, lastSeenUrl, lastSeenAt: Date.now() });

  // Badge (optional)
  try {
    await ext.action.setBadgeText({ text: "OK" });
    await ext.action.setBadgeBackgroundColor({ color: "#1aa34a" });
    setTimeout(() => ext.action.setBadgeText({ text: "" }), 2000);
  } catch (_) {
    // Ignore if action/badge API differs
  }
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

// Backup: écoute réseau
ext.webRequest.onBeforeRequest.addListener(
  (details) => {
    tryExtractAndSave(details.url);
  },
  {
    urls: ["https://alex.microapplications.enedis.fr/*"],
    types: ["xmlhttprequest", "main_frame", "sub_frame", "other"]
  }
);

// Interception côté page (content.js) -> message vers background
ext.runtime.onMessage.addListener((msg, _, sendResponse) => {
  (async () => {
    try {
      if (msg?.type === "CAPTURE_URL") {
        const ok = tryExtractAndSave(msg.url);
        sendResponse({ ok });
        return;
      }

      if (msg?.type === "GET_STATE") {
        const state = await ext.storage.local.get(["personneId", "prmId", "lastSeenUrl", "lastSeenAt"]);
        sendResponse({ ok: true, ...state });
        return;
      }

      if (msg?.type === "SET_IDS") {
        const personneId = String(msg.personneId || "").trim();
        const prmId = String(msg.prmId || "").trim();
        await ext.storage.local.set({
          personneId: personneId || null,
          prmId: prmId || null,
          lastSeenAt: Date.now()
        });
        sendResponse({ ok: true });
        return;
      }

      if (msg?.type === "CLEAR_IDS") {
        await ext.storage.local.remove(["personneId", "prmId", "lastSeenUrl", "lastSeenAt"]);
        sendResponse({ ok: true });
        return;
      }

      if (msg?.type !== "START_DOWNLOADS") return;

      let personneId = String(msg.personneId || "").trim();
      let prmId = String(msg.prmId || "").trim();

      if (!personneId || !prmId) {
        const stored = await ext.storage.local.get(["personneId", "prmId"]);
        personneId = String(stored.personneId || "").trim();
        prmId = String(stored.prmId || "").trim();
      }

      if (!personneId || !prmId) {
        sendResponse({
          ok: false,
          error:
            "IDs non détectés. Clique sur “Télécharger” sur Enedis (ou saisis-les manuellement) puis réessaie."
        });
        return;
      }

      await ext.storage.local.set({ personneId, prmId });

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

      function formatDateFR(date) {
  const d = String(date.getDate()).padStart(2, "0");
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const y = date.getFullYear();
  return `${d}${m}${y}`;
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
        const extFile = getExtFromFormat(format);


const dateDebutFR = formatDateFR(d1);
const dateFinFR = formatDateFR(d2);
const filename = safeName(
  `${prmId}_Export_courbe_de_charge_Consommation_${dateDebutFR}-${dateFinFR}.xlsx`
);

await ext.downloads.download({
  url,
  filename,
  conflictAction: "uniquify",
  saveAs: false
});
        await new Promise((r) => setTimeout(r, delai));
      }

      sendResponse({ ok: true, count: periodes.length });
    } catch (e) {
      sendResponse({ ok: false, error: String(e?.message || e) });
    }
  })();

  return true;
});
