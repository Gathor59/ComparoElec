// tariff-manager.js - Gestionnaire de forfaits personnalisés

class TariffManager {
    static STORAGE_KEY = 'customTariffs';
    static PROVIDERS_KEY = 'energyProviders';
    
    static save(tariffs) {
        try {
            if (typeof(Storage) !== "undefined" && localStorage) {
                localStorage.setItem(this.STORAGE_KEY, JSON.stringify(tariffs));
                Logger.info('✅ Forfaits sauvegardés');
                return true;
            } else {
                Logger.warn('⚠️ localStorage non disponible - mémoire uniquement');
                window._customTariffs = tariffs;
                return true;
            }
        } catch (error) {
            Logger.error('Erreur sauvegarde:', error);
            try {
                window._customTariffs = tariffs;
                return true;
            } catch (fallbackError) {
                handleError(fallbackError, 'Sauvegarde fallback');
                return false;
            }
        }
    }
    
    static load() {
        try {
            if (typeof(Storage) !== "undefined" && localStorage) {
                const data = localStorage.getItem(this.STORAGE_KEY);
                if (data) {
                    const tariffs = JSON.parse(data);
                    Logger.info(`✅ ${tariffs.length} forfait(s) chargé(s)`);
                    return tariffs;
                }
            }

            const memoryTariffs = window._customTariffs || [];
            if (memoryTariffs.length > 0) {
                Logger.warn(`⚠️ ${memoryTariffs.length} forfait(s) depuis mémoire`);
            }
            return memoryTariffs;
        } catch (error) {
            handleError(error, 'Chargement forfaits');
            return [];
        }
    }
    
    static isLocalStorageAvailable() {
        try {
            return typeof(Storage) !== "undefined" && localStorage;
        } catch (error) {
            return false;
        }
    }
    
    // === GESTION DES FOURNISSEURS ===
    
    static saveProviders(providers) {
        try {
            if (typeof(Storage) !== "undefined" && localStorage) {
                localStorage.setItem(this.PROVIDERS_KEY, JSON.stringify(providers));
                return true;
            } else {
                window._energyProviders = providers;
                return true;
            }
        } catch (error) {
            Logger.error('Erreur sauvegarde fournisseurs:', error);
            try {
                window._energyProviders = providers;
                return true;
            } catch (fallbackError) {
                return false;
            }
        }
    }
    
    static loadProviders() {
        try {
            if (typeof(Storage) !== "undefined" && localStorage) {
                const data = localStorage.getItem(this.PROVIDERS_KEY);
                if (data) {
                    return JSON.parse(data);
                }
            }
            return window._energyProviders || this.getDefaultProviders();
        } catch (error) {
            handleError(error, 'Chargement fournisseurs');
            return this.getDefaultProviders();
        }
    }
    
    static getDefaultProviders() {
        return [];
    }
    
    static addProvider(provider) {
        const providers = this.loadProviders();
        provider.id = 'provider_' + Date.now();
        providers.push(provider);
        return this.saveProviders(providers);
    }
    
    static updateProvider(id, updatedProvider) {
        const providers = this.loadProviders();
        const index = providers.findIndex(p => p.id === id);
        if (index !== -1) {
            providers[index] = { ...providers[index], ...updatedProvider };
            return this.saveProviders(providers);
        }
        return false;
    }
    
    static deleteProvider(id) {
        const providers = this.loadProviders();
        const filtered = providers.filter(p => p.id !== id);
        return this.saveProviders(filtered);
    }
    
    static add(tariff) {
        // Valider le forfait avant de l'ajouter
        const validation = Validator.validateTariff(tariff);
        if (!validation.valid) {
            const errorMsg = 'Forfait invalide: ' + validation.errors.join(', ');
            showErrorMessage(errorMsg);
            throw new AppError(errorMsg, 'validation');
        }

        const tariffs = this.load();
        tariff.id = 'tariff_' + Date.now();
        const now = new Date().toISOString().split('T')[0];
        tariff.dateCreation = now;
        tariff.dateModification = now;
        tariffs.push(tariff);

        const saved = this.save(tariffs);
        if (saved) {
            showSuccessMessage(`Forfait "${tariff.nom}" créé avec succès`);
        }
        return saved;
    }
    
    static update(id, updatedTariff) {
        // Valider les mises à jour
        const validation = Validator.validateTariff(updatedTariff);
        if (!validation.valid) {
            const errorMsg = 'Mise à jour invalide: ' + validation.errors.join(', ');
            showErrorMessage(errorMsg);
            throw new AppError(errorMsg, 'validation');
        }

        const tariffs = this.load();
        const index = tariffs.findIndex(t => t.id === id);
        if (index !== -1) {
            const originalCreationDate = tariffs[index].dateCreation;
            tariffs[index] = { ...tariffs[index], ...updatedTariff };
            tariffs[index].dateCreation = originalCreationDate;
            tariffs[index].dateModification = new Date().toISOString().split('T')[0];

            const saved = this.save(tariffs);
            if (saved) {
                showSuccessMessage(`Forfait "${updatedTariff.nom}" mis à jour`);
            }
            return saved;
        }
        showErrorMessage('Forfait introuvable');
        return false;
    }
    
    static delete(id) {
        const tariffs = this.load();
        const filtered = tariffs.filter(t => t.id !== id);
        return this.save(filtered);
    }
    
    static export() {
        const data = this.load();
        const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `forfaits_personnalises_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }
    
    static import(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const imported = JSON.parse(e.target.result);
                    if (!Array.isArray(imported)) {
                        throw new AppError('Le fichier doit contenir un tableau de forfaits', 'import');
                    }

                    const existing = this.load();
                    let addedCount = 0;
                    let invalidCount = 0;

                    imported.forEach(tariff => {
                        // Valider chaque forfait avant import
                        const validation = Validator.validateTariff(tariff);
                        if (!validation.valid) {
                            Logger.warn(`Forfait "${tariff.nom}" ignoré: ${validation.errors.join(', ')}`);
                            invalidCount++;
                            return;
                        }

                        if (!existing.some(e => e.nom === tariff.nom && e.fournisseur === tariff.fournisseur)) {
                            tariff.id = 'tariff_' + Date.now() + '_' + addedCount;
                            tariff.dateCreation = new Date().toISOString().split('T')[0];
                            existing.push(tariff);
                            addedCount++;
                        }
                    });

                    this.save(existing);

                    // Créer automatiquement les fournisseurs manquants à partir des forfaits importés
                    const providers = this.loadProviders();
                    const providerNameToId = new Map();

                    // Mapper les fournisseurs existants
                    providers.forEach(p => providerNameToId.set(p.nom, p.id));

                    const newProviders = [];
                    const uniqueNewProviders = new Set();

                    imported.forEach(tariff => {
                        if (tariff.fournisseur && !providerNameToId.has(tariff.fournisseur) && !uniqueNewProviders.has(tariff.fournisseur)) {
                            const newId = 'provider_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
                            newProviders.push({
                                id: newId,
                                nom: tariff.fournisseur,
                                logo: '⚡',
                                couleur: '#6b7280'
                            });
                            providerNameToId.set(tariff.fournisseur, newId);
                            uniqueNewProviders.add(tariff.fournisseur);
                        }
                    });

                    if (newProviders.length > 0) {
                        this.saveProviders([...providers, ...newProviders]);
                        Logger.info(`🏢 ${newProviders.length} fournisseur(s) créé(s) automatiquement`);
                    }

                    // Mettre à jour les fournisseurId des forfaits importés
                    const allTariffs = this.load();
                    const updatedTariffs = allTariffs.map(t => {
                        if (t.fournisseur && providerNameToId.has(t.fournisseur)) {
                            t.fournisseurId = providerNameToId.get(t.fournisseur);
                        }
                        return t;
                    });
                    this.save(updatedTariffs);

                    if (invalidCount > 0) {
                        showErrorMessage(`${invalidCount} forfait(s) invalide(s) ignoré(s)`);
                    }
                    if (addedCount > 0) {
                        const providerMsg = newProviders.length > 0 ? ` et ${newProviders.length} fournisseur(s)` : '';
                        showSuccessMessage(`${addedCount} forfait(s)${providerMsg} importé(s) avec succès`);
                    }

                    resolve(addedCount);
                } catch (error) {
                    handleError(error, 'Import forfaits');
                    reject(error);
                }
            };
            reader.onerror = () => {
                const error = new AppError('Erreur de lecture du fichier', 'import');
                handleError(error, 'Import fichier');
                reject(error);
            };
            reader.readAsText(file);
        });
    }
}

// Gestion des onglets d'administration
function showAdminTab(index) {
    Logger.info(`Affichage onglet admin: ${index}`);
    currentAdminTab = index;
    const tabs = document.querySelectorAll('.admin-tab');
    tabs.forEach((tab, i) => {
        tab.classList.toggle('active', i === index);
    });

    const content = document.getElementById('adminTabContent');
    if (!content) {
        Logger.error('Element adminTabContent non trouvé');
        return;
    }

    const tabActions = [showTariffList, showTariffForm, showImportExport, showProviderManager];
    if (tabActions[index]) {
        tabActions[index]();
    } else {
        Logger.warn(`Index d'onglet invalide: ${index}`);
    }
}

function showTariffList() {
    const tariffs = TariffManager.load();
    const providers = TariffManager.loadProviders();
    const content = document.getElementById('adminTabContent');
    
    if (tariffs.length === 0) {
        content.innerHTML = `
            <div class="no-tariffs">
                <h3>📋 Aucun forfait personnalisé</h3>
                <p>Créez votre premier forfait en cliquant sur l'onglet "Créer un Forfait"</p>
                <button onclick="showAdminTab(1)" style="background: var(--success); color: white; border: none; padding: 15px 30px; border-radius: 8px; cursor: pointer; font-size: 16px; font-weight: 600;">
                    ➕ Créer mon premier forfait
                </button>
            </div>
        `;
        return;
    }

    let html = ``;

    // Regrouper les forfaits par fournisseur
    const tariffsGrouped = {};
    tariffs.forEach(tariff => {
        const providerId = tariff.fournisseurId || 'autre';
        if (!tariffsGrouped[providerId]) {
            tariffsGrouped[providerId] = [];
        }
        tariffsGrouped[providerId].push(tariff);
    });
    
    // Afficher chaque groupe de fournisseur
    Object.entries(tariffsGrouped).forEach(([providerId, providerTariffs]) => {
        const provider = providers.find(p => p.id === providerId) ||
                        { nom: providerTariffs[0].fournisseur || 'Fournisseur inconnu', couleur: '#6c757d', logo: '📋' };

        // Trouver la date de modification la plus ancienne
        const oldestDate = providerTariffs.reduce((oldest, tariff) => {
            if (!tariff.dateModification) return oldest;
            if (!oldest) return tariff.dateModification;
            return tariff.dateModification < oldest ? tariff.dateModification : oldest;
        }, null);

        const formattedOldestDate = oldestDate ? Formatter.formatDate(oldestDate) : 'N/A';

        html += `
            <div class="provider-group">
                <div class="provider-header"
                     style="background: linear-gradient(135deg, ${provider.couleur}15, ${provider.couleur}05);
                            border-left: 4px solid ${provider.couleur};
                            border: 1px solid ${provider.couleur}20;"
                     onclick="toggleProviderTariffs('${providerId}')"
                     onmouseover="this.style.background='linear-gradient(135deg, ${provider.couleur}25, ${provider.couleur}10)'"
                     onmouseout="this.style.background='linear-gradient(135deg, ${provider.couleur}15, ${provider.couleur}05)'">
                    <div style="display: flex; align-items: center; justify-content: space-between;">
                        <div style="display: flex; align-items: center; gap: 20px;">
                            <span style="font-size: 32px;">${provider.logo}</span>
                            <div>
                                <h3 style="margin: 0; color: ${provider.couleur}; font-size: 22px; font-weight: 700;">${provider.nom}</h3>
                                <p style="margin: 8px 0 0 0; color: var(--text-secondary); font-size: 15px;">
                                    <span style="font-weight: 600;">${providerTariffs.length}</span> forfait(s) •
                                    <span style="font-weight: 600; color: var(--success);">${providerTariffs.filter(t => t.actif !== false).length}</span> actif(s) •
                                    Mise à jour : <span style="font-weight: 600;">${formattedOldestDate}</span>
                                </p>
                            </div>
                        </div>
                        <div style="display: flex; align-items: center; gap: 15px;">
                            <span style="color: ${provider.couleur}; font-size: 13px; opacity: 0.7; font-weight: 500;">Cliquer pour développer</span>
                            <span id="toggle-icon-${providerId}" style="font-size: 24px; color: ${provider.couleur}; transition: transform 0.3s ease;">▶</span>
                        </div>
                    </div>
                </div>
                
                <div id="provider-tariffs-${providerId}" class="provider-tariffs" style="display: none;">
        `;
        
        providerTariffs.forEach(tariff => {
            const isActive = tariff.actif !== false;
            html += `
                <div class="tariff-card-admin ${!isActive ? 'inactive-tariff' : ''}" style="border-left-color: ${provider.couleur};">
                    <div class="tariff-header">
                        <div class="tariff-info">
                            <h4>${tariff.nom}</h4>
                            <div class="provider" style="color: ${provider.couleur};">${provider.nom}</div>
                        </div>
                        <div class="tariff-actions">
                            <button class="btn-toggle ${isActive ? 'active' : ''}" onclick="toggleTariff('${tariff.id}')" title="${isActive ? 'Désactiver' : 'Activer'}">${isActive ? '👁️ Actif' : '🚫 Inactif'}</button><button class="btn-duplicate" onclick="duplicateTariff('${tariff.id}')" title="Dupliquer ce forfait">📋 Dupliquer</button><button class="btn-edit" onclick="editTariff('${tariff.id}')" title="Éditer ce forfait">✏️ Éditer</button><button class="btn-delete" onclick="deleteTariff('${tariff.id}')" title="Supprimer ce forfait">🗑️ Suppr.</button>
                        </div>
                    </div>
                    
                    <div class="tariff-details">
                        <div class="detail-item">
                            <div class="detail-label">Type</div>
                            <div class="detail-value">${TariffHelper.getTypeLabel(tariff.type)}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Abonnement</div>
                            <div class="detail-value">${Formatter.formatCurrency(tariff.tarifs?.abonnement || 0)}/mois</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Règles</div>
                            <div class="detail-value">${TariffHelper.getRulesCount(tariff)} règle(s)</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Modifié le</div>
                            <div class="detail-value">${Formatter.formatDate(tariff.dateModification || tariff.dateCreation)}</div>
                        </div>
                    </div>
                    
                    ${tariff.description ? `<div class="tariff-description">${tariff.description}</div>` : ''}
                </div>
            `;
        });
        
        html += `
                </div>
            </div>
        `;
    });
    
    content.innerHTML = html;
}

