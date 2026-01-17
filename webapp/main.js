// main.js - Point d'entrée principal
let consumptionData = [];
let rawDailyData = null; // Stockage des données brutes journalières
let isDailyDataFile = false; // Flag pour savoir si c'est un fichier journalier
let calculatedResults = {};
let currentAdminTab = 0;
let editingTariffId = null;
let globalHCPeriodCount = 2; // Par défaut, 2 périodes HC
let dailyDataWeight = 33; // Pourcentage de consommation alloué aux HC (mis à jour selon les périodes configurées)

Logger.info(`🚀 Application ComparoElec v${APP_VERSION} chargée avec succès`);

// Initialisation au chargement
document.addEventListener('DOMContentLoaded', async function() {
    // Afficher la version
    document.getElementById('appVersion').textContent = `Comparateur des abonnements à l'électricité par Next (v${APP_VERSION})`;

    // Charger les forfaits personnalisés
    let tariffs = TariffManager.load();

    // Si aucun forfait n'est chargé, essayer de charger depuis forfaits.json
    if (tariffs.length === 0) {
        const loaded = await loadTariffsFromFile();
        if (loaded) {
            tariffs = TariffManager.load();
            Logger.info(`📁 ${tariffs.length} forfait(s) chargé(s) depuis forfaits.json`);
        }
    } else {
        Logger.info(`📋 ${tariffs.length} forfait(s) personnalisé(s) chargé(s)`);
    }
    
    // Créer les fournisseurs à partir des forfaits existants ou par défaut
    let providers = TariffManager.loadProviders();
    if (providers.length === 0) {
        // Extraire les fournisseurs uniques des forfaits existants
        const uniqueProviders = new Map();
        tariffs.forEach(tariff => {
            if (tariff.fournisseur && !uniqueProviders.has(tariff.fournisseur)) {
                uniqueProviders.set(tariff.fournisseur, {
                    nom: tariff.fournisseur,
                    logo: tariff.logo || '⚡',
                    couleur: tariff.couleur || '#6b7280'
                });
            }
        });

        // Si des fournisseurs ont été trouvés dans les forfaits, les créer
        if (uniqueProviders.size > 0) {
            const providerIdMap = new Map(); // Pour mapper ancien nom vers nouvel ID
            const newProviders = [];

            uniqueProviders.forEach((providerData, providerName) => {
                const providerId = 'provider_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
                const newProvider = {
                    ...providerData,
                    id: providerId
                };
                newProviders.push(newProvider);
                providerIdMap.set(providerName, providerId);
            });

            // Sauvegarder tous les fournisseurs
            TariffManager.saveProviders(newProviders);

            // Mettre à jour les fournisseurId des forfaits
            const updatedTariffs = tariffs.map(tariff => {
                if (tariff.fournisseur && providerIdMap.has(tariff.fournisseur)) {
                    tariff.fournisseurId = providerIdMap.get(tariff.fournisseur);
                }
                return tariff;
            });
            TariffManager.save(updatedTariffs);

            Logger.info(`🏢 ${uniqueProviders.size} fournisseur(s) créé(s) depuis les forfaits importés`);
        }
    }

    // Vérifier et réparer les forfaits avec des fournisseurId invalides
    providers = TariffManager.loadProviders();
    const providerIds = new Set(providers.map(p => p.id));
    const tariffsToFix = tariffs.filter(t => t.fournisseurId && !providerIds.has(t.fournisseurId));

    if (tariffsToFix.length > 0) {
        Logger.warn(`⚠️ ${tariffsToFix.length} forfait(s) avec fournisseurId invalide détecté(s)`);

        // Créer les fournisseurs manquants
        const missingProviders = new Map();
        tariffsToFix.forEach(tariff => {
            if (tariff.fournisseur && !missingProviders.has(tariff.fournisseur)) {
                missingProviders.set(tariff.fournisseur, {
                    nom: tariff.fournisseur,
                    logo: tariff.logo || '⚡',
                    couleur: tariff.couleur || '#6b7280'
                });
            }
        });

        if (missingProviders.size > 0) {
            const newProviders = [...providers];
            const providerNameToId = new Map();

            missingProviders.forEach((providerData, providerName) => {
                const providerId = 'provider_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
                newProviders.push({
                    ...providerData,
                    id: providerId
                });
                providerNameToId.set(providerName, providerId);
            });

            TariffManager.saveProviders(newProviders);

            // Réparer les fournisseurId des forfaits
            const repairedTariffs = TariffManager.load().map(tariff => {
                if (tariff.fournisseur && providerNameToId.has(tariff.fournisseur) && !providerIds.has(tariff.fournisseurId)) {
                    tariff.fournisseurId = providerNameToId.get(tariff.fournisseur);
                }
                return tariff;
            });
            TariffManager.save(repairedTariffs);

            Logger.info(`✅ ${missingProviders.size} fournisseur(s) manquant(s) créé(s) et forfaits réparés`);
        }
    }

    // Ouvrir directement l'onglet Gestion des Forfaits
    showTab(0);

    // Initialiser l'affichage des heures pleines
    updateGlobalHPDisplay();

    // Initialiser le label de pondération (utilise dailyDataWeight mis à jour par updateGlobalHPDisplay)
    updateDailyWeightLabel(dailyDataWeight);
});

// === FONCTIONS DE TEST (développement uniquement) ===
if (Logger.enabled) {
    window.testApp = function() {
        Logger.info('✅ Application fonctionnelle');
        Logger.info('✅ consumptionData:', typeof consumptionData, `(${consumptionData.length} relevés)`);
        Logger.info('✅ showTab:', typeof showTab);
        Logger.info('✅ TariffManager:', typeof TariffManager);
        Logger.info('✅ localStorage disponible:', TariffManager.isLocalStorageAvailable());
        Logger.info('✅ calculateComparison:', typeof calculateComparison);
        Logger.info('✅ showProgressIndicator:', typeof showProgressIndicator);

        const tariffs = TariffManager.load();
        Logger.info('📦 Forfaits chargés:', tariffs.length);
        tariffs.forEach((t, i) => {
            Logger.info(`  ${i+1}. ${t.nom} (${t.type}) - Actif: ${TariffHelper.isActive(t)}`);
        });

        showSuccessMessage(`Test réussi ! ${consumptionData.length} relevés, ${tariffs.length} forfaits`);
    };

    window.testComparison = function() {
        Logger.info('🧪 Test de la comparaison');
        if (consumptionData.length === 0) {
            showErrorMessage('Chargez d\'abord un fichier de données !');
            return;
        }

        const tariffs = TariffManager.load();
        Logger.info('📦 Forfaits disponibles:', tariffs.map(t => `${t.nom} (actif: ${TariffHelper.isActive(t)})`));

        tariffs.forEach(t => t.actif = true);
        TariffManager.save(tariffs);
        calculateComparison();
    };

    window.testProgress = function() {
        Logger.info('🧪 Test de l\'indicateur de progression');
        showProgressIndicator();

        let progress = 0;
        const interval = setInterval(() => {
            progress++;
            updateProgressIndicator(progress, 5, `Test ${progress}`);

            if (progress >= 5) {
                clearInterval(interval);
                setTimeout(() => hideProgressIndicator(), 1000);
            }
        }, 1000);
    };
}

