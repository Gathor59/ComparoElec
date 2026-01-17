function $(id){ return document.getElementById(id); }

function formatWhen(ts){
  if(!ts) return "";
  return new Date(ts).toLocaleString("fr-FR");
}

function setStatus(msg, ok=true){
  const el = $("status");
  el.textContent = msg;
  el.className = ok ? "status ok" : "status err";
}

function setDetectedBadge(isDetected){
  const el = $("detectedBadge");
  if(isDetected){
    el.textContent = "Détecté";
    el.style.borderColor = "#b7e3c6";
    el.style.background = "#ecfdf3";
    el.style.color = "#0f7a33";
  } else {
    el.textContent = "Non détecté";
    el.style.borderColor = "#f3d2d7";
    el.style.background = "#fff5f6";
    el.style.color = "#b00020";
  }
}

function currentIds(){
  return {
    personneId: String($("personneId").value || "").trim(),
    prmId: String($("prmId").value || "").trim()
  };
}

async function refreshState(){
  chrome.runtime.sendMessage({ type: "GET_STATE" }, (res) => {
    if(!res?.ok) return;

    if(res.personneId) $("personneId").value = res.personneId;
    if(res.prmId) $("prmId").value = res.prmId;

    const detected = Boolean(res.personneId && res.prmId);
    setDetectedBadge(detected);

    $("lastSeen").textContent = res.lastSeenAt
      ? `Dernière détection : ${formatWhen(res.lastSeenAt)}`
      : `Astuce : va sur Enedis et clique une fois sur “Télécharger” pour auto-remplir.`;
  });
}

// Sauvegarde auto quand l’utilisateur modifie les champs
function wireAutoSave(){
  const handler = () => {
    const { personneId, prmId } = currentIds();
    chrome.runtime.sendMessage({ type: "SET_IDS", personneId, prmId }, () => {
      setDetectedBadge(Boolean(personneId && prmId));
    });
  };
  $("personneId").addEventListener("input", handler);
  $("prmId").addEventListener("input", handler);
}

$("start").addEventListener("click", () => {
  const { personneId, prmId } = currentIds();

  const payload = {
    dateDebut: $("dateDebut").value,
    dateFin: $("dateFin").value,
    intervalleJours: Number($("intervalle").value),
    chevauchement: Number($("chevauchement").value),
    delaiMs: Number($("delai").value),
    mesuresTypeCode: $("mesuresTypeCode").value,
    mesuresCorrigees: false,
    typeDonnees: $("typeDonnees").value,
    format: "EXCEL",
    segments: $("segments").value
  };


  // Estimation du nombre de fichiers
  try {
    const d1 = new Date(payload.dateDebut);
    const d2 = new Date(payload.dateFin);
    const intervalle = payload.intervalleJours;
    const chev = payload.chevauchement;
    let count = 0;
    let cur = new Date(d1.getTime());
    while (cur <= d2) {
      count++;
      cur.setDate(cur.getDate() + (intervalle - chev));
      if (intervalle - chev <= 0) break;
    }
    setStatus(`Lancement de ${count} téléchargements…`, true);
  } catch(_) {}

  setStatus("Téléchargements en cours…", true);

  chrome.runtime.sendMessage({ type: "START_DOWNLOADS", personneId, prmId, payload }, (res) => {
    if(!res?.ok){
      setStatus(res?.error || "Erreur inconnue.", false);
      return;
    }
    setStatus(`OK : ${res.count} fichiers lancés.`, true);
  });
});

$("clear").addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "CLEAR_IDS" }, () => {
    $("personneId").value = "";
    $("prmId").value = "";
    setDetectedBadge(false);
    setStatus("", true);
    refreshState();
  });
});

(function init(){
  $("dateDebut").value = "2025-01-01";
  $("dateFin").value = "2025-12-31";
  wireAutoSave();
  refreshState();
})();


// Ouvrir le consolidateur dans un onglet
$('openConsolidator').addEventListener('click', () => {
  const url = chrome.runtime.getURL('consolidateur.html');
  chrome.tabs.create({ url });
});