// formatDate, getTariffTypeLabel et getTariffRulesCount sont maintenant dans utils.js (Formatter et TariffHelper)

function duplicateTariff(id) {
    const tariffs = TariffManager.load();
    const originalTariff = tariffs.find(t => t.id === id);
    
    if (!originalTariff) {
        alert('Forfait introuvable');
        return;
    }
    
    // Créer une copie du forfait
    const duplicatedTariff = {
        ...originalTariff,
        nom: `${originalTariff.nom} - Copie`,
        id: undefined, // Sera généré automatiquement
        dateCreation: undefined, // Sera générée automatiquement
        dateModification: undefined, // Sera générée automatiquement
        actif: true // Actif par défaut
    };
    
    // Supprimer l'ancien ID et les dates pour en générer de nouvelles
    delete duplicatedTariff.id;
    delete duplicatedTariff.dateCreation;
    delete duplicatedTariff.dateModification;
    
    // Sauvegarder le doublon
    const success = TariffManager.add(duplicatedTariff);
    
    if (success) {
        // Recharger la liste
        showTariffList();
        
        // Petit message de confirmation
        setTimeout(() => {
            alert(`Forfait dupliqué avec succès !\n\n📝 "${duplicatedTariff.nom}" a été créé.`);
        }, 100);
    } else {
        alert('Erreur lors de la duplication du forfait');
    }
}
// Fonction helper pour rafraîchir tous les affichages après modification
function refreshAllDisplays() {
    showTariffList();
    // Rafraîchir le tableau récap s'il est dans le DOM
    if (typeof showRecapTable === 'function' && document.getElementById('recapTableContent')) {
        const recapTabContent = document.getElementById('recapTableContent').closest('.tab-content');
        if (recapTabContent && recapTabContent.classList.contains('active')) {
            showRecapTable();
        }
    }
}

function toggleTariff(id) {
    const tariffs = TariffManager.load();
    const tariff = tariffs.find(t => t.id === id);
    if (tariff) {
        tariff.actif = !tariff.actif;
        TariffManager.save(tariffs);
        refreshAllDisplays();
    }
}

function editTariff(id) {
    editingTariffId = id;
    showTab(0); // Aller à l'onglet Gestion Forfaits
    showAdminTab(1); // Afficher le formulaire d'édition
}

function deleteTariff(id) {
    const tariffs = TariffManager.load();
    const tariff = tariffs.find(t => t.id === id);
    if (tariff && confirm(`Êtes-vous sûr de vouloir supprimer le forfait "${tariff.nom}" ?`)) {
        TariffManager.delete(id);
        refreshAllDisplays();
    }
}

function showTariffForm() {
    let tariff = null;
    if (editingTariffId) {
        const tariffs = TariffManager.load();
        tariff = tariffs.find(t => t.id === editingTariffId);
    }
    
    const isEditing = !!tariff;
    const content = document.getElementById('adminTabContent');
    const providers = TariffManager.loadProviders();
    
    content.innerHTML = `
        <form id="tariffForm" onsubmit="saveTariff(event)">
            <div class="controls" style="margin-bottom: 30px;">
                <div class="control-group">
                    <button type="button" onclick="cancelTariffForm()" style="background: var(--gray-500);">
                        ← Retour à la liste
                    </button>
                </div>
                <div class="control-group">
                    <h3>${isEditing ? '✏️ Modifier le forfait' : '➕ Créer un nouveau forfait'}</h3>
                </div>
            </div>
            
            <div class="form-group">
                <label for="tariffName">Nom du forfait *</label>
                <input type="text" id="tariffName" required value="${tariff?.nom || ''}" 
                       placeholder="Ex: Vert Électrique Weekend">
            </div>
            
            <div class="form-group">
                <label for="tariffProvider">Fournisseur *</label>
                <select id="tariffProvider" required onchange="updateProviderDisplay()">
                    <option value="">-- Choisir un fournisseur --</option>
                    ${providers.map(provider => `
                        <option value="${provider.id}" ${tariff?.fournisseurId === provider.id ? 'selected' : ''}>
                            ${provider.logo} ${provider.nom}
                        </option>
                    `).join('')}
                </select>
                <div id="providerPreview" style="margin-top: 10px; padding: 10px; border-radius: 5px; display: none;"></div>
            </div>
            
            <div class="form-group" style="grid-column: 1 / -1;">
                <label for="tariffDescription">Description</label>
                <textarea id="tariffDescription"
                          rows="5"
                          placeholder="Description détaillée de l'offre (fonctionnalités, avantages, conditions particulières...)"
                          style="resize: vertical; min-height: 120px; font-family: inherit;">${tariff?.description || ''}</textarea>
            </div>

            <div class="form-group" style="grid-column: 1 / -1;">
                <label for="tariffLink">Lien vers l'offre</label>
                <input type="url"
                       id="tariffLink"
                       placeholder="https://exemple.com/mon-offre"
                       value="${tariff?.lien || ''}"
                       style="font-family: inherit;">
            </div>

            <div class="form-group" style="grid-column: 1 / -1;">
                <label for="tariffPdfLink">Lien vers le PDF (usage personnel)</label>
                <input type="url"
                       id="tariffPdfLink"
                       placeholder="https://exemple.com/offre.pdf"
                       value="${tariff?.lienPDF || ''}"
                       style="font-family: inherit;">
            </div>

            <div class="form-group">
                <label for="tariffSubscription">Abonnement mensuel (€) *</label>
                <input type="number" id="tariffSubscription" step="0.01" required 
                       value="${tariff?.tarifs?.abonnement || ''}" placeholder="Ex: 15.50">
            </div>
            
            <div class="tariff-type-selector">
                <div class="form-group">
                    <label for="tariffType">Type de tarification *</label>
                    <select id="tariffType" onchange="updateTariffForm()" required>
                        <option value="">-- Choisir un type --</option>
                        <option value="simple" ${tariff?.type === 'simple' ? 'selected' : ''}>Simple (un seul prix)</option>
                        <option value="hc_hp" ${tariff?.type === 'hc_hp' ? 'selected' : ''}>Heures Creuses / Heures Pleines</option>
                        <option value="advanced" ${tariff?.type === 'advanced' ? 'selected' : ''}>Avancé (conditions multiples)</option>
                    </select>
                </div>
            </div>
            
            <div id="tariffConfig">
                <!-- Contenu généré dynamiquement selon le type -->
            </div>
            
            <div class="controls" style="margin-top: 30px;">
                <div class="control-group">
                    <label>
                        <input type="checkbox" id="tariffActive" ${tariff?.actif !== false ? 'checked' : ''}>
                        Actif dans les comparaisons
                    </label>
                </div>
            </div>

            <div style="background: var(--gray-100); border: 2px solid var(--success); border-radius: 8px; padding: 20px; margin-top: 30px;">
                <h4 style="color: var(--success); margin-top: 0;">🌱 Options Écologiques</h4>
                <p style="color: var(--text-secondary); font-size: 13px; margin-bottom: 15px;">
                    Pour en savoir plus sur les labels écologiques :
                    <a href="https://next.ink/156035/vertvolt-comment-choisir-son-offre-delectricite-verte-les-pieges-a-eviter/" target="_blank" style="color: var(--success); text-decoration: underline;">
                        VertVolt : comment choisir son offre d'électricité verte et les pièges à éviter
                    </a>
                </p>

                <!-- Option 100% Électricité Verte -->
                <div style="margin-bottom: 20px;">
                    <label style="display: block; margin-bottom: 10px;">
                        <input type="checkbox" id="tariffGreen" ${tariff?.isGreen ? 'checked' : ''} onchange="toggleGreenPrice()">
                        100% d'électricité verte
                    </label>
                    <div id="greenSupplementsGroup" style="display: ${tariff?.isGreen ? 'flex' : 'none'}; gap: 15px; margin-top: 10px;">
                        <div style="flex: 1;">
                            <label for="tariffGreenPrice">Supplément mensuel (€/mois)</label>
                            <input type="number" id="tariffGreenPrice" step="0.01"
                                   value="${tariff?.greenPrice || ''}" placeholder="Ex: 2.00"
                                   style="width: 100%;">
                            <small style="color: var(--text-secondary); display: block; margin-top: 5px;">Coût supplémentaire mensuel</small>
                        </div>
                        <div style="flex: 1;">
                            <label for="tariffGreenKwh">Supplément au kWh (€/kWh)</label>
                            <input type="number" id="tariffGreenKwh" step="0.0001"
                                   value="${tariff?.greenKwh || ''}" placeholder="Ex: 0.0050"
                                   style="width: 100%;">
                            <small style="color: var(--text-secondary); display: block; margin-top: 5px;">Coût supplémentaire par kWh consommé</small>
                        </div>
                    </div>
                </div>

                <!-- Option VertVolt niveau 1 -->
                <div style="margin-bottom: 20px;">
                    <label style="display: block; margin-bottom: 10px;">
                        <input type="checkbox" id="tariffVertVolt1" ${tariff?.vertVolt === 1 ? 'checked' : ''} onchange="toggleVertVolt1Price()">
                        VertVolt engagé (niveau 1)
                    </label>
                    <div id="vertVolt1SupplementsGroup" style="display: ${tariff?.vertVolt === 1 ? 'flex' : 'none'}; gap: 15px; margin-top: 10px;">
                        <div style="flex: 1;">
                            <label for="tariffVertVolt1Price">Supplément mensuel (€/mois)</label>
                            <input type="number" id="tariffVertVolt1Price" step="0.01"
                                   value="${tariff?.vertVolt1Price || ''}" placeholder="Ex: 2.00"
                                   style="width: 100%;">
                            <small style="color: var(--text-secondary); display: block; margin-top: 5px;">Coût supplémentaire mensuel</small>
                        </div>
                        <div style="flex: 1;">
                            <label for="tariffVertVolt1Kwh">Supplément au kWh (€/kWh)</label>
                            <input type="number" id="tariffVertVolt1Kwh" step="0.0001"
                                   value="${tariff?.vertVolt1Kwh || ''}" placeholder="Ex: 0.0050"
                                   style="width: 100%;">
                            <small style="color: var(--text-secondary); display: block; margin-top: 5px;">Coût supplémentaire par kWh consommé</small>
                        </div>
                    </div>
                </div>

                <!-- Option VertVolt niveau 2 -->
                <div style="margin-bottom: 0;">
                    <label style="display: block; margin-bottom: 10px;">
                        <input type="checkbox" id="tariffVertVolt2" ${tariff?.vertVolt === 2 ? 'checked' : ''} onchange="toggleVertVolt2Price()">
                        VertVolt très engagé (niveau 2)
                    </label>
                    <div id="vertVolt2SupplementsGroup" style="display: ${tariff?.vertVolt === 2 ? 'flex' : 'none'}; gap: 15px; margin-top: 10px;">
                        <div style="flex: 1;">
                            <label for="tariffVertVolt2Price">Supplément mensuel (€/mois)</label>
                            <input type="number" id="tariffVertVolt2Price" step="0.01"
                                   value="${tariff?.vertVolt2Price || ''}" placeholder="Ex: 2.00"
                                   style="width: 100%;">
                            <small style="color: var(--text-secondary); display: block; margin-top: 5px;">Coût supplémentaire mensuel</small>
                        </div>
                        <div style="flex: 1;">
                            <label for="tariffVertVolt2Kwh">Supplément au kWh (€/kWh)</label>
                            <input type="number" id="tariffVertVolt2Kwh" step="0.0001"
                                   value="${tariff?.vertVolt2Kwh || ''}" placeholder="Ex: 0.0050"
                                   style="width: 100%;">
                            <small style="color: var(--text-secondary); display: block; margin-top: 5px;">Coût supplémentaire par kWh consommé</small>
                        </div>
                    </div>
                </div>
            </div>

            <div class="controls" style="margin-top: 30px;">
                <div class="control-group">
                    <button type="submit" style="background: var(--success);">
                        💾 ${isEditing ? 'Modifier' : 'Créer'} le forfait
                    </button>
                </div>
                <div class="control-group" id="verifyButtonGroup" style="display: none;">
                    <button type="button" onclick="verifyTariffCoverage()" style="background: var(--warning);">
                        🔍 Vérifier la couverture
                    </button>
                </div>
                <div class="control-group">
                    <button type="button" onclick="cancelTariffForm()" style="background: var(--danger);">
                        ❌ Annuler
                    </button>
                </div>
            </div>
        </form>
    `;
    
    // Déclencher la mise à jour du formulaire si on édite
    if (tariff) {
        setTimeout(() => {
            updateTariffForm();
            updateProviderDisplay();
            // Restaurer les valeurs SEULEMENT pour les règles avancées
            if (tariff.type === 'advanced') {
                restoreTariffValues();
            }
            // Pour simple et hc_hp, on restaure manuellement
            if (tariff.type === 'simple') {
                setTimeout(() => {
                    const allSimpleFields = document.querySelectorAll('#simplePrice, [id="simplePrice"]');
                    const simplePrice = allSimpleFields[allSimpleFields.length - 1]; // Prendre le dernier
                    if (simplePrice && tariff.tarifs.simple) {
                        simplePrice.value = tariff.tarifs.simple;
                        console.log('Prix simple pré-rempli (dernier champ):', tariff.tarifs.simple);
                    }
                }, 300);
            } else if (tariff.type === 'hc_hp') {
                setTimeout(() => {
                    const allHcFields = document.querySelectorAll('#hcPrice, [id="hcPrice"]');
                    const allHpFields = document.querySelectorAll('#hpPrice, [id="hpPrice"]');
                    
                    const hcPrice = allHcFields[allHcFields.length - 1]; // Prendre le dernier
                    const hpPrice = allHpFields[allHpFields.length - 1]; // Prendre le dernier
                    
                    if (hcPrice && tariff.tarifs.hc) {
                        hcPrice.value = tariff.tarifs.hc;
                        console.log('Prix HC pré-rempli (dernier champ):', tariff.tarifs.hc);
                    }
                    if (hpPrice && tariff.tarifs.hp) {
                        hpPrice.value = tariff.tarifs.hp;
                        console.log('Prix HP pré-rempli (dernier champ):', tariff.tarifs.hp);
                    }
                }, 300);
            }
        }, 100);
    }
}