// Gestion des onglets
function showTab(index) {
    const tabs = document.querySelectorAll('.tab');
    const contents = document.querySelectorAll('.tab-content');

    tabs.forEach((tab, i) => {
        tab.classList.toggle('active', i === index);
    });

    contents.forEach((content, i) => {
        content.classList.toggle('active', i === index);
    });

    // Initialiser l'onglet Gestion Forfaits si nécessaire
    if (index === 0) { // Index 0 = Gestion Forfaits
        if (currentAdminTab === undefined) {
            currentAdminTab = 0;
        }
        showAdminTab(currentAdminTab);
    } else if (index === 1) { // Index 1 = Tableau Récap
        showRecapTable();
    }
}

// Gestion du fichier
document.getElementById('uploadArea').addEventListener('click', () => {
    document.getElementById('fileInput').click();
});

document.getElementById('uploadArea').addEventListener('dragover', (e) => {
    e.preventDefault();
    e.currentTarget.style.background = 'rgba(52, 152, 219, 0.2)';
});

document.getElementById('uploadArea').addEventListener('dragleave', (e) => {
    e.currentTarget.style.background = 'rgba(52, 152, 219, 0.05)';
});

document.getElementById('uploadArea').addEventListener('drop', (e) => {
    e.preventDefault();
    e.currentTarget.style.background = 'rgba(52, 152, 219, 0.05)';
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        handleFile(files[0]);
    }
});

document.getElementById('fileInput').addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleFile(e.target.files[0]);
    }
});

// Fonction pour charger automatiquement les forfaits depuis forfaits.json
async function loadTariffsFromFile() {
    try {
        const response = await fetch('forfaits.json');

        // Si le fichier n'existe pas, retourner false sans erreur
        if (!response.ok) {
            Logger.info('📁 Aucun fichier forfaits.json trouvé');
            return false;
        }

        const jsonData = await response.json();

        // Vérifier que c'est un tableau
        if (!Array.isArray(jsonData)) {
            Logger.warn('⚠️ forfaits.json doit contenir un tableau de forfaits');
            return false;
        }

        // Importer les forfaits
        let addedCount = 0;
        jsonData.forEach(tariff => {
            try {
                // Générer un ID unique si pas présent
                if (!tariff.id) {
                    tariff.id = 'tariff_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
                }

                const result = TariffManager.add(tariff);
                if (result) {
                    addedCount++;
                }
            } catch (error) {
                Logger.warn(`⚠️ Erreur lors de l'import du forfait ${tariff.nom}:`, error);
            }
        });

        if (addedCount > 0) {
            Logger.info(`✅ ${addedCount} forfait(s) importé(s) depuis forfaits.json`);
            return true;
        } else {
            Logger.warn('⚠️ Aucun forfait valide trouvé dans forfaits.json');
            return false;
        }

    } catch (error) {
        // Erreur silencieuse si le fichier n'existe pas
        Logger.info('📁 Aucun fichier forfaits.json disponible');
        return false;
    }
}

async function handleFile(file) {
    console.log('🚀 handleFile called with:', file.name);

    const fileInfo = document.getElementById('fileInfo');
    fileInfo.innerHTML = `Fichier chargé: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`;
    fileInfo.style.display = 'block';

    try {
        console.log('📖 Reading file...');
        const arrayBuffer = await file.arrayBuffer();
        console.log('✅ ArrayBuffer loaded:', arrayBuffer.byteLength, 'bytes');

        const workbook = XLSX.read(arrayBuffer);
        console.log('✅ Workbook loaded, sheets:', workbook.SheetNames);

        // Chercher la feuille de données (soit la première, soit "Export Consommation Quotidienne")
        let sheetName = workbook.SheetNames[0];
        if (workbook.SheetNames.includes('Export Consommation Quotidienne')) {
            sheetName = 'Export Consommation Quotidienne';
        }

        const worksheet = workbook.Sheets[sheetName];
        // IMPORTANT: Forcer XLSX à retourner des CHAÎNES pour les dates, pas des objets Date
        // cellDates: false empêche la conversion en Date objects
        // dateNF: format de date personnalisé pour garantir le format dd/mm/yyyy hh:mm:ss
        const data = XLSX.utils.sheet_to_json(worksheet, {
            cellDates: false,
            raw: false,
            header: 1 // Récupérer sous forme de tableau pour analyser la structure
        });

        // Détecter le type de fichier
        console.log('🔍 Detecting data format...');
        const isDailyData = detectDailyDataFormat(data);
        console.log('📊 Format detected:', isDailyData ? 'DAILY' : 'HOURLY');

        if (isDailyData) {
            console.log('📅 Processing as daily data...');

            // Afficher l'indicateur de données journalières
            const dailyDataInfo = document.getElementById('dailyDataInfo');
            if (dailyDataInfo) {
                dailyDataInfo.style.display = 'block';
            }

            // Stocker les données brutes et le flag
            rawDailyData = data;
            isDailyDataFile = true;

            // Convertir les données journalières en horaires
            console.log('🔄 Converting daily to hourly...');
            consumptionData = convertDailyToHourlyData(data);
            console.log('✅ Conversion done, consumptionData.length =', consumptionData.length);

            fileInfo.innerHTML += `<br><span style="color: var(--info); font-weight: 600;">📅 Données journalières détectées - Conversion automatique avec prorata appliquée</span>`;
        } else {
            // Réinitialiser les données journalières
            rawDailyData = null;
            isDailyDataFile = false;
            console.log('⏰ Processing as hourly data...');
            // Masquer l'indicateur de données journalières
            const dailyDataInfo = document.getElementById('dailyDataInfo');
            if (dailyDataInfo) {
                dailyDataInfo.style.display = 'none';
            }

            // Format horaire standard - reconvertir en JSON avec les en-têtes
            const dataWithHeaders = XLSX.utils.sheet_to_json(worksheet, {
                cellDates: false,
                raw: false
            });

            consumptionData = parseHourlyData(dataWithHeaders);
            console.log('✅ Hourly parsing done, consumptionData.length =', consumptionData.length);
        }

        // Afficher les statistiques (code commun pour les deux formats)
        console.log('📊 Displaying stats for', consumptionData.length, 'records...');
        displayConsumptionStats(consumptionData, fileInfo);
        console.log('✅ File processing complete!');

    } catch (error) {
        console.error('❌ ERROR in handleFile:', error);
        fileInfo.innerHTML = `ERREUR lors du traitement: ${error.message}`;
    }
}

// Détecter si le fichier contient des données journalières ou horaires
function detectDailyDataFormat(data) {
    // Chercher la ligne d'en-tête
    for (let i = 0; i < Math.min(30, data.length); i++) {
        const row = data[i];
        if (!row || row.length < 2) continue;

        // Vérifier si on a des colonnes ressemblant à des données journalières
        const hasDateColumn = row.some(cell =>
            cell && typeof cell === 'string' &&
            (cell.toLowerCase().includes('date') || cell.match(/^\d{2}\/\d{2}\/\d{4}$/))
        );

        // Si pas de colonne "Date début" ou "Date fin", c'est probablement journalier
        const hasDateDebut = row.some(cell =>
            cell && typeof cell === 'string' && cell.toLowerCase().includes('date début')
        );
        const hasDateFin = row.some(cell =>
            cell && typeof cell === 'string' && cell.toLowerCase().includes('date fin')
        );

        if (hasDateColumn && !hasDateDebut && !hasDateFin) {
            return true;
        }
    }

    // Vérifier si les données ressemblent à du journalier (pas d'heure dans les dates)
    for (let i = 0; i < Math.min(data.length, 30); i++) {
        const row = data[i];
        if (row && row.length >= 2) {
            const cell = row[1];
            if (cell && typeof cell === 'string' && cell.match(/^\d{2}\/\d{2}\/\d{4}$/)) {
                return true;
            }
        }
    }

    return false;
}

