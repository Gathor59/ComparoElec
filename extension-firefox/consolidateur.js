class EnedisConsolidator {
  constructor() {
    this.files = [];
    this.consolidatedData = [];
    this.overlaps = [];
    this.stats = { totalRecords: 0, filesProcessed: 0, overlapsFound: 0, timeChanges: 0 };
    this.initializeEvents();
    this.log("🚀 Consolidateur prêt. Dépose tes fichiers Enedis.", "info");
  }

  initializeEvents() {
    const uploadZone = document.getElementById("uploadZone");
    const fileInput = document.getElementById("fileInput");
    const processBtn = document.getElementById("processBtn");
    const clearBtn = document.getElementById("clearBtn");

    uploadZone.addEventListener("click", () => fileInput.click());
    uploadZone.addEventListener("dragover", (e) => { e.preventDefault(); uploadZone.classList.add("dragover"); });
    uploadZone.addEventListener("dragleave", () => uploadZone.classList.remove("dragover"));
    uploadZone.addEventListener("drop", (e) => {
      e.preventDefault();
      uploadZone.classList.remove("dragover");
      this.handleFiles(e.dataTransfer.files);
    });

    fileInput.addEventListener("change", (e) => this.handleFiles(e.target.files));
    processBtn.addEventListener("click", () => this.processFiles());
    clearBtn.addEventListener("click", () => this.clearAll());
  }

  handleFiles(fileList) {
    const validFiles = Array.from(fileList).filter(f =>
      f.name.includes("_Export_courbe_de_charge_Consommation_") && f.name.endsWith(".xlsx")
    );

    if (validFiles.length === 0) {
      this.log('⚠️ Aucun fichier Enedis valide détecté (nom attendu: "_Export_courbe_de_charge_Consommation_...xlsx").', "warning");
      return;
    }

    this.files = [...this.files, ...validFiles];
    document.getElementById("processBtn").disabled = this.files.length === 0;
    this.log(`📁 ${validFiles.length} fichier(s) ajouté(s). Total: ${this.files.length}`, "success");
  }

  showProgress() { document.getElementById("progressContainer").style.display = "block"; }
  hideProgress() { document.getElementById("progressContainer").style.display = "none"; }
  updateProgress(pct, text) {
    document.getElementById("progressFill").style.width = pct + "%";
    document.getElementById("progressText").textContent = `${Math.round(pct)}% - ${text}`;
  }

  resetStats() {
    this.stats = { totalRecords: 0, filesProcessed: 0, overlapsFound: 0, timeChanges: 0 };
    this.overlaps = [];
    this.consolidatedData = [];
  }

  log(message, type="info") {
    const logContent = document.getElementById("logContent");
    const logItem = document.createElement("div");
    logItem.className = `log-item log-${type}`;
    const ts = new Date().toLocaleTimeString("fr-FR");
    logItem.textContent = `[${ts}] ${message}`;
    logContent.appendChild(logItem);
    logContent.scrollTop = logContent.scrollHeight;
  }

  parseDateFR(dateStr) {
    // "DD/MM/YYYY HH:MM:SS"
    const [d, t] = String(dateStr).split(" ");
    const [day, month, year] = d.split("/").map(Number);
    const [hh, mm, ss] = t.split(":").map(Number);
    return new Date(year, month - 1, day, hh, mm, ss);
  }

  async processFiles() {
    if (this.files.length === 0) return;
    if (!window.XLSX) {
      this.log("❌ La librairie XLSX n'est pas chargée. Place libs/xlsx.full.min.js dans l'extension.", "error");
      return;
    }

    this.resetStats();
    this.showProgress();
    document.getElementById("downloadSection").style.display = "none";
    document.getElementById("statsContainer").style.display = "none";

    const allData = new Map(); // key => record
    let total = 0;

    for (let i = 0; i < this.files.length; i++) {
      const file = this.files[i];
      const pct = ((i + 1) / this.files.length) * 100;
      this.updateProgress(pct, `Traitement: ${file.name}`);
      this.log(`📄 Traitement: ${file.name}`, "info");

      try {
        const records = await this.processFile(file);
        records.forEach(r => {
          const key = `${r.debut}__${r.fin}`;
          if (allData.has(key) && allData.get(key).valeur !== r.valeur) {
            this.stats.overlapsFound++;
            this.overlaps.push({ debut: r.debut, fin: r.fin, valeur1: allData.get(key).valeur, valeur2: r.valeur, fichier: file.name });
            // on garde la première par défaut (comme ton script)
          } else {
            allData.set(key, r);
          }
          total++;
        });

        this.stats.filesProcessed++;
        this.log(`✅ ${file.name}: ${records.length} lignes`, "success");
      } catch (e) {
        this.log(`❌ ${file.name}: ${e.message || e}`, "error");
      }
    }

    // tri
    const sorted = Array.from(allData.values()).sort((a,b) => this.parseDateFR(a.debut) - this.parseDateFR(b.debut));
    this.consolidatedData = sorted;
    this.stats.totalRecords = sorted.length;

    this.updateProgress(100, "Génération Excel…");
    await this.generateExcelFile();

    this.hideProgress();
    this.renderStats();

    this.log(`🎉 Terminé: ${this.stats.totalRecords} enregistrements consolidés`, "success");
  }

  async processFile(file) {
    const buf = await file.arrayBuffer();
    const workbook = XLSX.read(new Uint8Array(buf), { type: "array" });

    if (!workbook.SheetNames.includes("Consommation Horaire")) {
      throw new Error('Feuille "Consommation Horaire" non trouvée');
    }

    const ws = workbook.Sheets["Consommation Horaire"];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });

    // trouver header
    let headerRow = -1;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i] || [];
      if (row.includes("Début") && row.includes("Fin") && row.some(c => c && String(c).includes("Valeur"))) {
        headerRow = i;
        break;
      }
    }
    if (headerRow === -1) throw new Error("En-têtes non trouvés");

    const headers = rows[headerRow];
    const debutIndex = headers.indexOf("Début");
    const finIndex = headers.indexOf("Fin");
    const valeurIndex = headers.findIndex(h => h && String(h).includes("Valeur"));

    const out = [];
    for (let i = headerRow + 1; i < rows.length; i++) {
      const row = rows[i] || [];
      if (row[debutIndex] && row[finIndex] && row[valeurIndex] != null) {
        out.push({ debut: String(row[debutIndex]), fin: String(row[finIndex]), valeur: row[valeurIndex] });
      }
    }
    return out;
  }

  async generateExcelFile() {
    const wb = XLSX.utils.book_new();

    const wsData = this.consolidatedData.map(r => ({
      "Date début": r.debut,
      "Date fin": r.fin,
      "Valeur (kW)": r.valeur
    }));

    const ws = XLSX.utils.json_to_sheet(wsData);
    XLSX.utils.book_append_sheet(wb, ws, "Consommation Consolidée");

    if (this.overlaps.length > 0) {
      const wsOver = XLSX.utils.json_to_sheet(this.overlaps);
      XLSX.utils.book_append_sheet(wb, wsOver, "Chevauchements");
    }

    const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const blob = new Blob([out], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);

    const a = document.getElementById("downloadLink");
    a.href = url;
    a.download = "Consommation_Consolidee.xlsx";

    document.getElementById("downloadSection").style.display = "block";
  }

  renderStats() {
    document.getElementById("statsContainer").style.display = "grid";
    document.getElementById("totalRecords").textContent = this.stats.totalRecords;
    document.getElementById("filesProcessed").textContent = this.stats.filesProcessed;
    document.getElementById("overlapsFound").textContent = this.stats.overlapsFound;
    document.getElementById("timeChanges").textContent = this.stats.timeChanges;
  }

  clearAll() {
    this.files = [];
    this.resetStats();
    document.getElementById("processBtn").disabled = true;
    document.getElementById("downloadSection").style.display = "none";
    document.getElementById("statsContainer").style.display = "none";
    document.getElementById("logContent").innerHTML = "";
    this.log("🗑️ Tout effacé. Prêt pour un nouveau traitement.", "info");
  }
}

const consolidator = new EnedisConsolidator();