function updateTariffForm() {
    const type = document.getElementById('tariffType').value;
    const configDiv = document.getElementById('tariffConfig');
    
    if (!type) {
        configDiv.innerHTML = '';
        return;
    }
    
    let html = '';
    
    if (type === 'simple') {
        html = `
            <div class="form-group">
                <label for="simplePrice">Prix du kWh (€) *</label>
                <input type="number" id="simplePrice" step="0.0001" required 
                       placeholder="Ex: 0.2016">
            </div>
        `;
    } else if (type === 'hc_hp') {
        html = `
            <div class="controls">
                <div class="control-group">
                    <label for="hcPrice">Prix Heures Creuses (€/kWh) *</label>
                    <input type="number" id="hcPrice" step="0.0001" required placeholder="Ex: 0.1696">
                </div>
                <div class="control-group">
                    <label for="hpPrice">Prix Heures Pleines (€/kWh) *</label>
                    <input type="number" id="hpPrice" step="0.0001" required placeholder="Ex: 0.2146">
                </div>
            </div>
        `;
    } else if (type === 'advanced') {
        html = `
            <div id="advancedRules">
                <h4>🎯 Règles tarifaires avancées</h4>
                <div id="rulesContainer">
                    <!-- Règles générées dynamiquement -->
                </div>
                <button type="button" class="btn-add-rule" onclick="addTariffRule()">
                    ➕ Ajouter une règle tarifaire
                </button>
            </div>
        `;
    }
    
    configDiv.innerHTML = html;
    
    // Afficher/masquer le bouton de vérification selon le type
    const verifyButtonGroup = document.getElementById('verifyButtonGroup');
    if (verifyButtonGroup) {
        verifyButtonGroup.style.display = (type === 'advanced') ? 'block' : 'none';
    }
    
    // Si on est en mode avancé, ajouter une règle par défaut
    if (type === 'advanced') {
        setTimeout(() => {
            if (document.querySelectorAll('.rule-editor').length === 0) {
                addTariffRule();
            }
        }, 100);
    }
    
    // Restaurer les valeurs si on édite
    if (editingTariffId) {
        restoreTariffValues();
    }
}

function restoreTariffValues() {
    if (!editingTariffId) return;
    
    const tariffs = TariffManager.load();
    const tariff = tariffs.find(t => t.id === editingTariffId);
    if (!tariff) return;
    
    console.log('Restauration des valeurs pour:', tariff);
    
    const type = tariff.type;
    
    // Seulement pour les règles avancées (simple et hc_hp sont gérés ailleurs)
    if (type === 'advanced') {
        // Restaurer les règles avancées
        if (tariff.tarifs.grille) {
            // Supprimer les règles existantes
            const container = document.getElementById('rulesContainer');
            if (container) {
                container.innerHTML = '';
            }
            
            console.log('Restauration de', tariff.tarifs.grille.length, 'règles avancées');
            
            // Recréer les règles sauvegardées
            tariff.tarifs.grille.forEach((rule, ruleIndex) => {
                console.log(`Création de la règle ${ruleIndex}:`, rule);
                addTariffRule();
                
                setTimeout(() => {
                    // Restaurer le nom et le prix
                    const nameInput = document.getElementById(`ruleName${ruleIndex}`);
                    const priceInput = document.getElementById(`rulePrice${ruleIndex}`);
                    if (nameInput) nameInput.value = rule.nom || '';
                    if (priceInput) priceInput.value = rule.prix || '';
                    
                    console.log(`Règle ${ruleIndex} - Nom: "${rule.nom}", Prix: ${rule.prix}`);
                    
                    // Restaurer les heures
                    if (rule.conditions && rule.conditions.heures) {
                        const hoursContainer = document.getElementById(`hoursContainer${ruleIndex}`);
                        if (hoursContainer) {
                            hoursContainer.innerHTML = ''; // Vider le conteneur

                            rule.conditions.heures.forEach((heure, hourIndex) => {
                                // Parser le format: "HH:MM-HH:MM" ou "HH:MM-HH:MM+1"
                                const hasNextDay = heure.endsWith('+1');
                                const cleanHeure = hasNextDay ? heure.slice(0, -2) : heure;
                                const [start, end] = cleanHeure.split('-');

                                const rangeHtml = `
                                    <div class="controls">
                                        <div class="control-group">
                                            <label>Début</label>
                                            <input type="time" id="hourStart${ruleIndex}_${hourIndex}" value="${start}">
                                        </div>
                                        <div class="control-group">
                                            <label>Fin</label>
                                            <input type="time" id="hourEnd${ruleIndex}_${hourIndex}" value="${end}">
                                        </div>
                                        <div class="control-group" style="display: flex; align-items: center; gap: 5px; margin-top: 25px;">
                                            <input type="checkbox" id="hourNextDay${ruleIndex}_${hourIndex}" ${hasNextDay ? 'checked' : ''} style="width: auto; margin: 0;">
                                            <label for="hourNextDay${ruleIndex}_${hourIndex}" style="margin: 0; font-size: 11px; color: var(--text-secondary);">J+1</label>
                                        </div>
                                        <div class="control-group">
                                            ${hourIndex === 0 ?
                                                `<button type="button" onclick="addHourRange(${ruleIndex})" style="background: var(--info); font-size: 12px; padding: 8px;">➕ Plage</button>` :
                                                `<button type="button" onclick="this.parentElement.parentElement.remove()" style="background: var(--danger); font-size: 12px; padding: 8px;">➖ Suppr</button>`
                                            }
                                        </div>
                                    </div>
                                `;
                                hoursContainer.insertAdjacentHTML('beforeend', rangeHtml);
                            });
                            console.log(`Règle ${ruleIndex} - ${rule.conditions.heures.length} plages horaires restaurées`);
                        }
                    }
                    
                    // Restaurer les jours
                    if (rule.conditions && rule.conditions.jours) {
                        const daysSelect = document.getElementById(`ruleDays${ruleIndex}`);
                        if (daysSelect) {
                            Array.from(daysSelect.options).forEach(option => {
                                option.selected = rule.conditions.jours.includes(option.value);
                            });
                            console.log(`Règle ${ruleIndex} - Jours restaurés:`, rule.conditions.jours);
                        }
                    }
                    
                    // Restaurer les saisons
                    if (rule.conditions && rule.conditions.saisons) {
                        const seasonsSelect = document.getElementById(`ruleSeasons${ruleIndex}`);
                        if (seasonsSelect) {
                            Array.from(seasonsSelect.options).forEach(option => {
                                option.selected = rule.conditions.saisons.includes(option.value);
                            });
                            console.log(`Règle ${ruleIndex} - Saisons restaurées:`, rule.conditions.saisons);
                        }
                    }
                    
                    // Restaurer les mois
                    if (rule.conditions && rule.conditions.mois) {
                        const monthsSelect = document.getElementById(`ruleMonths${ruleIndex}`);
                        if (monthsSelect) {
                            Array.from(monthsSelect.options).forEach(option => {
                                option.selected = rule.conditions.mois.includes(option.value);
                            });
                            console.log(`Règle ${ruleIndex} - Mois restaurés:`, rule.conditions.mois);
                        }
                    }

                    // Restaurer les dates spécifiques (avec un délai supplémentaire)
                    if (rule.conditions && rule.conditions.specificDates && rule.conditions.specificDates.length > 0) {
                        console.log(`Règle ${ruleIndex} - Restauration de ${rule.conditions.specificDates.length} dates spécifiques`);

                        // Attendre que tous les éléments soient bien créés
                        setTimeout(() => {
                            // Changer le mode en "specific"
                            const dateMode = document.getElementById(`dateMode${ruleIndex}`);
                            if (dateMode) {
                                console.log(`Règle ${ruleIndex} - Changement du mode en 'specific'`);
                                dateMode.value = 'specific';
                                toggleDateMode(ruleIndex);

                                // Attendre que toggleDateMode ait fini de basculer l'affichage
                                setTimeout(() => {
                                    // Restaurer les dates dans le champ hidden et mettre à jour l'aperçu
                                    setSpecificDates(ruleIndex, rule.conditions.specificDates);
                                    console.log(`Règle ${ruleIndex} - ${rule.conditions.specificDates.length} dates spécifiques restaurées avec succès`);
                                }, 100);
                            } else {
                                console.error(`Règle ${ruleIndex} - Select dateMode non trouvé`);
                            }
                        }, 50);
                    }
                }, 100 * (ruleIndex + 1)); // Délai progressif pour chaque règle
            });
        }
    }
}

function saveTariff(event) {
    event.preventDefault();
    
    console.log('=== DEBUT SAUVEGARDE FORFAIT ===');
    
    const type = document.getElementById('tariffType').value;
    const providerId = document.getElementById('tariffProvider').value;
    const providers = TariffManager.loadProviders();
    const provider = providers.find(p => p.id === providerId);
    
    console.log('Type sélectionné:', type);
    console.log('Tous les champs du formulaire:');
    const allInputs = document.querySelectorAll('#tariffForm input, #tariffForm select, #tariffForm textarea');
    allInputs.forEach(input => {
        console.log(`- ${input.id || input.name}: "${input.value}"`);
    });
    
    const tariff = {
        nom: document.getElementById('tariffName').value,
        fournisseurId: providerId,
        fournisseur: provider ? provider.nom : '',
        description: document.getElementById('tariffDescription').value,
        lien: document.getElementById('tariffLink').value,
        lienPDF: document.getElementById('tariffPdfLink').value,
        type: type,
        actif: document.getElementById('tariffActive').checked,
        isGreen: document.getElementById('tariffGreen').checked,
        greenPrice: document.getElementById('tariffGreen').checked ? parseFloat(document.getElementById('tariffGreenPrice').value || 0) : 0,
        greenKwh: document.getElementById('tariffGreen').checked ? parseFloat(document.getElementById('tariffGreenKwh').value || 0) : 0,
        vertVolt: document.getElementById('tariffVertVolt2').checked ? 2 : (document.getElementById('tariffVertVolt1').checked ? 1 : 0),
        vertVolt1Price: document.getElementById('tariffVertVolt1').checked ? parseFloat(document.getElementById('tariffVertVolt1Price').value || 0) : 0,
        vertVolt1Kwh: document.getElementById('tariffVertVolt1').checked ? parseFloat(document.getElementById('tariffVertVolt1Kwh').value || 0) : 0,
        vertVolt2Price: document.getElementById('tariffVertVolt2').checked ? parseFloat(document.getElementById('tariffVertVolt2Price').value || 0) : 0,
        vertVolt2Kwh: document.getElementById('tariffVertVolt2').checked ? parseFloat(document.getElementById('tariffVertVolt2Kwh').value || 0) : 0,
        tarifs: {
            abonnement: parseFloat(document.getElementById('tariffSubscription').value)
        }
    };
    
    // Ajouter les tarifs spécifiques selon le type
    if (type === 'simple') {
        console.log('=== DEBUG CHAMP SIMPLE PRICE ===');
        const allSimpleFields = document.querySelectorAll('#simplePrice, [id="simplePrice"]');
        console.log('Nombre de champs avec ID simplePrice:', allSimpleFields.length);
        
        // Prendre le DERNIER champ trouvé (le plus récent)
        const simplePriceInput = allSimpleFields[allSimpleFields.length - 1];
        
        if (simplePriceInput) {
            const currentValue = simplePriceInput.value;
            console.log('Valeur du DERNIER champ:', currentValue, typeof currentValue);
            tariff.tarifs.simple = parseFloat(currentValue);
            console.log('Prix simple - Valeur DOM actuelle:', currentValue, '→ Converti:', tariff.tarifs.simple);
        } else {
            console.error('Aucun champ simplePrice trouvé !');
        }
        console.log('=== FIN DEBUG ===');
    } else if (type === 'hc_hp') {
        console.log('=== DEBUG CHAMPS HC/HP ===');
        
        // Pour HC - prendre le dernier champ
        const allHcFields = document.querySelectorAll('#hcPrice, [id="hcPrice"]');
        const hcPriceInput = allHcFields[allHcFields.length - 1];
        
        // Pour HP - prendre le dernier champ  
        const allHpFields = document.querySelectorAll('#hpPrice, [id="hpPrice"]');
        const hpPriceInput = allHpFields[allHpFields.length - 1];
        
        if (hcPriceInput) {
            const hcValue = hcPriceInput.value;
            tariff.tarifs.hc = parseFloat(hcValue);
            console.log('Prix HC - Valeur DOM actuelle:', hcValue, '→ Converti:', tariff.tarifs.hc);
        } else {
            console.error('Champ hcPrice introuvable !');
        }
        
        if (hpPriceInput) {
            const hpValue = hpPriceInput.value;
            tariff.tarifs.hp = parseFloat(hpValue);
            console.log('Prix HP - Valeur DOM actuelle:', hpValue, '→ Converti:', tariff.tarifs.hp);
        } else {
            console.error('Champ hpPrice introuvable !');
        }
        
        // Sauvegarder les périodes HC personnalisées
        tariff.tarifs.heuresCreuses = [];
        const hcStart1 = document.getElementById('hcStart1Custom');
        const hcEnd1 = document.getElementById('hcEnd1Custom');
        const hcStart2 = document.getElementById('hcStart2Custom');
        const hcEnd2 = document.getElementById('hcEnd2Custom');
        
        if (hcStart1 && hcEnd1) {
            tariff.tarifs.heuresCreuses.push(`${hcStart1.value}-${hcEnd1.value}`);
        }
        if (hcStart2 && hcEnd2) {
            tariff.tarifs.heuresCreuses.push(`${hcStart2.value}-${hcEnd2.value}`);
        }
    } else if (type === 'advanced') {
        console.log('🎯 TRAITEMENT DU TYPE ADVANCED');
        
        // Sauvegarder les règles avancées
        tariff.tarifs.grille = [];
        const rules = document.querySelectorAll('.rule-editor');
        
        console.log(`📋 ${rules.length} règles trouvées dans le DOM`);
        
        rules.forEach((rule, index) => {
            const ruleData = {
                nom: document.getElementById(`ruleName${index}`)?.value || `Règle ${index + 1}`,
                prix: parseFloat(document.getElementById(`rulePrice${index}`)?.value || 0),
                conditions: {
                    heures: [],
                    jours: [],
                    saisons: [],
                    mois: []
                }
            };
            
            // Récupérer les plages horaires
            const hoursContainer = document.getElementById(`hoursContainer${index}`);
            if (hoursContainer) {
                const hourRanges = hoursContainer.querySelectorAll('.controls');
                hourRanges.forEach((range, rangeIndex) => {
                    const start = document.getElementById(`hourStart${index}_${rangeIndex}`)?.value;
                    const end = document.getElementById(`hourEnd${index}_${rangeIndex}`)?.value;
                    const nextDay = document.getElementById(`hourNextDay${index}_${rangeIndex}`)?.checked;
                    if (start && end) {
                        const rangeStr = nextDay ? `${start}-${end}+1` : `${start}-${end}`;
                        ruleData.conditions.heures.push(rangeStr);
                    }
                });
            }
            
            // Récupérer les jours sélectionnés
            const daysSelect = document.getElementById(`ruleDays${index}`);
            if (daysSelect) {
                Array.from(daysSelect.selectedOptions).forEach(option => {
                    ruleData.conditions.jours.push(option.value);
                });
            }
            
            // Récupérer les saisons sélectionnées
            const seasonsSelect = document.getElementById(`ruleSeasons${index}`);
            if (seasonsSelect) {
                Array.from(seasonsSelect.selectedOptions).forEach(option => {
                    ruleData.conditions.saisons.push(option.value);
                });
            }
            
            // Récupérer les mois sélectionnés
            const monthsSelect = document.getElementById(`ruleMonths${index}`);
            if (monthsSelect) {
                Array.from(monthsSelect.selectedOptions).forEach(option => {
                    ruleData.conditions.mois.push(option.value);
                });
            }

            // Récupérer les dates spécifiques si le mode est "specific"
            const dateMode = document.getElementById(`dateMode${index}`);
            console.log(`📅 Règle ${index} - dateMode existe:`, !!dateMode, 'valeur:', dateMode?.value);

            if (dateMode && dateMode.value === 'specific') {
                // Récupérer les dates depuis le champ hidden
                ruleData.conditions.specificDates = getSpecificDates(index);
                console.log(`✅ Règle ${index} - ${ruleData.conditions.specificDates.length} dates spécifiques sauvegardées:`, ruleData.conditions.specificDates);
            } else {
                console.log(`📅 Règle ${index} - Mode n'est pas 'specific', pas de sauvegarde de dates spécifiques`);
            }

            tariff.tarifs.grille.push(ruleData);
        });
    }
    
    console.log('Forfait final à sauvegarder:', tariff);
    console.log('=== FIN DEBUG SAUVEGARDE ===');
    
    // Sauvegarder
    let success = false;
    if (editingTariffId) {
        success = TariffManager.update(editingTariffId, tariff);
        editingTariffId = null;
    } else {
        success = TariffManager.add(tariff);
    }
    
    if (success) {
        alert('Forfait sauvegardé avec succès !');
        showAdminTab(0); // Retour à la liste
    } else {
        alert('Erreur lors de la sauvegarde du forfait');
    }
}