// Parser les données horaires (format original)
function parseHourlyData(data) {

        return data.map(row => {
            const dateDebut = parseDate(row['Date début'] || row['Date debut']);
            const dateFin = parseDate(row['Date fin']);
            const puissance = parseFloat((row['Valeur (kW)'] || row['Valeur (kW)']).toString().replace(',', '.'));

            // Calcul de la durée en heures
            const dureeMs = dateFin - dateDebut;
            const dureeHeures = dureeMs / (1000 * 60 * 60);

            // Calcul de la consommation en kWh
            const consommation = puissance * dureeHeures;

            return {
                dateDebut,
                dateFin,
                puissance,
                dureeHeures,
                consommation
            };
        }).filter(row => !isNaN(row.consommation) && row.consommation > 0);
}

// Convertir les données journalières en données horaires avec prorata
function convertDailyToHourlyData(data) {
    const result = [];

    Logger.info(`🔍 Analyse du fichier journalier : ${data.length} lignes`);

    // Trouver la ligne de début des données (après les en-têtes)
    let startRow = -1;
    let dateColumn = -1;

    for (let i = 0; i < Math.min(30, data.length); i++) {
        const row = data[i];
        if (!row) continue;

        // Chercher la date dans toutes les colonnes (0, 1, 2...)
        for (let col = 0; col < Math.min(5, row.length); col++) {
            if (row[col]) {
                const cellStr = row[col].toString().trim();
                // La date doit être SEULE dans la cellule (pas de texte avant/après)
                if (cellStr.match(/^\d{2}\/\d{2}\/\d{4}$/)) {
                    // Vérifier que la colonne suivante contient un nombre (consommation)
                    const consoStr = row[col + 1];
                    if (consoStr !== undefined && consoStr !== null && consoStr !== '') {
                        const consoValue = consoStr.toString().trim();
                        // La consommation doit être un nombre seul (pas de texte)
                        if (consoValue.match(/^\d+([.,]\d+)?$/)) {
                            const conso = parseFloat(consoValue.replace(',', '.'));
                            if (!isNaN(conso) && conso >= 0) {
                                // Vérifier qu'il y a au moins 2 lignes consécutives avec le même format
                                // pour éviter de prendre une ligne d'en-tête
                                let isRealData = false;
                                const nextRow = data[i + 1];
                                if (nextRow && nextRow[col]) {
                                    const nextCellStr = nextRow[col].toString().trim();
                                    if (nextCellStr.match(/^\d{2}\/\d{2}\/\d{4}$/)) {
                                        const nextConsoStr = nextRow[col + 1];
                                        if (nextConsoStr) {
                                            const nextConsoValue = nextConsoStr.toString().trim();
                                            if (nextConsoValue.match(/^\d+([.,]\d+)?$/)) {
                                                const nextConso = parseFloat(nextConsoValue.replace(',', '.'));
                                                if (!isNaN(nextConso) && nextConso >= 0) {
                                                    // Vérifier qu'il n'y a pas de texte dans les colonnes précédentes
                                                    // (pour éviter les lignes comme "Date de début : 01/01/2025")
                                                    let hasTextBefore = false;
                                                    for (let prevCol = 0; prevCol < col; prevCol++) {
                                                        if (row[prevCol] && row[prevCol].toString().trim().length > 0) {
                                                            hasTextBefore = true;
                                                            break;
                                                        }
                                                    }
                                                    if (!hasTextBefore) {
                                                        isRealData = true;
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }

                                if (isRealData) {
                                    startRow = i;
                                    dateColumn = col;
                                    Logger.info(`✅ Ligne de début trouvée: ${startRow}, colonne date: ${dateColumn} (${cellStr})`);
                                    break;
                                }
                            }
                        }
                    }
                }
            }
        }
        if (startRow !== -1) break;
    }

    if (startRow === -1) {
        Logger.error('❌ Impossible de trouver le début des données dans le fichier');
        Logger.info('Premières lignes du fichier:', data.slice(0, 20));
        return [];
    }

    Logger.info(`📅 Données journalières commencent à la ligne ${startRow + 1}`);


    // Récupérer les périodes HC configurées
    const hcPeriods = getGlobalHCPeriods();
    Logger.info(`🌙 Périodes HC configurées: ${hcPeriods.length > 0 ? hcPeriods.join(', ') : 'AUCUNE'}`);

    if (hcPeriods.length === 0) {
        Logger.warn('⚠️ Aucune période HC configurée, utilisation des valeurs par défaut: 00:00-06:00, 22:00-00:00');
        hcPeriods.push('00:00-06:00', '22:00-00:00');
    }

    // Calculer le nombre d'heures HC et HP par jour selon la configuration
    const { hcHours, hpHours } = calculateHCHPHours(hcPeriods);
    Logger.info(`⏰ Distribution: ${hcHours}h HC / ${hpHours}h HP (pondération: ${dailyDataWeight}%)`);

    // Traiter chaque jour
    let processedDays = 0;
    let skippedRows = 0;
    for (let i = startRow; i < data.length; i++) {
        const row = data[i];
        if (!row || row.length < (dateColumn + 2)) {
            skippedRows++;
            continue;
        }

        const dateStr = row[dateColumn] ? row[dateColumn].toString() : null;
        const consommationStr = row[dateColumn + 1];

        if (!dateStr || !consommationStr) {
            skippedRows++;
            continue;
        }
        if (!dateStr.match(/^\d{2}\/\d{2}\/\d{4}$/)) {
            skippedRows++;
            continue;
        }

        const consommation = parseFloat(consommationStr.toString().replace(',', '.'));
        if (isNaN(consommation) || consommation <= 0) {
            skippedRows++;
            continue;
        }

        processedDays++;

        // Parser la date
        const [day, month, year] = dateStr.split('/').map(Number);
        const date = new Date(year, month - 1, day);

        // Calculer la répartition HC/HP avec pondération
        const { hcConsommation, hpConsommation } = calculateWeightedDistribution(
            consommation, hcHours, hpHours, dailyDataWeight
        );

        // Créer des entrées horaires fictives pour chaque période HC et HP
        createHourlyEntriesForDay(date, hcConsommation, hpConsommation, hcPeriods, result);

        // Log pour les premiers jours
        if (processedDays <= 3) {
            Logger.info(`  Jour ${processedDays}: ${dateStr} = ${consommation} kWh → ${hcConsommation.toFixed(2)} kWh HC + ${hpConsommation.toFixed(2)} kWh HP`);
        }
    }

    Logger.info(`✅ ${processedDays} jours traités, ${skippedRows} lignes sautées → ${result.length} entrées horaires créées`);

    // Afficher un échantillon des résultats
    if (result.length > 0) {
        Logger.info(`📊 Échantillon des entrées créées:`);
        Logger.info(`  Premier: ${result[0].dateDebut.toLocaleString('fr-FR')} - ${result[0].consommation.toFixed(4)} kWh`);
        Logger.info(`  Dernier: ${result[result.length - 1].dateDebut.toLocaleString('fr-FR')} - ${result[result.length - 1].consommation.toFixed(4)} kWh`);
    }

    return result;
}

// Calculer le nombre d'heures HC et HP par jour
function calculateHCHPHours(hcPeriods) {
    const minutesInDay = 1440;
    const isHC = new Array(minutesInDay).fill(false);

    // Marquer toutes les minutes HC
    hcPeriods.forEach(period => {
        const [start, end] = period.split('-');
        const [startH, startM] = start.split(':').map(Number);
        const [endH, endM] = end.split(':').map(Number);

        const startMinute = startH * 60 + startM;
        let endMinute = endH * 60 + endM;

        if (endMinute === 0 && end === '00:00') {
            endMinute = 1440;
        }

        if (startMinute < endMinute) {
            for (let i = startMinute; i < endMinute; i++) {
                isHC[i] = true;
            }
        } else {
            for (let i = startMinute; i < minutesInDay; i++) {
                isHC[i] = true;
            }
            for (let i = 0; i < endMinute; i++) {
                isHC[i] = true;
            }
        }
    });

    const hcMinutes = isHC.filter(x => x).length;
    const hpMinutes = minutesInDay - hcMinutes;

    return {
        hcHours: hcMinutes / 60,
        hpHours: hpMinutes / 60
    };
}

// Calculer la distribution pondérée entre HC et HP
function calculateWeightedDistribution(totalConsommation, hcHours, hpHours, hcPercentage) {
    // hcPercentage représente directement le % de consommation alloué aux HC (0-100)
    // Exemple: hcPercentage=33.3 signifie 33.3% de la conso en HC, 66.7% en HP

    const hcRatio = hcPercentage / 100;
    const hpRatio = 1 - hcRatio;

    return {
        hcConsommation: totalConsommation * hcRatio,
        hpConsommation: totalConsommation * hpRatio
    };
}

// Créer des entrées horaires pour un jour donné
function createHourlyEntriesForDay(date, hcConsommation, hpConsommation, hcPeriods, result) {
    // Créer une entrée pour chaque heure de la journée
    for (let hour = 0; hour < 24; hour++) {
        const dateDebut = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, 0, 0);
        const dateFin = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour + 1, 0, 0);

        // Déterminer si cette heure est en HC ou HP
        const isHCHour = isHourInHCPeriods(hour, hcPeriods);

        // Calculer la consommation pour cette heure
        // On divise la consommation totale HC ou HP par le nombre d'heures correspondantes
        let consommation;
        if (isHCHour) {
            const { hcHours } = calculateHCHPHours(hcPeriods);
            consommation = hcHours > 0 ? hcConsommation / hcHours : 0;
        } else {
            const { hpHours } = calculateHCHPHours(hcPeriods);
            consommation = hpHours > 0 ? hpConsommation / hpHours : 0;
        }

        if (consommation > 0) {
            result.push({
                dateDebut,
                dateFin,
                puissance: consommation, // Pour compatibilité
                dureeHeures: 1,
                consommation
            });
        }
    }
}

// Vérifier si une heure donnée est dans les périodes HC
function isHourInHCPeriods(hour, hcPeriods) {
    for (const period of hcPeriods) {
        const [start, end] = period.split('-');
        const [startH] = start.split(':').map(Number);
        let [endH] = end.split(':').map(Number);

        // Gérer le cas 00:00 = fin de journée
        if (endH === 0 && end === '00:00') {
            endH = 24;
        }

        if (startH < endH) {
            // Période normale dans la même journée
            if (hour >= startH && hour < endH) {
                return true;
            }
        } else {
            // Période qui traverse minuit
            if (hour >= startH || hour < endH) {
                return true;
            }
        }
    }
    return false;
}

// Afficher les statistiques de consommation
function displayConsumptionStats(data, fileInfo) {
    console.log('📊 displayConsumptionStats called with', data.length, 'records');

    // Calculer les statistiques
    if (data.length > 0) {
        console.log('✅ Data length > 0, computing stats...');
            // Consommation totale
            const totalConso = data.reduce((sum, row) => sum + row.consommation, 0);

            // Dates uniques (jours)
            const uniqueDays = new Set();
            const uniqueMonths = new Set();
            let minDate = data[0].dateDebut;
            let maxDate = data[0].dateDebut; // Utiliser dateDebut au lieu de dateFin

            data.forEach(row => {
                const dateStr = row.dateDebut.toISOString().split('T')[0]; // YYYY-MM-DD
                uniqueDays.add(dateStr);

                const monthStr = `${row.dateDebut.getFullYear()}-${String(row.dateDebut.getMonth() + 1).padStart(2, '0')}`;
                uniqueMonths.add(monthStr);

                if (row.dateDebut < minDate) minDate = row.dateDebut;
                if (row.dateDebut > maxDate) maxDate = row.dateDebut; // Comparer dateDebut, pas dateFin
            });

            const nbJours = uniqueDays.size;
            const nbMois = uniqueMonths.size;
            const consoMoyenneJour = totalConso / nbJours;

            // Calculer les statistiques HC/HP
            const hcHpStats = calculateHCHPStats(data);

            // Formater les dates
            const dateDebut = `${minDate.getDate().toString().padStart(2, '0')}/${(minDate.getMonth() + 1).toString().padStart(2, '0')}/${minDate.getFullYear()}`;
            const dateFin = `${maxDate.getDate().toString().padStart(2, '0')}/${(maxDate.getMonth() + 1).toString().padStart(2, '0')}/${maxDate.getFullYear()}`;

            fileInfo.innerHTML += `<br><strong>✅ ${data.length} relevés traités</strong>`;
            fileInfo.innerHTML += `<br>📅 Période : du ${dateDebut} au ${dateFin} (soit ${nbJours} jour(s) sur ${nbMois} mois)`;
            fileInfo.innerHTML += `<br>⚡ Consommation totale : ${totalConso.toFixed(2)} kWh (${consoMoyenneJour.toFixed(2)} kWh par jour de moyenne)`;

            // Afficher les statistiques HC/HP
            const hcHpTitle = isDailyDataFile
                ? `<strong>🌙 Répartition Heures Creuses / Heures Pleines (avec pondération ${dailyDataWeight}%) :</strong>`
                : `<strong>🌙 Répartition Heures Creuses / Heures Pleines (22h-6h / 6h-22h) :</strong>`;

            fileInfo.innerHTML += `<br><br>${hcHpTitle}`;
            fileInfo.innerHTML += `<br>&nbsp;&nbsp;🌙 HC : ${hcHpStats.totalHC.toFixed(2)} kWh (${hcHpStats.percentHC.toFixed(1)}%) - Moyenne : ${hcHpStats.avgHCPerDay.toFixed(2)} kWh/jour`;
            fileInfo.innerHTML += `<br>&nbsp;&nbsp;☀️ HP : ${hcHpStats.totalHP.toFixed(2)} kWh (${hcHpStats.percentHP.toFixed(1)}%) - Moyenne : ${hcHpStats.avgHPPerDay.toFixed(2)} kWh/jour`;
            fileInfo.innerHTML += `<br>&nbsp;&nbsp;📊 Semaine : ${hcHpStats.weekdayHC.toFixed(2)} kWh HC / ${hcHpStats.weekdayHP.toFixed(2)} kWh HP`;
            fileInfo.innerHTML += `<br>&nbsp;&nbsp;🎉 Week-end : ${hcHpStats.weekendHC.toFixed(2)} kWh HC / ${hcHpStats.weekendHP.toFixed(2)} kWh HP`;

            if (isDailyDataFile) {
                fileInfo.innerHTML += `<br>&nbsp;&nbsp;<span style="color: var(--warning); font-size: 12px; font-style: italic;">⚖️ Répartition calculée avec prorata de ${dailyDataWeight}% - Ajustez le curseur ci-dessus pour modifier</span>`;
            }

            fileInfo.innerHTML += `<br>&nbsp;&nbsp;<button onclick="showHourlyConsumptionChart()" style="background: var(--info); color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-size: 13px; font-weight: 600; margin-top: 10px;">📊 Voir la répartition par heure</button>`;

            // Vérification de la qualité des données
            const qualityReport = verifyDataQuality(data, minDate, maxDate);
            fileInfo.innerHTML += `<br><br><strong>🔍 Vérification de la qualité :</strong>`;
            fileInfo.innerHTML += qualityReport.html;
        } else {
            console.warn('⚠️ Data length is 0');
            fileInfo.innerHTML += `<br>OK - ${data.length} relevés traités`;
        }

    console.log('✅ displayConsumptionStats complete');
}

// Fonction pour calculer les statistiques HC/HP
function calculateHCHPStats(data) {
    let totalHC = 0;
    let totalHP = 0;
    let weekdayHC = 0;
    let weekdayHP = 0;
    let weekendHC = 0;
    let weekendHP = 0;

    const dailyStats = {}; // Pour calculer les moyennes par jour

    data.forEach(row => {
        const hour = row.dateDebut.getHours();
        const isHC = (hour >= 22 || hour < 6); // HC par défaut : 22h-6h
        const dayOfWeek = row.dateDebut.getDay(); // 0 = dimanche, 6 = samedi
        const isWeekend = (dayOfWeek === 0 || dayOfWeek === 6);
        const dateKey = getLocalDateKey(row.dateDebut);

        if (!dailyStats[dateKey]) {
            dailyStats[dateKey] = { hc: 0, hp: 0, isWeekend };
        }

        if (isHC) {
            totalHC += row.consommation;
            dailyStats[dateKey].hc += row.consommation;
            if (isWeekend) {
                weekendHC += row.consommation;
            } else {
                weekdayHC += row.consommation;
            }
        } else {
            totalHP += row.consommation;
            dailyStats[dateKey].hp += row.consommation;
            if (isWeekend) {
                weekendHP += row.consommation;
            } else {
                weekdayHP += row.consommation;
            }
        }
    });

    const total = totalHC + totalHP;
    const nbDays = Object.keys(dailyStats).length;

    return {
        totalHC,
        totalHP,
        percentHC: total > 0 ? (totalHC / total) * 100 : 0,
        percentHP: total > 0 ? (totalHP / total) * 100 : 0,
        avgHCPerDay: nbDays > 0 ? totalHC / nbDays : 0,
        avgHPPerDay: nbDays > 0 ? totalHP / nbDays : 0,
        weekdayHC,
        weekdayHP,
        weekendHC,
        weekendHP
    };
}

// Fonction helper pour obtenir la clé du jour en heure locale (pas UTC)
function getLocalDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// Fonction pour détecter les jours de changement d'heure en France/Europe
function isDaylightSavingChangeDay(date) {
    const year = date.getFullYear();
    const month = date.getMonth(); // 0-indexed
    const day = date.getDate();
    const dayOfWeek = date.getDay(); // 0 = dimanche

    // Changement d'heure uniquement en mars (été) et octobre (hiver)
    if (month !== 2 && month !== 9) return null; // 2 = mars, 9 = octobre

    // Doit être un dimanche
    if (dayOfWeek !== 0) return null;

    // Trouver le dernier dimanche du mois
    const lastDayOfMonth = new Date(year, month + 1, 0).getDate();
    const lastSunday = lastDayOfMonth - new Date(year, month, lastDayOfMonth).getDay();

    if (day === lastSunday) {
        return month === 2 ? 'summer' : 'winter'; // mars = été, octobre = hiver
    }

    return null;
}

function verifyDataQuality(data, minDate, maxDate) {
    const issues = [];
    const warnings = [];
    let allGood = true;

    // 1. Vérifier les doublons (même date de début)
    const dateDebutMap = new Map();
    data.forEach((row, index) => {
        const key = row.dateDebut.getTime();
        if (dateDebutMap.has(key)) {
            dateDebutMap.get(key).push(index);
        } else {
            dateDebutMap.set(key, [index]);
        }
    });

    const duplicates = Array.from(dateDebutMap.entries()).filter(([_, indices]) => indices.length > 1);
    if (duplicates.length > 0) {
        issues.push(`❌ ${duplicates.length} doublons détectés (même date de début)`);
        allGood = false;
    }

    // 2. Vérifier les jours manquants entre début et fin
    const uniqueDays = new Set();
    data.forEach(row => {
        const dateStr = getLocalDateKey(row.dateDebut);
        uniqueDays.add(dateStr);
    });

    // Identifier précisément les jours manquants
    const missingDaysList = [];
    const startDate = new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate());
    const endDate = new Date(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate());

    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
        const dateStr = getLocalDateKey(d);
        if (!uniqueDays.has(dateStr)) {
            const dateFormatted = `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`;
            missingDaysList.push(dateFormatted);
        }
    }

    if (missingDaysList.length > 0) {
        let message = `⚠️ ${missingDaysList.length} jour(s) manquant(s) : `;
        if (missingDaysList.length <= 10) {
            message += missingDaysList.join(', ');
        } else {
            message += missingDaysList.slice(0, 10).join(', ') + ` et ${missingDaysList.length - 10} autre(s)`;
        }
        warnings.push(message);
        allGood = false;
    }

    // 3. Vérifier la couverture de 24h pour chaque jour avec détails des heures
    const daysCoverage = new Map();
    const daysHourlyData = new Map();

    data.forEach(row => {
        const dateStr = getLocalDateKey(row.dateDebut);

        // Accumuler les heures totales
        if (!daysCoverage.has(dateStr)) {
            daysCoverage.set(dateStr, 0);
            daysHourlyData.set(dateStr, []);
        }
        daysCoverage.set(dateStr, daysCoverage.get(dateStr) + row.dureeHeures);

        // Stocker les plages horaires
        daysHourlyData.get(dateStr).push({
            debut: row.dateDebut,
            fin: row.dateFin
        });
    });

    let daysWithIncompleteData = 0;
    const incompleteDaysDetails = [];

    daysCoverage.forEach((hours, dateStr) => {
        const date = new Date(dateStr);
        const dstChange = isDaylightSavingChangeDay(date);

        // Tolérance normale : 24h ± 30min
        const isNormalDay = hours >= 23.5 && hours <= 24.5;

        // Changement d'heure : toujours afficher mais avec message informatif
        const isDSTDay = (dstChange === 'winter' && hours >= 24.5 && hours <= 25.5) ||
                        (dstChange === 'summer' && hours >= 22.5 && hours <= 23.5);

        if (!isNormalDay) {
            daysWithIncompleteData++;
            if (incompleteDaysDetails.length < 5) { // Augmenter à 5 pour inclure les changements d'heure
                const date = new Date(dateStr);
                const dateFormatted = `${date.getDate().toString().padStart(2, '0')}/${(date.getMonth() + 1).toString().padStart(2, '0')}/${date.getFullYear()}`;

                // Analyser les plages horaires couvertes
                const ranges = daysHourlyData.get(dateStr).sort((a, b) => a.debut - b.debut);

                // Trouver la première et dernière heure couverte
                if (ranges.length > 0) {
                    const firstHour = ranges[0].debut.getHours();
                    const firstMin = ranges[0].debut.getMinutes();
                    const lastRange = ranges[ranges.length - 1];

                    // Vérifier si la fin est le jour suivant (normal pour fin de journée)
                    const isNextDay = getLocalDateKey(ranges[0].debut) !== getLocalDateKey(lastRange.fin);

                    let lastHour = lastRange.fin.getHours();
                    let lastMin = lastRange.fin.getMinutes();

                    // Si c'est 00:00 du jour suivant, c'est équivalent à 24:00 (fin de journée complète)
                    if (isNextDay && lastHour === 0 && lastMin === 0) {
                        lastHour = 24;
                        lastMin = 0;
                    }

                    const startTime = `${firstHour.toString().padStart(2, '0')}:${firstMin.toString().padStart(2, '0')}`;
                    let endTime;
                    if (lastHour === 24) {
                        endTime = '00:00 (lendemain)';
                    } else {
                        endTime = `${lastHour.toString().padStart(2, '0')}:${lastMin.toString().padStart(2, '0')}`;
                    }

                    // Déterminer ce qui manque
                    let missing = '';
                    if (firstHour > 0 || firstMin > 0) {
                        missing = `Manque début: 00:00 à ${firstHour.toString().padStart(2, '0')}:${firstMin.toString().padStart(2, '0')}`;
                    }
                    if (lastHour < 24 || (lastHour === 24 && lastMin > 0)) {
                        if (lastHour < 23 || (lastHour === 23 && lastMin < 59)) {
                            if (missing) missing += ', ';
                            const actualEndTime = `${lastRange.fin.getHours().toString().padStart(2, '0')}:${lastRange.fin.getMinutes().toString().padStart(2, '0')}`;
                            missing += `Manque fin: ${actualEndTime} à 23:59`;
                        }
                    }
                    if (!missing) {
                        // Vérifier si c'est un changement d'heure
                        if (dstChange === 'winter' && hours >= 24.5 && hours <= 25.5) {
                            missing = '✅ Changement d\'heure (hiver) - 25h normales';
                        } else if (dstChange === 'summer' && hours >= 22.5 && hours <= 23.5) {
                            missing = '✅ Changement d\'heure (été) - 23h normales';
                        } else if (hours >= 24.5 && hours <= 25.5) {
                            missing = '⚠️ 25h détectées (pas de changement d\'heure prévu)';
                        } else if (hours >= 22.5 && hours <= 23.5) {
                            missing = '⚠️ 23h détectées (pas de changement d\'heure prévu)';
                        } else {
                            missing = 'Trous dans la journée';
                        }
                    }

                    incompleteDaysDetails.push(`${dateFormatted} (${hours.toFixed(2)}h) - Couvert: ${startTime} à ${endTime} - ${missing}`);
                }
            }
        }
    });

    if (daysWithIncompleteData > 0) {
        let message = `ℹ️ ${daysWithIncompleteData} jour(s) avec données ≠24h`;
        if (incompleteDaysDetails.length > 0) {
            // Afficher chaque jour sur une ligne séparée pour plus de clarté
            warnings.push(message);
            incompleteDaysDetails.forEach(detail => {
                // Colorer différemment selon si c'est un changement d'heure ou une vraie erreur
                if (detail.includes('✅ Changement')) {
                    warnings.push(`&nbsp;&nbsp;&nbsp;&nbsp;<span style="color: var(--info);">→ ${detail}</span>`);
                } else {
                    warnings.push(`&nbsp;&nbsp;&nbsp;&nbsp;→ ${detail}`);
                }
            });
            if (daysWithIncompleteData > 5) {
                warnings.push(`&nbsp;&nbsp;&nbsp;&nbsp;... et ${daysWithIncompleteData - 5} autre(s) jour(s)`);
            }
        } else {
            warnings.push(message);
        }
        // Ne pas marquer comme "pas OK" si ce sont uniquement des changements d'heure
        const hasRealIssues = incompleteDaysDetails.some(detail => !detail.includes('✅ Changement'));
        if (hasRealIssues) {
            allGood = false;
        }
    }

    // 4. Vérifier la continuité (pas de trous dans la journée)
    const sortedData = [...data].sort((a, b) => a.dateDebut - b.dateDebut);
    let discontinuities = 0;
    const discontinuityExamples = [];

    for (let i = 0; i < sortedData.length - 1; i++) {
        const current = sortedData[i];
        const next = sortedData[i + 1];

        // Vérifier si la fin de current correspond au début de next
        const gap = (next.dateDebut - current.dateFin) / (1000 * 60); // Gap en minutes

        // Tolérance de 2 minutes
        if (Math.abs(gap) > 2) {
            discontinuities++;
            if (discontinuityExamples.length < 3) {
                const dateFormatted = current.dateFin.toLocaleString('fr-FR');
                discontinuityExamples.push(`${dateFormatted} (${gap.toFixed(0)} min)`);
            }
        }
    }

    if (discontinuities > 0) {
        let message = `⚠️ ${discontinuities} discontinuité(s) détectée(s)`;
        if (discontinuityExamples.length > 0) {
            message += ` - Ex: ${discontinuityExamples.join(', ')}`;
            if (discontinuities > 3) {
                message += ` et ${discontinuities - 3} autre(s)`;
            }
        }
        warnings.push(message);
        allGood = false;
    }

    // Construire le HTML de rapport
    let html = '';
    if (allGood) {
        html += `<br><span style="color: var(--success);">✅ Aucun problème détecté</span>`;
        html += `<br><span style="color: var(--success);">✅ Continuité parfaite des données</span>`;
        html += `<br><span style="color: var(--success);">✅ Tous les jours complets (24h)</span>`;
        html += `<br><span style="color: var(--success);">✅ Aucun doublon</span>`;
    } else {
        if (issues.length > 0) {
            issues.forEach(issue => {
                html += `<br><span style="color: var(--danger); font-weight: 600;">${issue}</span>`;
            });
        }
        if (warnings.length > 0) {
            warnings.forEach(warning => {
                html += `<br><span style="color: var(--warning);">${warning}</span>`;
            });
        }
    }

    return {
        html,
        allGood,
        issues,
        warnings,
        stats: {
            duplicates: duplicates.length,
            missingDays: missingDaysList.length,
            daysWithIncompleteData,
            discontinuities
        }
    };
}

function parseDate(dateStr) {
    if (!dateStr) return null;

    // Si c'est déjà un objet Date (retourné par XLSX), le convertir en heure locale
    if (dateStr instanceof Date) {
        const utcDate = dateStr;
        return new Date(
            utcDate.getUTCFullYear(),
            utcDate.getUTCMonth(),
            utcDate.getUTCDate(),
            utcDate.getUTCHours(),
            utcDate.getUTCMinutes(),
            utcDate.getUTCSeconds()
        );
    }

    // Sinon, parser la chaîne de caractères
    const parts = dateStr.toString().split(' ');
    const datePart = parts[0];
    const timePart = parts[1] || '00:00:00';

    const [day, month, year] = datePart.split('/');
    const [hour, minute, second] = timePart.split(':');

    return new Date(parseInt(year), parseInt(month) - 1, parseInt(day),
                  parseInt(hour), parseInt(minute), parseInt(second) || 0);
}

// Fonction pour afficher le graphique de consommation par heure
function showHourlyConsumptionChart() {
    if (!consumptionData || consumptionData.length === 0) {
        alert('Aucune donnée de consommation disponible');
        return;
    }

    // Calculer la consommation par heure
    const hourlyStats = calculateHourlyStats(consumptionData);

    // Créer le modal
    const modal = document.createElement('div');
    modal.id = 'hourlyChartModal';
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
        padding: 20px;
    `;

    modal.innerHTML = `
        <div style="background: var(--bg-primary); border-radius: 12px; max-width: 1200px; width: 100%; max-height: 90vh; overflow-y: auto; padding: 30px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                <h2 style="margin: 0; color: var(--text-primary);">📊 Répartition de la consommation par heure</h2>
                <button onclick="closeHourlyChartModal()" style="background: var(--danger); color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer; font-weight: 600;">✕ Fermer</button>
            </div>

            <div style="margin-bottom: 30px;">
                <h3 style="color: var(--text-primary); border-bottom: 2px solid var(--border-color); padding-bottom: 10px;">📅 Toutes les données</h3>
                <div id="chartTotal" style="margin-top: 20px;"></div>
            </div>

            <div style="margin-bottom: 30px;">
                <h3 style="color: var(--text-primary); border-bottom: 2px solid var(--border-color); padding-bottom: 10px;">📊 Semaine (Lundi-Vendredi)</h3>
                <div id="chartWeekday" style="margin-top: 20px;"></div>
            </div>

            <div style="margin-bottom: 30px;">
                <h3 style="color: var(--text-primary); border-bottom: 2px solid var(--border-color); padding-bottom: 10px;">🎉 Week-end (Samedi-Dimanche)</h3>
                <div id="chartWeekend" style="margin-top: 20px;"></div>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    // Générer les graphiques
    createHourlyChart(hourlyStats.total, 'chartTotal', 'Total');
    createHourlyChart(hourlyStats.weekday, 'chartWeekday', 'Semaine');
    createHourlyChart(hourlyStats.weekend, 'chartWeekend', 'Week-end');

    // Fermer en cliquant sur le fond
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeHourlyChartModal();
        }
    });
}