function cancelTariffForm() {
    editingTariffId = null;
    showAdminTab(0);
}

function showImportExport() {
    const content = document.getElementById('adminTabContent');
    const isLocalStorageAvailable = TariffManager.isLocalStorageAvailable();
    const storageStatus = isLocalStorageAvailable ? 
        '✅ Stockage persistant activé (localStorage)' : 
        '⚠️ Stockage temporaire (mémoire uniquement)';
    
    content.innerHTML = `
        <div class="storage-status" style="background: ${isLocalStorageAvailable ? '#e8f5e8' : '#fff3cd'}; border: 1px solid ${isLocalStorageAvailable ? '#4caf50' : '#ffc107'}; border-radius: 8px; padding: 15px; margin-bottom: 20px;">
            <h4 style="margin: 0 0 10px 0; color: ${isLocalStorageAvailable ? '#2e7d32' : '#856404'};">
                📊 Statut du stockage
            </h4>
            <p style="margin: 0; color: ${isLocalStorageAvailable ? '#2e7d32' : '#856404'};">
                ${storageStatus}
            </p>
            ${!isLocalStorageAvailable ? `
                <p style="margin: 10px 0 0 0; font-size: 14px; color: var(--warning);">
                    <strong>Note:</strong> Vos forfaits seront perdus lors du rechargement de la page. Exportez-les pour les sauvegarder.
                </p>
            ` : ''}
        </div>
        
        <div class="import-export-section">
            <div class="import-area">
                <h4>📥 Importer des forfaits</h4>
                <p>Importez des forfaits depuis un fichier JSON</p>
                <input type="file" id="importFile" accept=".json" style="display: none;" onchange="handleImport(event)">
                <button onclick="document.getElementById('importFile').click()" style="background: var(--info); margin-top: 15px;">
                    📁 Choisir un fichier
                </button>
                <div id="importStatus" style="margin-top: 15px;"></div>
            </div>
            
            <div class="export-area">
                <h4>📤 Exporter des forfaits</h4>
                <p>Exportez tous vos forfaits vers un fichier JSON</p>
                <button onclick="TariffManager.export()" style="background: var(--success); margin-top: 15px;">
                    💾 Télécharger tous les forfaits
                </button>
                <p style="font-size: 12px; color: var(--text-secondary); margin-top: 10px;">
                    ${TariffManager.load().length} forfait(s) à exporter
                </p>
                ${!isLocalStorageAvailable ? `
                    <p style="font-size: 12px; color: var(--danger); margin-top: 5px;">
                        ⚠️ Exportation recommandée pour sauvegarder vos forfaits
                    </p>
                ` : ''}
            </div>
        </div>
    `;
}

function handleImport(event) {
    const file = event.target.files[0];
    const statusDiv = document.getElementById('importStatus');
    
    if (!file) return;
    
    statusDiv.innerHTML = '<p style="color: var(--warning);">⏳ Import en cours...</p>';
    
    TariffManager.import(file)
        .then(addedCount => {
            statusDiv.innerHTML = `<p style="color: var(--success);">✅ ${addedCount} forfait(s) importé(s) avec succès !</p>`;
            // Recharger la liste si on est sur l'onglet liste
            if (currentAdminTab === 0) {
                setTimeout(() => showAdminTab(0), 1000);
            }
        })
        .catch(error => {
            statusDiv.innerHTML = `<p style="color: var(--danger);">❌ Erreur: ${error.message}</p>`;
        });
    
    // Reset du champ file
    event.target.value = '';
}

function addTariffRule() {
    const container = document.getElementById('rulesContainer');
    const ruleIndex = container.children.length;
    
    const ruleHtml = `
        <div class="rule-editor" data-rule-index="${ruleIndex}">
            <div class="rule-header">
                <h5>📋 Règle ${ruleIndex + 1}</h5>
                <div style="display: flex; gap: 10px;">
                    <button type="button" onclick="duplicateRule(${ruleIndex})"
                            style="background: var(--info); color: white; border: none; padding: 5px 10px; border-radius: 5px; cursor: pointer;">
                        📋 Dupliquer
                    </button>
                    <button type="button" onclick="removeRule(${ruleIndex})"
                            style="background: var(--danger); color: white; border: none; padding: 5px 10px; border-radius: 5px; cursor: pointer;">
                        🗑️ Supprimer
                    </button>
                </div>
            </div>
            
            <div class="form-group">
                <label>Nom de la règle</label>
                <input type="text" id="ruleName${ruleIndex}" placeholder="Ex: Jours spéciaux Oh Energy, Nuit semaine...">
            </div>
            
            <div class="form-group">
                <label>Prix (€/kWh) *</label>
                <input type="number" id="rulePrice${ruleIndex}" step="0.0001" required placeholder="Ex: 0.1650">
            </div>
            
            <!-- NOUVEAU : Sélecteur de mode de dates -->
            <div class="form-group">
                <label>Type de planification</label>
                <select id="dateMode${ruleIndex}" onchange="toggleDateMode(${ruleIndex})">
                    <option value="general">Conditions générales (jours/mois/saisons)</option>
                    <option value="specific">Jours spécifiques (dates exactes)</option>
                </select>
            </div>
            
            <div class="rule-conditions">
                <div class="condition-group">
                    <label>Heures d'application</label>
                    <div id="hoursContainer${ruleIndex}">
                        <div class="controls">
                            <div class="control-group">
                                <label>Début</label>
                                <input type="time" id="hourStart${ruleIndex}_0" value="23:00">
                            </div>
                            <div class="control-group">
                                <label>Fin</label>
                                <input type="time" id="hourEnd${ruleIndex}_0" value="23:00">
                            </div>
                            <div class="control-group" style="display: flex; align-items: center; gap: 5px; margin-top: 25px;">
                                <input type="checkbox" id="hourNextDay${ruleIndex}_0" style="width: auto; margin: 0;">
                                <label for="hourNextDay${ruleIndex}_0" style="margin: 0; font-size: 11px; color: var(--text-secondary);">J+1</label>
                            </div>
                            <div class="control-group">
                                <button type="button" onclick="addHourRange(${ruleIndex})" style="background: var(--info); font-size: 12px; padding: 8px;">➕ Plage</button>
                            </div>
                        </div>
                    </div>
                    <small style="color: var(--text-secondary); display: block; margin-top: 5px;">💡 Cochez "J+1" si la plage se termine le lendemain (ex: 22h-6h)</small>
                </div>
                
                <!-- Mode général (existant) -->
                <div id="generalConditions${ruleIndex}" class="general-conditions">
                    <div class="condition-group">
                        <label>Jours de la semaine</label>
                        <select id="ruleDays${ruleIndex}" multiple style="height: 120px;">
                            <option value="lundi">Lundi</option>
                            <option value="mardi">Mardi</option>
                            <option value="mercredi">Mercredi</option>
                            <option value="jeudi">Jeudi</option>
                            <option value="vendredi">Vendredi</option>
                            <option value="samedi">Samedi</option>
                            <option value="dimanche">Dimanche</option>
                            <option value="toute" selected>Tous les jours</option>
                        </select>
                        <small style="color: var(--text-secondary);">Maintenez Ctrl/Cmd pour sélectionner plusieurs jours</small>
                    </div>
                    
                    <div class="condition-group">
                        <label>Saisons</label>
                        <select id="ruleSeasons${ruleIndex}" multiple style="height: 100px;">
                            <option value="printemps">Printemps</option>
                            <option value="ete">Été</option>
                            <option value="automne">Automne</option>
                            <option value="hiver">Hiver</option>
                            <option value="toute" selected>Toute l'année</option>
                        </select>
                        <small style="color: var(--text-secondary);">Maintenez Ctrl/Cmd pour sélectionner plusieurs saisons</small>
                    </div>
                    
                    <div class="condition-group">
                        <label>Mois spécifiques</label>
                        <select id="ruleMonths${ruleIndex}" multiple style="height: 120px;">
                            <option value="janvier">Janvier</option>
                            <option value="fevrier">Février</option>
                            <option value="mars">Mars</option>
                            <option value="avril">Avril</option>
                            <option value="mai">Mai</option>
                            <option value="juin">Juin</option>
                            <option value="juillet">Juillet</option>
                            <option value="aout">Août</option>
                            <option value="septembre">Septembre</option>
                            <option value="octobre">Octobre</option>
                            <option value="novembre">Novembre</option>
                            <option value="decembre">Décembre</option>
                            <option value="tous" selected>Tous les mois</option>
                        </select>
                        <small style="color: var(--text-secondary);">Maintenez Ctrl/Cmd pour sélectionner plusieurs mois</small>
                    </div>
                </div>
                
                <!-- NOUVEAU : Mode dates spécifiques -->
                <div id="specificConditions${ruleIndex}" class="specific-conditions" style="display: none;">
                    <div class="condition-group specific-dates-group">
                        <label>📅 Jours spécifiques (Oh Energy, événements...)</label>
                        <div style="background: var(--gray-100); border: 1px solid var(--warning); border-radius: 5px; padding: 10px; margin-bottom: 15px;">
                            <small style="color: var(--warning);">
                                <strong>💡 Astuce :</strong> Parfait pour les 15 jours spéciaux d'Oh Energy ou les jours Tempo personnalisés
                            </small>
                        </div>

                        <!-- Champ caché pour stocker les dates au format JSON -->
                        <input type="hidden" id="specificDatesData${ruleIndex}" value="[]">

                        <div style="margin-top: 15px;">
                            <button type="button" onclick="showCalendarPicker(${ruleIndex})"
                                    style="background: var(--info); color: white; border: none; padding: 8px 12px; border-radius: 5px; font-size: 12px;">
                                📅 Calendrier
                            </button>
                            <button type="button" onclick="loadOhEnergyDates(${ruleIndex})"
                                    style="background: var(--secondary); color: white; border: none; padding: 8px 12px; border-radius: 5px; font-size: 12px; margin-left: 10px;">
                                🔮 Charger exemple Oh Energy 2024
                            </button>
                            <button type="button" onclick="clearAllDates(${ruleIndex})"
                                    style="background: var(--danger); color: white; border: none; padding: 8px 12px; border-radius: 5px; font-size: 12px; margin-left: 10px;">
                                🗑️ Tout effacer
                            </button>
                        </div>

                        <div id="datesPreview${ruleIndex}" style="margin-top: 15px; padding: 10px; background: var(--gray-50); border-radius: 5px; display: none;">
                            <strong>Dates configurées :</strong>
                            <div id="datesPreviewList${ruleIndex}" style="margin-top: 5px; font-size: 12px;"></div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    container.insertAdjacentHTML('beforeend', ruleHtml);
}
// NOUVELLE FONCTION : Basculer entre mode général et spécifique
function toggleDateMode(ruleIndex) {
    const mode = document.getElementById(`dateMode${ruleIndex}`).value;
    const generalConditions = document.getElementById(`generalConditions${ruleIndex}`);
    const specificConditions = document.getElementById(`specificConditions${ruleIndex}`);
    
    if (mode === 'specific') {
        generalConditions.style.display = 'none';
        specificConditions.style.display = 'block';
        updateDatesPreview(ruleIndex);
    } else {
        generalConditions.style.display = 'block';
        specificConditions.style.display = 'none';
    }
}

// Fonction updateDatesPreview - Afficher l'aperçu des dates depuis le champ hidden
function updateDatesPreview(ruleIndex) {
    const dataField = document.getElementById(`specificDatesData${ruleIndex}`);
    const preview = document.getElementById(`datesPreview${ruleIndex}`);
    const previewList = document.getElementById(`datesPreviewList${ruleIndex}`);

    if (!dataField || !preview || !previewList) return;

    try {
        const dates = JSON.parse(dataField.value || '[]');

        if (dates.length === 0) {
            preview.style.display = 'none';
            return;
        }

        preview.style.display = 'block';
        const sortedDates = dates.sort();

        previewList.innerHTML = sortedDates.map(date => {
            const formatted = new Date(date).toLocaleDateString('fr-FR', {
                weekday: 'short',
                day: '2-digit',
                month: 'short',
                year: 'numeric'
            });
            return `<span style="display: inline-block; background: var(--info); color: white; padding: 3px 8px; border-radius: 3px; margin: 2px; font-size: 11px;">${formatted}</span>`;
        }).join('');

        previewList.innerHTML += `<br><small style="color: var(--text-secondary); margin-top: 5px; display: block;">Total : ${dates.length} date(s)</small>`;
    } catch (e) {
        console.error('Erreur parsing dates:', e);
    }
}

// Fonction pour définir les dates (utilisée par calendar et autres boutons)
function setSpecificDates(ruleIndex, datesArray) {
    const dataField = document.getElementById(`specificDatesData${ruleIndex}`);
    if (!dataField) return;

    const sortedDates = datesArray.sort();
    dataField.value = JSON.stringify(sortedDates);
    updateDatesPreview(ruleIndex);
}

// Fonction pour récupérer les dates
function getSpecificDates(ruleIndex) {
    const dataField = document.getElementById(`specificDatesData${ruleIndex}`);
    if (!dataField) return [];

    try {
        return JSON.parse(dataField.value || '[]');
    } catch (e) {
        return [];
    }
}

// NOUVELLE FONCTION : Charger les dates d'exemple Oh Energy
function loadOhEnergyDates(ruleIndex) {
    // Exemple de 15 jours spéciaux pour 2024 (à adapter selon Oh Energy)
    const ohEnergyDates = [
        "2024-01-15", "2024-02-12", "2024-03-18", "2024-04-22", "2024-05-20",
        "2024-06-17", "2024-07-15", "2024-08-19", "2024-09-16", "2024-10-21",
        "2024-11-18", "2024-12-02", "2024-12-09", "2024-12-16", "2024-12-23"
    ];

    setSpecificDates(ruleIndex, ohEnergyDates);
    alert(`✅ ${ohEnergyDates.length} dates d'exemple Oh Energy chargées !`);
}

// NOUVELLE FONCTION : Effacer toutes les dates
function clearAllDates(ruleIndex) {
    if (confirm('Êtes-vous sûr de vouloir effacer toutes les dates ?')) {
        setSpecificDates(ruleIndex, []);
    }
}

// FONCTION MODIFIÉE : Évaluation des règles avec dates spécifiques
function ruleApplies(date, conditions) {
    if (!conditions) return true;

    // NOUVEAU : Vérification des dates spécifiques avec gestion J+1
    if (conditions.specificDates && conditions.specificDates.length > 0) {
        const dateStr = date.toISOString().split('T')[0]; // Format YYYY-MM-DD
        const isSpecificDate = conditions.specificDates.includes(dateStr);

        // Vérifier si c'est le jour suivant d'une date spécifique (pour les plages +1)
        const prevDay = new Date(date);
        prevDay.setDate(prevDay.getDate() - 1);
        const prevDayStr = prevDay.toISOString().split('T')[0];
        const isPreviousDaySpecific = conditions.specificDates.includes(prevDayStr);

        // Si ce n'est ni une date spécifique ni J+1 d'une date spécifique
        if (!isSpecificDate && !isPreviousDaySpecific) {
            return false;
        }

        // Si c'est J+1 (mais pas aussi une date spécifique), on ne vérifie QUE les plages avec +1
        if (isPreviousDaySpecific && !isSpecificDate) {
            if (conditions.heures && conditions.heures.length > 0) {
                const hour = date.getHours();
                const minute = date.getMinutes();
                const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

                let hourMatches = false;
                for (let heure of conditions.heures) {
                    // Ne vérifier que les plages avec +1
                    if (heure.endsWith('+1')) {
                        const cleanHeure = heure.slice(0, -2);
                        const [start, end] = cleanHeure.split('-');
                        // Pour J+1, on vérifie uniquement si l'heure est < end
                        if (timeStr < end) {
                            hourMatches = true;
                            break;
                        }
                    }
                }
                return hourMatches;
            }
            return false; // Pas de plages horaires définies ou pas de plages +1
        }
        // Si c'est une date spécifique, on continue avec les autres vérifications (heures)
    }

    // Vérification des heures (mise à jour pour parser +1)
    if (conditions.heures && conditions.heures.length > 0) {
        const hour = date.getHours();
        const minute = date.getMinutes();
        const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

        let hourMatches = false;
        for (let heure of conditions.heures) {
            // Parser +1
            const hasNextDay = heure.endsWith('+1');
            const cleanHeure = hasNextDay ? heure.slice(0, -2) : heure;
            const [start, end] = cleanHeure.split('-');

            if (hasNextDay) {
                // Pour une plage +1 sur le jour J, vérifier si l'heure est >= start
                if (timeStr >= start) {
                    hourMatches = true;
                    break;
                }
            } else {
                // Logique normale
                if (start > end) {
                    // Période qui traverse minuit (ancien comportement, ne devrait plus arriver avec +1)
                    if (timeStr >= start || timeStr < end) {
                        hourMatches = true;
                        break;
                    }
                } else {
                    if (timeStr >= start && timeStr < end) {
                        hourMatches = true;
                        break;
                    }
                }
            }
        }
        if (!hourMatches) return false;
    }
    
    // Si on a des dates spécifiques, on ignore les autres conditions (jours/mois/saisons)
    if (conditions.specificDates && conditions.specificDates.length > 0) {
        return true;
    }
    
    // Vérifications générales existantes (jours/mois/saisons) - inchangées
    if (conditions.jours && conditions.jours.length > 0 && !conditions.jours.includes('toute')) {
        const dayNames = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
        const dayName = dayNames[date.getDay()];
        if (!conditions.jours.includes(dayName)) return false;
    }
    
    if (conditions.mois && conditions.mois.length > 0 && !conditions.mois.includes('tous')) {
        const monthNames = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 
                          'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
        const monthName = monthNames[date.getMonth()];
        if (!conditions.mois.includes(monthName)) return false;
    }
    
    if (conditions.saisons && conditions.saisons.length > 0 && !conditions.saisons.includes('toute')) {
        const month = date.getMonth();
        let season = '';
        if (month >= 2 && month <= 4) season = 'printemps';
        else if (month >= 5 && month <= 7) season = 'ete';
        else if (month >= 8 && month <= 10) season = 'automne';
        else season = 'hiver';
        if (!conditions.saisons.includes(season)) return false;
    }
    
    return true;
}















function addHourRange(ruleIndex) {
    const container = document.getElementById(`hoursContainer${ruleIndex}`);
    const rangeCount = container.children.length;

    const rangeHtml = `
        <div class="controls">
            <div class="control-group">
                <label>Début</label>
                <input type="time" id="hourStart${ruleIndex}_${rangeCount}" value="12:00">
            </div>
            <div class="control-group">
                <label>Fin</label>
                <input type="time" id="hourEnd${ruleIndex}_${rangeCount}" value="14:00">
            </div>
            <div class="control-group" style="display: flex; align-items: center; gap: 5px; margin-top: 25px;">
                <input type="checkbox" id="hourNextDay${ruleIndex}_${rangeCount}" style="width: auto; margin: 0;">
                <label for="hourNextDay${ruleIndex}_${rangeCount}" style="margin: 0; font-size: 11px; color: var(--text-secondary);">J+1</label>
            </div>
            <div class="control-group">
                <button type="button" onclick="this.parentElement.parentElement.remove()"
                        style="background: var(--danger); font-size: 12px; padding: 8px;">➖ Suppr</button>
            </div>
        </div>
    `;

    container.insertAdjacentHTML('beforeend', rangeHtml);
}

function removeRule(ruleIndex) {
    const allRules = document.querySelectorAll('.rule-editor');
    
    // Vérifier qu'il reste au moins une règle
    if (allRules.length <= 1) {
        alert('⚠️ Impossible de supprimer la dernière règle.\n\nUn forfait avancé doit avoir au moins une règle tarifaire.');
        return;
    }
    
    const rule = document.querySelector(`.rule-editor[data-rule-index="${ruleIndex}"]`);
    if (rule) {
        if (confirm('Êtes-vous sûr de vouloir supprimer cette règle ?')) {
            rule.remove();
            console.log(`✅ Règle ${ruleIndex} supprimée du DOM`);
            
            // 🔥 CORRECTIF : Désactiver temporairement la restauration automatique
            // pour empêcher les règles de revenir depuis le localStorage
            const originalEditingId = editingTariffId;
            editingTariffId = null; // Désactive restoreTariffValues()
            
            // Réactiver après un court délai
            setTimeout(() => {
                editingTariffId = originalEditingId;
            }, 500);
        }
    }
}

function duplicateRule(sourceIndex) {
    console.log(`📋 Duplication de la règle ${sourceIndex}`);

    // Récupérer les valeurs de la règle source
    const sourceName = document.getElementById(`ruleName${sourceIndex}`)?.value || '';
    const sourcePrice = document.getElementById(`rulePrice${sourceIndex}`)?.value || '';
    const sourceDateMode = document.getElementById(`dateMode${sourceIndex}`)?.value || 'general';

    // Récupérer les heures
    const sourceHours = [];
    const hoursContainer = document.getElementById(`hoursContainer${sourceIndex}`);
    if (hoursContainer) {
        const hourRanges = hoursContainer.querySelectorAll('.controls');
        hourRanges.forEach((range, rangeIndex) => {
            const start = document.getElementById(`hourStart${sourceIndex}_${rangeIndex}`)?.value;
            const end = document.getElementById(`hourEnd${sourceIndex}_${rangeIndex}`)?.value;
            const nextDay = document.getElementById(`hourNextDay${sourceIndex}_${rangeIndex}`)?.checked || false;
            if (start && end) {
                sourceHours.push({ start, end, nextDay });
            }
        });
    }

    // Récupérer les jours
    const sourceDays = [];
    const daysSelect = document.getElementById(`ruleDays${sourceIndex}`);
    if (daysSelect) {
        Array.from(daysSelect.selectedOptions).forEach(option => {
            sourceDays.push(option.value);
        });
    }

    // Récupérer les saisons
    const sourceSeasons = [];
    const seasonsSelect = document.getElementById(`ruleSeasons${sourceIndex}`);
    if (seasonsSelect) {
        Array.from(seasonsSelect.selectedOptions).forEach(option => {
            sourceSeasons.push(option.value);
        });
    }

    // Récupérer les mois
    const sourceMonths = [];
    const monthsSelect = document.getElementById(`ruleMonths${sourceIndex}`);
    if (monthsSelect) {
        Array.from(monthsSelect.selectedOptions).forEach(option => {
            sourceMonths.push(option.value);
        });
    }

    // Récupérer les dates spécifiques
    const sourceDates = sourceDateMode === 'specific' ? getSpecificDates(sourceIndex) : [];

    // Créer la nouvelle règle
    addTariffRule();

    // Attendre que la nouvelle règle soit créée
    setTimeout(() => {
        const newIndex = document.querySelectorAll('.rule-editor').length - 1;
        console.log(`📋 Pré-remplissage de la règle ${newIndex} avec les valeurs de la règle ${sourceIndex}`);

        // Remplir le nom avec " - Copie"
        const nameInput = document.getElementById(`ruleName${newIndex}`);
        if (nameInput) {
            nameInput.value = sourceName + ' - Copie';
        }

        // Remplir le prix
        const priceInput = document.getElementById(`rulePrice${newIndex}`);
        if (priceInput) {
            priceInput.value = sourcePrice;
        }

        // Définir le mode de date
        const dateModeSelect = document.getElementById(`dateMode${newIndex}`);
        if (dateModeSelect) {
            dateModeSelect.value = sourceDateMode;
            toggleDateMode(newIndex);

            // Si mode spécifique, attendre que le basculement soit fait
            if (sourceDateMode === 'specific' && sourceDates.length > 0) {
                setTimeout(() => {
                    setSpecificDates(newIndex, sourceDates);
                }, 100);
            }
        }

        // Ajouter les plages horaires
        if (sourceHours.length > 0) {
            const hoursContainer = document.getElementById(`hoursContainer${newIndex}`);
            if (hoursContainer) {
                hoursContainer.innerHTML = '';
                sourceHours.forEach((hour, hourIndex) => {
                    const rangeHtml = `
                        <div class="controls">
                            <div class="control-group">
                                <label>Début</label>
                                <input type="time" id="hourStart${newIndex}_${hourIndex}" value="${hour.start}">
                            </div>
                            <div class="control-group">
                                <label>Fin</label>
                                <input type="time" id="hourEnd${newIndex}_${hourIndex}" value="${hour.end}">
                            </div>
                            <div class="control-group" style="display: flex; align-items: center; gap: 5px; margin-top: 25px;">
                                <input type="checkbox" id="hourNextDay${newIndex}_${hourIndex}" ${hour.nextDay ? 'checked' : ''} style="width: auto; margin: 0;">
                                <label for="hourNextDay${newIndex}_${hourIndex}" style="margin: 0; font-size: 11px; color: var(--text-secondary);">J+1</label>
                            </div>
                            <div class="control-group">
                                ${hourIndex === 0 ?
                                    `<button type="button" onclick="addHourRange(${newIndex})" style="background: var(--info); font-size: 12px; padding: 8px;">➕ Plage</button>` :
                                    `<button type="button" onclick="this.parentElement.parentElement.remove()" style="background: var(--danger); font-size: 12px; padding: 8px;">➖ Suppr</button>`
                                }
                            </div>
                        </div>
                    `;
                    hoursContainer.insertAdjacentHTML('beforeend', rangeHtml);
                });
            }
        }

        // Sélectionner les jours
        if (sourceDays.length > 0) {
            setTimeout(() => {
                const daysSelect = document.getElementById(`ruleDays${newIndex}`);
                if (daysSelect) {
                    Array.from(daysSelect.options).forEach(option => {
                        option.selected = sourceDays.includes(option.value);
                    });
                }
            }, 50);
        }

        // Sélectionner les saisons
        if (sourceSeasons.length > 0) {
            setTimeout(() => {
                const seasonsSelect = document.getElementById(`ruleSeasons${newIndex}`);
                if (seasonsSelect) {
                    Array.from(seasonsSelect.options).forEach(option => {
                        option.selected = sourceSeasons.includes(option.value);
                    });
                }
            }, 50);
        }

        // Sélectionner les mois
        if (sourceMonths.length > 0) {
            setTimeout(() => {
                const monthsSelect = document.getElementById(`ruleMonths${newIndex}`);
                if (monthsSelect) {
                    Array.from(monthsSelect.options).forEach(option => {
                        option.selected = sourceMonths.includes(option.value);
                    });
                }
            }, 50);
        }

        console.log(`✅ Règle ${newIndex} créée et pré-remplie avec succès`);
    }, 100);
}