function closeHourlyChartModal() {
    const modal = document.getElementById('hourlyChartModal');
    if (modal) {
        modal.remove();
    }
}

// Fonction pour calculer les statistiques par heure
function calculateHourlyStats(data) {
    const total = Array(24).fill(0);
    const weekday = Array(24).fill(0);
    const weekend = Array(24).fill(0);

    data.forEach(row => {
        const hour = row.dateDebut.getHours();
        const dayOfWeek = row.dateDebut.getDay();
        const isWeekend = (dayOfWeek === 0 || dayOfWeek === 6);

        total[hour] += row.consommation;
        if (isWeekend) {
            weekend[hour] += row.consommation;
        } else {
            weekday[hour] += row.consommation;
        }
    });

    return { total, weekday, weekend };
}

// Fonction pour créer un graphique horizontal de consommation par heure
function createHourlyChart(hourlyData, containerId, label) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const maxValue = Math.max(...hourlyData);
    if (maxValue === 0) {
        container.innerHTML = '<p style="color: var(--text-secondary); text-align: center;">Aucune donnée disponible</p>';
        return;
    }

    let html = '<div style="display: flex; flex-direction: column; gap: 4px;">';

    for (let hour = 0; hour < 24; hour++) {
        const value = hourlyData[hour];
        const percentage = (value / maxValue) * 100;
        const isHC = (hour >= 22 || hour < 6);
        const barColor = isHC ? 'var(--info)' : 'var(--warning)';

        html += `
            <div style="display: flex; align-items: center; gap: 10px;">
                <div style="width: 50px; text-align: right; font-size: 13px; color: var(--text-secondary); font-weight: 600;">
                    ${String(hour).padStart(2, '0')}h
                </div>
                <div style="flex: 1; background: var(--gray-100); border-radius: 4px; height: 24px; position: relative; overflow: hidden;">
                    <div style="background: ${barColor}; height: 100%; width: ${percentage}%; transition: width 0.3s ease; border-radius: 4px;"></div>
                </div>
                <div style="width: 100px; text-align: right; font-size: 13px; color: var(--text-primary); font-weight: 600;">
                    ${value.toFixed(2)} kWh
                </div>
            </div>
        `;
    }

    html += '</div>';
    container.innerHTML = html;
}