function updateProviderDisplay() {
    const providerSelect = document.getElementById('tariffProvider');
    const preview = document.getElementById('providerPreview');
    const providers = TariffManager.loadProviders();
    
    if (!providerSelect || !preview) return;
    
    const selectedProviderId = providerSelect.value;
    const provider = providers.find(p => p.id === selectedProviderId);
    
    if (provider) {
        preview.style.display = 'block';
        preview.style.background = `linear-gradient(135deg, ${provider.couleur}15, ${provider.couleur}05)`;
        preview.style.borderLeft = `3px solid ${provider.couleur}`;
        preview.innerHTML = `
            <div style="display: flex; align-items: center; gap: 10px;">
                <span style="font-size: 20px;">${provider.logo}</span>
                <span style="color: ${provider.couleur}; font-weight: 600;">${provider.nom}</span>
            </div>
        `;
    } else {
        preview.style.display = 'none';
    }
}

function showProviderManager() {
    const providers = TariffManager.loadProviders();
    const content = document.getElementById('adminTabContent');
    
    let html = `
        <div class="controls" style="margin-bottom: 30px;">
            <div class="control-group">
                <button type="button" onclick="showAdminTab(0)" style="background: var(--gray-500);">
                    ← Retour aux forfaits
                </button>
            </div>
            <div class="control-group">
                <button onclick="showAddProviderForm()" style="background: var(--success);">
                    ➕ Nouveau Fournisseur
                </button>
            </div>
        </div>

        <div id="providerFormContainer" style="display: none; margin-bottom: 30px;"></div>
    `;
    
    if (providers.length === 0) {
        html += `
            <div style="text-align: center; padding: 40px; background: var(--gray-50); border-radius: 8px; border: 2px dashed var(--border-color);">
                <h4 style="color: var(--text-secondary); margin-bottom: 15px;">🏢 Aucun fournisseur configuré</h4>
                <p style="color: var(--text-secondary); margin-bottom: 20px;">
                    Commencez par créer votre premier fournisseur d'énergie pour organiser vos forfaits
                </p>
                <button onclick="showAddProviderForm()" style="background: var(--success); color: white; border: none; padding: 12px 24px; border-radius: 5px; cursor: pointer; font-size: 16px;">
                    ➕ Créer mon premier fournisseur
                </button>
            </div>
        `;
    } else {
        html += `<div class="providers-grid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 20px;">`;
        
        providers.forEach(provider => {
            const tariffCount = TariffManager.load().filter(t => t.fournisseurId === provider.id).length;
        
            html += `
                <div class="provider-card" style="
                    background: linear-gradient(135deg, ${provider.couleur}15, ${provider.couleur}05);
                    border: 1px solid ${provider.couleur}30;
                    border-left: 4px solid ${provider.couleur};
                    border-radius: 8px;
                    padding: 20px;
                    position: relative;
                ">
                    <div style="display: flex; align-items: center; gap: 15px; margin-bottom: 15px;">
                        <span style="font-size: 32px;">${provider.logo}</span>
                        <div style="flex: 1;">
                            <h4 style="margin: 0; color: ${provider.couleur}; font-size: 18px;">${provider.nom}</h4>
                            <p style="margin: 5px 0 0 0; color: var(--text-secondary); font-size: 14px;">
                                ${tariffCount} forfait(s) associé(s)
                            </p>
                        </div>
                    </div>
                    
                    <div style="background: white; padding: 10px; border-radius: 5px; margin-bottom: 15px;">
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <div style="width: 20px; height: 20px; background: ${provider.couleur}; border-radius: 3px;"></div>
                            <span style="font-size: 12px; color: var(--text-secondary);">Couleur: ${provider.couleur}</span>
                        </div>
                    </div>
                    
                    <div style="display: flex; gap: 10px;">
                        <button onclick="editProvider('${provider.id}')" 
                                style="background: var(--info); color: white; border: none; padding: 8px 12px; border-radius: 5px; cursor: pointer; font-size: 12px;">
                            ✏️ Modifier
                        </button>
                        <button onclick="deleteProvider('${provider.id}')" 
                                style="background: var(--danger); color: white; border: none; padding: 8px 12px; border-radius: 5px; cursor: pointer; font-size: 12px;">
                            🗑️ Supprimer
                        </button>
                    </div>
                </div>
            `;
        });
        
        html += '</div>';
    }
    
    content.innerHTML = html;
}

function showAddProviderForm(provider = null) {
    const isEditing = !!provider;
    const container = document.getElementById('providerFormContainer');
    
    container.style.display = 'block';
    container.innerHTML = `
        <div style="background: var(--gray-50); border: 1px solid var(--border-color); border-radius: 8px; padding: 20px;">
            <h4>${isEditing ? '✏️ Modifier le fournisseur' : '➕ Ajouter un nouveau fournisseur'}</h4>
            <form onsubmit="saveProvider(event, ${isEditing ? `'${provider.id}'` : 'null'})">
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px;">
                    <div>
                        <label>Nom du fournisseur *</label>
                        <input type="text" id="providerName" required value="${provider?.nom || ''}" 
                               placeholder="Ex: Mon Fournisseur Local">
                    </div>
                    <div>
                        <label>Emoji/Logo</label>
                        <input type="text" id="providerLogo" value="${provider?.logo || '⚡'}" 
                               placeholder="⚡" maxlength="2">
                    </div>
                </div>
                
                <div style="margin-bottom: 20px;">
                    <label>Couleur du thème</label>
                    <div style="display: flex; gap: 10px; align-items: center;">
                        <input type="color" id="providerColor" value="${provider?.couleur || '#3498db'}" 
                               style="width: 50px; height: 35px; border: none; border-radius: 5px;">
                        <input type="text" id="providerColorText" value="${provider?.couleur || '#3498db'}" 
                               placeholder="#3498db" pattern="^#[0-9A-Fa-f]{6}$">
                    </div>
                </div>
                
                <div id="providerPreviewForm" style="margin-bottom: 20px; padding: 15px; border-radius: 5px;"></div>
                
                <div style="display: flex; gap: 10px;">
                    <button type="submit" style="background: var(--success); color: white; border: none; padding: 10px 20px; border-radius: 5px; cursor: pointer;">
                        💾 ${isEditing ? 'Modifier' : 'Ajouter'}
                    </button>
                    <button type="button" onclick="hideProviderForm()" 
                            style="background: var(--gray-500); color: white; border: none; padding: 10px 20px; border-radius: 5px; cursor: pointer;">
                        ❌ Annuler
                    </button>
                </div>
            </form>
        </div>
    `;
    
    // Synchroniser les champs couleur
    const colorInput = document.getElementById('providerColor');
    const colorTextInput = document.getElementById('providerColorText');
    
    colorInput.addEventListener('change', () => {
        colorTextInput.value = colorInput.value;
        updateProviderPreview();
    });
    
    colorTextInput.addEventListener('input', () => {
        if (/^#[0-9A-Fa-f]{6}$/.test(colorTextInput.value)) {
            colorInput.value = colorTextInput.value;
        }
        updateProviderPreview();
    });
    
    // Mise à jour en temps réel de la prévisualisation
    document.getElementById('providerName').addEventListener('input', updateProviderPreview);
    document.getElementById('providerLogo').addEventListener('input', updateProviderPreview);
    
    updateProviderPreview();
}

function updateProviderPreview() {
    const preview = document.getElementById('providerPreviewForm');
    const name = document.getElementById('providerName').value || 'Nom du fournisseur';
    const logo = document.getElementById('providerLogo').value || '⚡';
    const color = document.getElementById('providerColorText').value || '#3498db';
    
    if (preview) {
        preview.style.background = `linear-gradient(135deg, ${color}15, ${color}05)`;
        preview.style.borderLeft = `3px solid ${color}`;
        preview.innerHTML = `
            <div style="display: flex; align-items: center; gap: 10px;">
                <span style="font-size: 24px;">${logo}</span>
                <span style="color: ${color}; font-weight: 600; font-size: 16px;">${name}</span>
                <span style="color: var(--text-secondary); font-size: 12px; margin-left: auto;">Aperçu</span>
            </div>
        `;
    }
}

function hideProviderForm() {
    const container = document.getElementById('providerFormContainer');
    container.style.display = 'none';
}

function saveProvider(event, editingId = null) {
    event.preventDefault();
    
    const provider = {
        nom: document.getElementById('providerName').value,
        logo: document.getElementById('providerLogo').value || '⚡',
        couleur: document.getElementById('providerColorText').value || '#3498db'
    };
    
    let success = false;
    if (editingId) {
        success = TariffManager.updateProvider(editingId, provider);
    } else {
        success = TariffManager.addProvider(provider);
    }
    
    if (success) {
        alert('Fournisseur sauvegardé avec succès !');
        hideProviderForm();
        showProviderManager(); // Recharger la liste
    } else {
        alert('Erreur lors de la sauvegarde du fournisseur');
    }
}

function editProvider(id) {
    const providers = TariffManager.loadProviders();
    const provider = providers.find(p => p.id === id);
    if (provider) {
        showAddProviderForm(provider);
    }
}

function deleteProvider(id) {
    const providers = TariffManager.loadProviders();
    const provider = providers.find(p => p.id === id);
    const tariffCount = TariffManager.load().filter(t => t.fournisseurId === id).length;
    
    if (tariffCount > 0) {
        alert(`Impossible de supprimer ce fournisseur car ${tariffCount} forfait(s) y sont associé(s). Supprimez d'abord les forfaits.`);
        return;
    }
    
    if (provider && confirm(`Êtes-vous sûr de vouloir supprimer le fournisseur "${provider.nom}" ?`)) {
        if (TariffManager.deleteProvider(id)) {
            showProviderManager(); // Recharger la liste
        } else {
            alert('Erreur lors de la suppression du fournisseur');
        }
    }
}

// === VÉRIFICATION DE COUVERTURE DES RÈGLES ===

function checkRulesCoverage(grille) {
    console.log('🔍 Vérification EXHAUSTIVE (365 jours × 24h = 8760 créneaux)...');
    console.log('Grille reçue:', grille);

    if (!grille || grille.length === 0) {
        console.log('❌ Aucune règle trouvée');
        return {
            complete: false,
            message: "❌ Aucune règle définie !\n\nVous devez créer au moins une règle tarifaire.",
            stats: { totalRules: 0, coveredSlots: 0, totalSlots: 0 }
        };
    }

    console.log(`📋 ${grille.length} règle(s) à analyser sur TOUTES les heures de l'année`);

    // NOUVELLE VÉRIFICATION : Détecter les chevauchements entre dates spécifiques (dates + horaires)
    console.log('🔍 Vérification des chevauchements entre dates spécifiques (dates + horaires)...');

    // Fonction helper pour vérifier si deux plages horaires se chevauchent
    function timeRangesOverlap(range1, range2) {
        // Format: "HH:MM-HH:MM" ou "HH:MM-HH:MM+1"

        // Parser +1 pour chaque plage
        const hasNextDay1 = range1.endsWith('+1');
        const hasNextDay2 = range2.endsWith('+1');
        const cleanRange1 = hasNextDay1 ? range1.slice(0, -2) : range1;
        const cleanRange2 = hasNextDay2 ? range2.slice(0, -2) : range2;

        const [start1Str, end1Str] = cleanRange1.split('-');
        const [start2Str, end2Str] = cleanRange2.split('-');

        const start1 = start1Str.split(':').reduce((h, m) => parseInt(h) * 60 + parseInt(m));
        const end1 = end1Str.split(':').reduce((h, m) => parseInt(h) * 60 + parseInt(m));
        const start2 = start2Str.split(':').reduce((h, m) => parseInt(h) * 60 + parseInt(m));
        const end2 = end2Str.split(':').reduce((h, m) => parseInt(h) * 60 + parseInt(m));

        // Si les deux plages ont +1 : vérifier chevauchement sur J et J+1
        if (hasNextDay1 && hasNextDay2) {
            // Sur J : les deux plages vont de leur start à 23:59
            const overlapOnJ = start1 < 1440 && start2 < 1440; // 1440 = 23:59
            // Sur J+1 : les deux plages vont de 00:00 à leur end
            const overlapOnJ1 = end1 > 0 && end2 > 0 && end1 > 0 && end2 > 0;
            return overlapOnJ || (overlapOnJ1 && (end1 > 0 && end2 > 0 && (start1 >= 0 || start2 >= 0)));
        }

        // Si une seule plage a +1 : vérifier chevauchement uniquement sur J
        if (hasNextDay1) {
            // range1 sur J : de start1 à 23:59
            // range2 sur J : de start2 à end2 (ou jusqu'à 23:59 si traverse minuit)
            if (start2 > end2) { // range2 traverse minuit (ancien format)
                // range2 couvre start2 à 23:59 et 00:00 à end2
                return start1 < 1440 && start2 < 1440; // Les deux ont une partie après start
            } else {
                // range2 couvre start2 à end2
                return start1 < end2 && start2 < 1440;
            }
        }

        if (hasNextDay2) {
            // range2 sur J : de start2 à 23:59
            // range1 sur J : de start1 à end1
            if (start1 > end1) { // range1 traverse minuit (ancien format)
                return start2 < 1440 && start1 < 1440;
            } else {
                return start2 < end1 && start1 < 1440;
            }
        }

        // Aucune plage n'a +1 : logique normale
        if (start1 > end1 || start2 > end2) {
            // Au moins une plage traverse minuit (ancien comportement)
            if (start1 > end1 && start2 > end2) {
                // Les deux traversent minuit : toujours un chevauchement
                return true;
            }
            if (start1 > end1) {
                // range1 traverse minuit
                return start1 < end2 || start2 < end1 || end2 > start1;
            }
            if (start2 > end2) {
                // range2 traverse minuit
                return start2 < end1 || start1 < end2 || end1 > start2;
            }
        }

        // Logique normale : début1 < fin2 ET début2 < fin1
        return start1 < end2 && start2 < end1;
    }

    const dateToRules = new Map(); // Map: date -> [règles qui utilisent cette date]

    grille.forEach((rule, index) => {
        if (rule.conditions && rule.conditions.specificDates && rule.conditions.specificDates.length > 0) {
            rule.conditions.specificDates.forEach(date => {
                if (!dateToRules.has(date)) {
                    dateToRules.set(date, []);
                }

                // Récupérer les plages horaires (ou toute la journée si non défini)
                const heures = rule.conditions.heures && rule.conditions.heures.length > 0
                    ? rule.conditions.heures
                    : ['00:00-23:59']; // Si pas d'horaires = toute la journée

                dateToRules.get(date).push({
                    index,
                    nom: rule.nom,
                    heures: heures
                });
            });
        }
    });

    // Chercher les chevauchements de dates + horaires
    const overlappingDates = [];
    dateToRules.forEach((rules, date) => {
        if (rules.length > 1) {
            // Comparer les plages horaires entre toutes les règles pour cette date
            const conflicts = [];

            for (let i = 0; i < rules.length; i++) {
                for (let j = i + 1; j < rules.length; j++) {
                    const rule1 = rules[i];
                    const rule2 = rules[j];

                    // Vérifier si au moins une plage horaire chevauche
                    for (let plage1 of rule1.heures) {
                        for (let plage2 of rule2.heures) {
                            if (timeRangesOverlap(plage1, plage2)) {
                                conflicts.push({
                                    rule1: rule1.nom,
                                    rule2: rule2.nom,
                                    plage1: plage1,
                                    plage2: plage2
                                });
                            }
                        }
                    }
                }
            }

            if (conflicts.length > 0) {
                overlappingDates.push({ date, rules, conflicts });
            }
        }
    });

    if (overlappingDates.length > 0) {
        console.log(`❌ ${overlappingDates.length} date(s) avec chevauchements horaires détectée(s)`);
        let message = `❌ CHEVAUCHEMENT DE DATES SPÉCIFIQUES (horaires) !\n\n`;
        message += `🚨 ${overlappingDates.length} date(s) ont des horaires qui se chevauchent :\n\n`;

        // Afficher les exemples (max 10)
        const examples = overlappingDates.slice(0, 10);
        examples.forEach(dup => {
            const dateFormatted = new Date(dup.date).toLocaleDateString('fr-FR', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric'
            });
            message += `📅 ${dateFormatted} :\n`;
            dup.conflicts.forEach(conflict => {
                message += `  ⚠️ "${conflict.rule1}" (${conflict.plage1}) ⟷ "${conflict.rule2}" (${conflict.plage2})\n`;
            });
            message += '\n';
        });

        if (overlappingDates.length > 10) {
            message += `... et ${overlappingDates.length - 10} autres date(s) avec chevauchements\n\n`;
        }

        message += `💡 SOLUTION :\n`;
        message += `Pour une même date spécifique, les horaires ne doivent pas se chevaucher.\n`;
        message += `Tu peux avoir plusieurs règles pour la même date SI les horaires sont différents :\n`;
        message += `• Ajuste les plages horaires pour qu'elles ne se chevauchent pas\n`;
        message += `• Exemple OK : Règle 1 (08:00-12:00) + Règle 2 (14:00-18:00)\n`;
        message += `• Exemple KO : Règle 1 (08:00-14:00) + Règle 2 (12:00-18:00) ← chevauchement !\n`;

        return {
            complete: false,
            message: message,
            stats: {
                totalRules: grille.length,
                coveredSlots: 0,
                totalSlots: 8760,
                uncoveredSlots: 0,
                overlappingSlots: overlappingDates.length,
                coveragePercent: 0
            }
        };
    }

    console.log('✅ Aucun chevauchement entre dates spécifiques détecté');
    
    const uncoveredPeriods = [];
    const overlappingPeriods = [];
    let totalSlots = 0;
    let coveredSlots = 0;
    
    // Tester chaque jour de l'année 2024 (année bissextile pour être complet)
    const startDate = new Date(2024, 0, 1); // 1er janvier 2024
    const endDate = new Date(2024, 11, 31); // 31 décembre 2024
    
    console.log('📅 Début du test EXHAUSTIF (cela peut prendre quelques secondes)...');
    let progressCount = 0;
    
    for (let currentDate = new Date(startDate); currentDate <= endDate; currentDate.setDate(currentDate.getDate() + 1)) {
        const dayName = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'][currentDate.getDay()];
        const monthName = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'][currentDate.getMonth()];
        
        // Tester TOUTES les heures de 0 à 23 pour ce jour
        for (let hour = 0; hour < 24; hour++) {
            const testMoment = new Date(currentDate);
            testMoment.setHours(hour, 0, 0, 0);

            totalSlots++;
            progressCount++;

            // Tester les règles avec PRIORITE : dates spécifiques d'abord
            const specificRules = [];
            const generalRules = [];

            for (let i = 0; i < grille.length; i++) {
                const rule = grille[i];

                if (ruleAppliesForCoverage(testMoment, rule.conditions)) {
                    const ruleInfo = {
                        index: i,
                        nom: rule.nom,
                        prix: rule.prix
                    };

                    // Séparer les règles avec dates spécifiques des règles générales
                    if (rule.conditions && rule.conditions.specificDates && rule.conditions.specificDates.length > 0) {
                        specificRules.push(ruleInfo);
                    } else {
                        generalRules.push(ruleInfo);
                    }
                }
            }

            // PRIORITE : Si une règle avec dates spécifiques s'applique, ignorer les règles générales
            const applicableRules = specificRules.length > 0 ? specificRules : generalRules;

            const periodDesc = `${dayName} ${currentDate.getDate()} ${monthName} à ${hour}:00`;

            if (applicableRules.length === 0) {
                uncoveredPeriods.push(periodDesc);
                
                // Log seulement les premiers problèmes pour ne pas spam la console
                if (uncoveredPeriods.length <= 3) {
                    console.log(`⚠️ Non couvert: ${periodDesc}`);
                }
            } else if (applicableRules.length === 1) {
                coveredSlots++;
            } else {
                // Chevauchement détecté !
                coveredSlots++; // Techniquement couvert
                overlappingPeriods.push({
                    period: periodDesc,
                    rules: applicableRules
                });
                
                // Log seulement les premiers chevauchements
                if (overlappingPeriods.length <= 3) {
                    console.log(`⚠️ Chevauchement: ${periodDesc} - ${applicableRules.length} règles`);
                }
            }
            
            // Log de progression tous les 1000 créneaux
            if (progressCount % 1000 === 0) {
                const percent = Math.round((progressCount / 8760) * 100);
                console.log(`📊 Progression: ${progressCount}/8760 créneaux testés (${percent}%)...`);
            }
        }
    }
    
    console.log(`📊 Test EXHAUSTIF terminé: ${coveredSlots}/${totalSlots} créneaux couverts`);
    console.log(`❌ ${uncoveredPeriods.length} créneaux non couverts`);
    console.log(`⚠️ ${overlappingPeriods.length} chevauchements détectés`);
    
    const coveragePercent = Math.round((coveredSlots / totalSlots) * 100);
    
    // Construire le message d'erreur/succès
    let hasIssues = false;
    let message = '';
    
    if (uncoveredPeriods.length > 0) {
        hasIssues = true;
        message += `❌ COUVERTURE INCOMPLÈTE (${coveragePercent}%)\n\n`;
        message += `🚨 ${uncoveredPeriods.length} heures sans règle sur l'année complète :\n\n`;
        
        // Analyser les types de problèmes
        const problemAnalysis = analyzeCoverageProblems(uncoveredPeriods);
        message += problemAnalysis + '\n';
        
        // Afficher quelques exemples
        const examples = uncoveredPeriods.slice(0, 10);
        message += `📋 Exemples de créneaux non couverts :\n`;
        message += examples.join('\n');
        if (uncoveredPeriods.length > 10) {
            message += `\n... et ${uncoveredPeriods.length - 10} autres heures`;
        }
        message += '\n\n';
    }
    
    if (overlappingPeriods.length > 0) {
        hasIssues = true;
        message += `⚠️ CHEVAUCHEMENTS DÉTECTÉS !\n\n`;
        message += `🔄 ${overlappingPeriods.length} heures avec plusieurs règles :\n\n`;
        
        // Afficher quelques exemples de chevauchements
        const examples = overlappingPeriods.slice(0, 5);
        examples.forEach(overlap => {
            message += `• ${overlap.period} :\n`;
            overlap.rules.forEach(rule => {
                message += `  - "${rule.nom}" (${rule.prix}€/kWh)\n`;
            });
            message += '\n';
        });
        if (overlappingPeriods.length > 5) {
            message += `... et ${overlappingPeriods.length - 5} autres chevauchements\n\n`;
        }
        
        message += `🤔 PROBLÈME : Seule la PREMIÈRE règle sera utilisée !\n\n`;
    }
    
    if (hasIssues) {
        message += `💡 SOLUTIONS :\n`;
        if (uncoveredPeriods.length > 0) {
            message += `• Vérifier vos sélections de mois/saisons\n`;
            message += `• Ajouter une règle "catch-all" (tous jours/mois/saisons)\n`;
            message += `• Étendre les conditions de vos règles existantes\n`;
        }
        if (overlappingPeriods.length > 0) {
            message += `• Ajuster les conditions pour éviter les chevauchements\n`;
            message += `• Utiliser des critères exclusifs entre règles\n`;
        }
        
        return {
            complete: false,
            message: message,
            stats: { 
                totalRules: grille.length, 
                coveredSlots: coveredSlots,
                totalSlots: totalSlots,
                uncoveredSlots: uncoveredPeriods.length,
                overlappingSlots: overlappingPeriods.length,
                coveragePercent: coveragePercent
            }
        };
    }
    
    return {
        complete: true,
        message: "✅ Configuration parfaite sur TOUTE l'année !",
        stats: { 
            totalRules: grille.length, 
            coveredSlots: coveredSlots,
            totalSlots: totalSlots,
            uncoveredSlots: 0,
            overlappingSlots: 0,
            coveragePercent: 100
        }
    };
}