// Les fonctions sont maintenant dans tempo-utils.js et time-periods.js

// === FONCTIONS POUR LA GESTION DES PLAGES HC/HP GLOBALES ===

// Ajouter une nouvelle période HC globale
function addGlobalHCPeriod() {
    globalHCPeriodCount++;
    const container = document.getElementById('globalHCPeriods');

    const newPeriod = document.createElement('div');
    newPeriod.className = 'controls global-hc-period';
    newPeriod.dataset.period = globalHCPeriodCount - 1;

    newPeriod.innerHTML = `
        <div class="control-group">
            <label>Période HC ${globalHCPeriodCount} - Début</label>
            <input type="time" id="globalHCStart${globalHCPeriodCount}" value="12:00" onchange="updateGlobalHPDisplay()">
        </div>
        <div class="control-group">
            <label>Période HC ${globalHCPeriodCount} - Fin</label>
            <input type="time" id="globalHCEnd${globalHCPeriodCount}" value="14:00" onchange="updateGlobalHPDisplay()">
        </div>
        <div class="control-group">
            <label>&nbsp;</label>
            <button type="button" onclick="resetGlobalHCPeriod(${globalHCPeriodCount - 1})" style="background: #3b82f6; color: white; border: none; padding: 0.5rem 1rem; border-radius: 6px; cursor: pointer; font-weight: 600;">
                🔄 Réinitialiser
            </button>
        </div>
        <div class="control-group">
            <label>&nbsp;</label>
            <button type="button" onclick="removeGlobalHCPeriod(${globalHCPeriodCount - 1})" style="background: #ef4444; color: white; border: none; padding: 0.5rem 1rem; border-radius: 6px; cursor: pointer; font-weight: 600;">
                🗑️ Supprimer
            </button>
        </div>
    `;

    container.appendChild(newPeriod);
    updateGlobalHPDisplay();
}