function analyzeCoverageProblems(uncoveredPeriods) {
    const monthCounts = {};
    const seasonCounts = { 'Hiver': 0, 'Printemps': 0, 'Été': 0, 'Automne': 0 };
    const dayCounts = {};
    
    uncoveredPeriods.forEach(period => {
        // Extraire le mois
        const monthMatch = period.match(/(Jan|Fév|Mar|Avr|Mai|Jun|Jul|Aoû|Sep|Oct|Nov|Déc)/);
        if (monthMatch) {
            const month = monthMatch[1];
            monthCounts[month] = (monthCounts[month] || 0) + 1;
            
            // Déterminer la saison
            const winterMonths = ['Déc', 'Jan', 'Fév'];
            const springMonths = ['Mar', 'Avr', 'Mai'];
            const summerMonths = ['Jun', 'Jul', 'Aoû'];
            const autumnMonths = ['Sep', 'Oct', 'Nov'];
            
            if (winterMonths.includes(month)) seasonCounts['Hiver']++;
            else if (springMonths.includes(month)) seasonCounts['Printemps']++;
            else if (summerMonths.includes(month)) seasonCounts['Été']++;
            else if (autumnMonths.includes(month)) seasonCounts['Automne']++;
        }
        
        // Extraire le jour
        const dayMatch = period.match(/(Lundi|Mardi|Mercredi|Jeudi|Vendredi|Samedi|Dimanche)/);
        if (dayMatch) {
            const day = dayMatch[1];
            dayCounts[day] = (dayCounts[day] || 0) + 1;
        }
    });
    
    let analysis = '🔍 ANALYSE DES PROBLÈMES :\n';
    
    // Problèmes de saisons
    const problemSeasons = Object.entries(seasonCounts).filter(([season, count]) => count > 50);
    if (problemSeasons.length > 0) {
        analysis += `🌤️ Saisons problématiques : ${problemSeasons.map(([s, c]) => `${s} (${c} créneaux)`).join(', ')}\n`;
    }
    
    // Problèmes de mois
    const problemMonths = Object.entries(monthCounts).filter(([month, count]) => count > 20);
    if (problemMonths.length > 0) {
        analysis += `📅 Mois problématiques : ${problemMonths.map(([m, c]) => `${m} (${c} créneaux)`).join(', ')}\n`;
    }
    
    // Problèmes de jours
    const problemDays = Object.entries(dayCounts).filter(([day, count]) => count > 50);
    if (problemDays.length > 0) {
        analysis += `📆 Jours problématiques : ${problemDays.map(([d, c]) => `${d} (${c} créneaux)`).join(', ')}\n`;
    }
    
    return analysis;
}

function generateSampleDates() {
    const dates = [];
    const year = 2024;
    
    // Générer un échantillon représentatif : 1 heure par jour pour chaque jour de la semaine, chaque mois
    for (let month = 0; month < 12; month++) {
        for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek++) {
            // Trouver le premier jour de ce type dans le mois
            const firstDay = new Date(year, month, 1);
            const dayOffset = (dayOfWeek - firstDay.getDay() + 7) % 7;
            const targetDate = new Date(year, month, 1 + dayOffset);
            
            if (targetDate.getMonth() === month) {
                // Tester plusieurs heures dans la journée
                for (let hour = 0; hour < 24; hour += 6) { // Toutes les 6h
                    dates.push(new Date(year, month, targetDate.getDate(), hour, 0));
                }
            }
        }
    }
    
    return dates;
}

function ruleAppliesForCoverage(date, conditions) {
    if (!conditions) return true;

    // Vérification des dates spécifiques avec gestion J+1
    if (conditions.specificDates && conditions.specificDates.length > 0) {
        const dateStr = date.toISOString().split('T')[0]; // Format YYYY-MM-DD
        const isSpecificDate = conditions.specificDates.includes(dateStr);

        // Vérifier si c'est le jour suivant d'une date spécifique (pour les plages +1)
        const prevDay = new Date(date);
        prevDay.setDate(prevDay.getDate() - 1);
        const prevDayStr = prevDay.toISOString().split('T')[0];
        const isPreviousDaySpecific = conditions.specificDates.includes(prevDayStr);

        // Si ce n'est ni une date spécifique ni J+1 d'une date spécifique
        if (!isSpecificDate && !isPreviousDaySpecific) {
            return false;
        }

        // Si c'est J+1 (mais pas aussi une date spécifique), on ne vérifie QUE les plages avec +1
        if (isPreviousDaySpecific && !isSpecificDate) {
            if (conditions.heures && conditions.heures.length > 0) {
                const hour = date.getHours();
                const minute = date.getMinutes();
                const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

                let hourMatches = false;
                for (let heure of conditions.heures) {
                    // Ne vérifier que les plages avec +1
                    if (heure.endsWith('+1')) {
                        const cleanHeure = heure.slice(0, -2);
                        const [start, end] = cleanHeure.split('-');
                        // Pour J+1, on vérifie uniquement si l'heure est < end
                        if (timeStr < end) {
                            hourMatches = true;
                            break;
                        }
                    }
                }
                return hourMatches;
            }
            return false; // Pas de plages horaires définies ou pas de plages +1
        }
        // Si c'est une date spécifique, on continue avec les vérifications des heures
    }

    // Vérifier les heures (mise à jour pour parser +1)
    if (conditions.heures && conditions.heures.length > 0) {
        const hour = date.getHours();
        const minute = date.getMinutes();
        const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

        let hourMatches = false;
        for (let heure of conditions.heures) {
            // Parser +1
            const hasNextDay = heure.endsWith('+1');
            const cleanHeure = hasNextDay ? heure.slice(0, -2) : heure;
            const [start, end] = cleanHeure.split('-');

            if (hasNextDay) {
                // Pour une plage +1 sur le jour J, vérifier si l'heure est >= start
                if (timeStr >= start) {
                    hourMatches = true;
                    break;
                }
            } else {
                // Logique normale
                if (start > end) {
                    // Période qui traverse minuit (ancien comportement, ne devrait plus arriver avec +1)
                    if (timeStr >= start || timeStr < end) {
                        hourMatches = true;
                        break;
                    }
                } else {
                    if (timeStr >= start && timeStr < end) {
                        hourMatches = true;
                        break;
                    }
                }
            }
        }
        if (!hourMatches) return false;
    }
    
    // Si on a des dates spécifiques, on ignore les autres conditions (jours/mois/saisons)
    if (conditions.specificDates && conditions.specificDates.length > 0) {
        return true;
    }

    // Vérifier les jours
    if (conditions.jours && conditions.jours.length > 0 && !conditions.jours.includes('toute')) {
        const dayNames = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
        const dayName = dayNames[date.getDay()];
        if (!conditions.jours.includes(dayName)) return false;
    }

    // Vérifier les mois
    if (conditions.mois && conditions.mois.length > 0 && !conditions.mois.includes('tous')) {
        const monthNames = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin',
                          'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
        const monthName = monthNames[date.getMonth()];
        if (!conditions.mois.includes(monthName)) return false;
    }

    // Vérifier les saisons
    if (conditions.saisons && conditions.saisons.length > 0 && !conditions.saisons.includes('toute')) {
        const month = date.getMonth();
        let season = '';
        if (month >= 2 && month <= 4) season = 'printemps';
        else if (month >= 5 && month <= 7) season = 'ete';
        else if (month >= 8 && month <= 10) season = 'automne';
        else season = 'hiver';
        if (!conditions.saisons.includes(season)) return false;
    }

    return true;
}

function toggleProviderTariffs(providerId) {
    const tariffsContainer = document.getElementById(`provider-tariffs-${providerId}`);
    const toggleIcon = document.getElementById(`toggle-icon-${providerId}`);
    
    if (!tariffsContainer || !toggleIcon) return;
    
    const isHidden = tariffsContainer.style.display === 'none';
    
    if (isHidden) {
        // Déplier
        tariffsContainer.style.display = 'block';
        toggleIcon.innerHTML = '▼';
        toggleIcon.style.transform = 'rotate(0deg)';

        // Animation d'apparition
        tariffsContainer.style.opacity = '0';
        tariffsContainer.style.maxHeight = '0';
        tariffsContainer.style.overflow = 'hidden';
        tariffsContainer.style.transition = 'all 0.3s ease';

        setTimeout(() => {
            tariffsContainer.style.opacity = '1';
            tariffsContainer.style.maxHeight = '2000px';
        }, 10);

        // Après l'animation, activer le scroll
        setTimeout(() => {
            tariffsContainer.style.overflow = 'auto';
            tariffsContainer.style.maxHeight = '600px';
        }, 320);

        console.log(`📂 Fournisseur ${providerId} déplié`);
    } else {
        // Replier
        tariffsContainer.style.opacity = '0';
        tariffsContainer.style.maxHeight = '0';
        
        setTimeout(() => {
            tariffsContainer.style.display = 'none';
            toggleIcon.innerHTML = '▶';
            toggleIcon.style.transform = 'rotate(0deg)';
        }, 300);
        
        console.log(`📁 Fournisseur ${providerId} replié`);
    }
}

function verifyTariffCoverage() {
    console.log('🔍 Vérification manuelle de la couverture...');
    
    // Récupérer les règles depuis le formulaire (même logique que dans saveTariff)
    const grille = [];
    const rules = document.querySelectorAll('.rule-editor');
    
    console.log(`📋 ${rules.length} règles trouvées dans le formulaire`);
    
    if (rules.length === 0) {
        alert('❌ Aucune règle trouvée !\n\nVeuillez créer au moins une règle tarifaire avant de vérifier la couverture.');
        return;
    }
    
    rules.forEach((rule, index) => {
        const ruleData = {
            nom: document.getElementById(`ruleName${index}`)?.value || `Règle ${index + 1}`,
            prix: parseFloat(document.getElementById(`rulePrice${index}`)?.value || 0),
            conditions: {
                heures: [],
                jours: [],
                saisons: [],
                mois: []
            }
        };
        
        // Récupérer les plages horaires
        const hoursContainer = document.getElementById(`hoursContainer${index}`);
        if (hoursContainer) {
            const hourRanges = hoursContainer.querySelectorAll('.controls');
            hourRanges.forEach((range, rangeIndex) => {
                const start = document.getElementById(`hourStart${index}_${rangeIndex}`)?.value;
                const end = document.getElementById(`hourEnd${index}_${rangeIndex}`)?.value;
                const nextDay = document.getElementById(`hourNextDay${index}_${rangeIndex}`)?.checked;
                if (start && end) {
                    const rangeStr = nextDay ? `${start}-${end}+1` : `${start}-${end}`;
                    ruleData.conditions.heures.push(rangeStr);
                }
            });
        }
        
        // Récupérer les jours sélectionnés
        const daysSelect = document.getElementById(`ruleDays${index}`);
        if (daysSelect) {
            Array.from(daysSelect.selectedOptions).forEach(option => {
                ruleData.conditions.jours.push(option.value);
            });
        }
        
        // Récupérer les saisons sélectionnées
        const seasonsSelect = document.getElementById(`ruleSeasons${index}`);
        if (seasonsSelect) {
            Array.from(seasonsSelect.selectedOptions).forEach(option => {
                ruleData.conditions.saisons.push(option.value);
            });
        }
        
        // Récupérer les mois sélectionnés
        const monthsSelect = document.getElementById(`ruleMonths${index}`);
        if (monthsSelect) {
            Array.from(monthsSelect.selectedOptions).forEach(option => {
                ruleData.conditions.mois.push(option.value);
            });
        }

        // Récupérer les dates spécifiques si le mode est "specific"
        const dateMode = document.getElementById(`dateMode${index}`);
        if (dateMode && dateMode.value === 'specific') {
            ruleData.conditions.specificDates = getSpecificDates(index);
        }

        grille.push(ruleData);
    });
    
    console.log('📊 Grille récupérée:', grille);

    // Compter les jours spécifiques
    let totalSpecificDates = 0;
    const allSpecificDates = new Set();
    grille.forEach(rule => {
        if (rule.conditions.specificDates && rule.conditions.specificDates.length > 0) {
            rule.conditions.specificDates.forEach(date => allSpecificDates.add(date));
            totalSpecificDates += rule.conditions.specificDates.length;
        }
    });
    const uniqueSpecificDates = allSpecificDates.size;

    // Lancer la vérification
    const coverageCheck = checkRulesCoverage(grille);
    console.log('Résultat de la vérification:', coverageCheck);

    // Afficher le résultat
    if (coverageCheck.complete) {
        const specificDatesInfo = uniqueSpecificDates > 0
            ? `\n• ${uniqueSpecificDates} jour(s) spécifique(s) défini(s)`
            : '';
        alert(`✅ CONFIGURATION PARFAITE !\n\n📋 Test EXHAUSTIF réussi :\n• ${coverageCheck.stats.totalRules} règles définies${specificDatesInfo}\n• ${coverageCheck.stats.coveredSlots}/${coverageCheck.stats.totalSlots} heures testées (TOUTE l'année !)\n• ${coverageCheck.stats.coveragePercent}% de couverture\n• 0 chevauchement détecté\n• 0 heure non couverte\n\n🎯 CHAQUE HEURE de l'année est couverte parfaitement !\n\n💡 Vous pouvez sauvegarder en toute confiance.`);
    } else {
        const specificDatesInfo = uniqueSpecificDates > 0
            ? `\n\nℹ️ ${uniqueSpecificDates} jour(s) spécifique(s) détecté(s)`
            : '';
        alert(`❌ PROBLÈME DÉTECTÉ !\n\n${coverageCheck.message}${specificDatesInfo}\n\n🔧 Corrigez ces problèmes avant de sauvegarder pour éviter des erreurs de calcul.`);
    }
}
// Fonctions pour afficher/masquer les champs de supplément
function toggleGreenPrice() {
    const greenCheckbox = document.getElementById("tariffGreen");
    const greenSupplementsGroup = document.getElementById("greenSupplementsGroup");
    if (greenCheckbox && greenSupplementsGroup) {
        greenSupplementsGroup.style.display = greenCheckbox.checked ? "flex" : "none";
    }
}

function toggleVertVolt1Price() {
    const vertVolt1Checkbox = document.getElementById("tariffVertVolt1");
    const vertVolt1SupplementsGroup = document.getElementById("vertVolt1SupplementsGroup");
    if (vertVolt1Checkbox && vertVolt1SupplementsGroup) {
        vertVolt1SupplementsGroup.style.display = vertVolt1Checkbox.checked ? "flex" : "none";
    }
}

function toggleVertVolt2Price() {
    const vertVolt2Checkbox = document.getElementById("tariffVertVolt2");
    const vertVolt2SupplementsGroup = document.getElementById("vertVolt2SupplementsGroup");
    if (vertVolt2Checkbox && vertVolt2SupplementsGroup) {
        vertVolt2SupplementsGroup.style.display = vertVolt2Checkbox.checked ? "flex" : "none";
    }
}