// Supprimer une période HC globale
function removeGlobalHCPeriod(periodIndex) {
    const periods = document.querySelectorAll('.global-hc-period');
    if (periods.length <= 1) {
        alert('Vous devez garder au moins une période HC');
        return;
    }

    const periodToRemove = document.querySelector(`.global-hc-period[data-period="${periodIndex}"]`);
    if (periodToRemove) {
        periodToRemove.remove();
        updateGlobalHPDisplay();
    }
}

// Réinitialiser une période HC globale
function resetGlobalHCPeriod(periodIndex) {
    const periodNum = periodIndex + 1;
    const startInput = document.getElementById(`globalHCStart${periodNum}`);
    const endInput = document.getElementById(`globalHCEnd${periodNum}`);

    if (startInput && endInput) {
        // Valeurs par défaut selon le numéro de période
        if (periodNum === 1) {
            startInput.value = '00:00';
            endInput.value = '06:00';
        } else if (periodNum === 2) {
            startInput.value = '22:00';
            endInput.value = '00:00';
        } else {
            startInput.value = '12:00';
            endInput.value = '14:00';
        }
        updateGlobalHPDisplay();
    }
}

// Récupérer les périodes HC globales depuis l'interface
function getGlobalHCPeriods() {
    const periods = [];
    const periodElements = document.querySelectorAll('.global-hc-period');

    periodElements.forEach((element, index) => {
        const periodNum = parseInt(element.dataset.period) + 1;
        const startInput = document.getElementById(`globalHCStart${periodNum}`);
        const endInput = document.getElementById(`globalHCEnd${periodNum}`);

        if (startInput && endInput && startInput.value && endInput.value) {
            periods.push(`${startInput.value}-${endInput.value}`);
        }
    });

    return periods;
}

// Calculer et afficher automatiquement les heures pleines
function updateGlobalHPDisplay() {
    const hcPeriods = getGlobalHCPeriods();
    const hpContainer = document.getElementById('globalHPPeriods');

    if (!hpContainer) return;

    if (hcPeriods.length === 0) {
        hpContainer.innerHTML = '<em>Aucune période HC définie</em>';
        return;
    }

    // Créer un tableau de 1440 minutes (24h) pour marquer les minutes HC
    const minutesInDay = 1440;
    const isHC = new Array(minutesInDay).fill(false);

    // Marquer toutes les minutes HC
    hcPeriods.forEach(period => {
        const [start, end] = period.split('-');
        const [startH, startM] = start.split(':').map(Number);
        const [endH, endM] = end.split(':').map(Number);

        const startMinute = startH * 60 + startM;
        let endMinute = endH * 60 + endM;

        // Gérer le cas où la période traverse minuit (end = 00:00 ou end < start)
        if (endMinute === 0 && end === '00:00') {
            endMinute = 1440; // Fin de journée
        }

        if (startMinute < endMinute) {
            // Période normale dans la même journée
            for (let i = startMinute; i < endMinute; i++) {
                isHC[i] = true;
            }
        } else {
            // Période qui traverse minuit
            for (let i = startMinute; i < minutesInDay; i++) {
                isHC[i] = true;
            }
            for (let i = 0; i < endMinute; i++) {
                isHC[i] = true;
            }
        }
    });

    // Trouver les plages HP (toutes les minutes non-HC)
    const hpPeriods = [];
    let inHP = false;
    let hpStart = null;

    for (let i = 0; i < minutesInDay; i++) {
        if (!isHC[i] && !inHP) {
            // Début d'une période HP
            inHP = true;
            hpStart = i;
        } else if (isHC[i] && inHP) {
            // Fin d'une période HP
            hpPeriods.push({ start: hpStart, end: i });
            inHP = false;
            hpStart = null;
        }
    }

    // Si on est encore en HP à la fin de la journée
    if (inHP) {
        hpPeriods.push({ start: hpStart, end: minutesInDay });
    }

    // Formater et afficher les périodes HP
    if (hpPeriods.length === 0) {
        hpContainer.innerHTML = '<em style="color: var(--warning);">⚠️ Aucune heure pleine (toute la journée est en heures creuses)</em>';
    } else {
        const formatTime = (minutes) => {
            if (minutes === minutesInDay) return '00:00 (lendemain)';
            const h = Math.floor(minutes / 60);
            const m = minutes % 60;
            return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
        };

        const totalHPMinutes = hpPeriods.reduce((sum, period) => sum + (period.end - period.start), 0);
        const totalHPHours = (totalHPMinutes / 60).toFixed(1);
        const totalHCHours = ((minutesInDay - totalHPMinutes) / 60).toFixed(1);

        let html = '';
        hpPeriods.forEach((period, index) => {
            const durationMinutes = period.end - period.start;
            const durationHours = (durationMinutes / 60).toFixed(1);
            html += `<div style="margin: 5px 0; padding: 8px; background: white; border-radius: 4px;">
                <strong>Période HP ${index + 1}:</strong> ${formatTime(period.start)} → ${formatTime(period.end)}
                <span style="color: var(--text-secondary);">(${durationHours}h)</span>
            </div>`;
        });

        const hcPercentage = ((totalHCHours / 24) * 100).toFixed(1);
        html += `<div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid rgba(245, 158, 11, 0.3); font-weight: 600; color: var(--text-primary);">
            📊 Total : ${totalHPHours}h HP / ${totalHCHours}h HC par jour (${hcPercentage}% HC)
        </div>`;

        hpContainer.innerHTML = html;

        // Mettre à jour le slider de pondération avec le pourcentage proportionnel
        const slider = document.getElementById('dailyWeightSlider');
        if (slider) {
            const proportionalValue = Math.round(parseFloat(hcPercentage));
            // Mettre à jour uniquement si le slider n'a pas été modifié manuellement
            // (c'est-à-dire s'il a encore la valeur par défaut ou la dernière valeur automatique)
            if (parseInt(slider.value) === dailyDataWeight) {
                slider.value = proportionalValue;
                dailyDataWeight = proportionalValue;
                updateDailyWeightLabel(proportionalValue);
            }
        }
    }
}

// === GESTION DE LA PONDÉRATION POUR DONNÉES JOURNALIÈRES ===

function updateDailyWeightLabel(value) {
    dailyDataWeight = parseInt(value);
    const label = document.getElementById('dailyWeightLabel');

    if (!label) return;

    // value représente directement le % de consommation HC
    label.textContent = `${value}% HC`;

    // Couleur selon le pourcentage
    if (value <= 30) {
        label.style.color = 'var(--warning)'; // Plus de HP
    } else if (value >= 70) {
        label.style.color = 'var(--info)'; // Plus de HC
    } else {
        label.style.color = 'var(--text-primary)'; // Équilibré
    }

    // Si on a des données journalières chargées, les reconvertir avec la nouvelle pondération
    if (isDailyDataFile && rawDailyData) {
        console.log(`🔄 Reconversion avec pondération ${dailyDataWeight}%...`);
        consumptionData = convertDailyToHourlyData(rawDailyData);
        console.log(`✅ Reconversion terminée: ${consumptionData.length} entrées`);

        // Rafraîchir les statistiques affichées
        const fileInfo = document.getElementById('fileInfo');
        if (fileInfo) {
            // Garder la première ligne (nom du fichier)
            const firstLine = fileInfo.innerHTML.split('<br>')[0];
            fileInfo.innerHTML = firstLine;
            fileInfo.innerHTML += `<br><span style="color: var(--info); font-weight: 600;">📅 Données journalières détectées - Conversion automatique avec prorata appliquée</span>`;
            displayConsumptionStats(consumptionData, fileInfo);
        }
    }
}