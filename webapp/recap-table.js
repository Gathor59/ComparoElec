// recap-table.js - Tableau récapitulatif des forfaits

// État du tri
let recapTableSort = {
    column: null,
    direction: 'asc'
};

// Fonction helper pour obtenir les icônes écologiques (3 icônes séparées)
function getEcoIcons(tariff) {
    if (!tariff) {
        return '<div style="display: flex; flex-direction: column; gap: 2px; align-items: center;">-</div>';
    }

    const grayColor = '#9ca3af';
    const greenColor = '#10b981';
    const orangeColor = '#f97316';
    const icons = [];

    // Vérifier les filtres actifs (dans le tableau récap, on utilise les filtres dédiés)
    const filterGreen = document.getElementById('recapFilterGreen')?.checked || false;
    const filterVertVolt1 = document.getElementById('recapFilterVertVolt1')?.checked || false;
    const filterVertVolt2 = document.getElementById('recapFilterVertVolt2')?.checked || false;

    // Icône 100% Électricité Verte
    if (tariff.isGreen) {
        const isPaid = (tariff.greenPrice && tariff.greenPrice > 0) || (tariff.greenKwh && tariff.greenKwh > 0);
        let bgColor = greenColor;
        let title = '100% électricité verte - ';

        if (isPaid) {
            bgColor = filterGreen ? orangeColor : grayColor;

            const priceDetails = [];
            if (tariff.greenPrice && tariff.greenPrice > 0) {
                priceDetails.push(`${tariff.greenPrice.toFixed(2)} €/mois`);
            }
            if (tariff.greenKwh && tariff.greenKwh > 0) {
                priceDetails.push(`${tariff.greenKwh.toFixed(4)} €/kWh`);
            }
            title += filterGreen ? 'Payant - ACTIVÉ : ' + priceDetails.join(' + ') : 'Payant : ' + priceDetails.join(' + ');
        } else {
            title += 'Inclus';
        }
        icons.push(`<span style="display: inline-block; width: 22px; height: 18px; line-height: 18px; text-align: center; background: ${bgColor}; color: white; border-radius: 4px; font-size: 8px; font-weight: 700;" title="${title}">100</span>`);
    } else {
        icons.push(`<span style="display: inline-block; width: 22px; height: 18px; line-height: 18px; text-align: center; color: #d1d5db; font-size: 9px;">-</span>`);
    }

    // Icône VertVolt 1
    if (tariff.vertVolt === 1) {
        const isPaid = (tariff.vertVolt1Price && tariff.vertVolt1Price > 0) || (tariff.vertVolt1Kwh && tariff.vertVolt1Kwh > 0);
        let bgColor = '#22c55e';
        let title = 'VertVolt engagé (niveau 1) - ';

        if (isPaid) {
            bgColor = filterVertVolt1 ? orangeColor : grayColor;

            const priceDetails = [];
            if (tariff.vertVolt1Price && tariff.vertVolt1Price > 0) {
                priceDetails.push(`${tariff.vertVolt1Price.toFixed(2)} €/mois`);
            }
            if (tariff.vertVolt1Kwh && tariff.vertVolt1Kwh > 0) {
                priceDetails.push(`${tariff.vertVolt1Kwh.toFixed(4)} €/kWh`);
            }
            title += filterVertVolt1 ? 'Payant - ACTIVÉ : ' + priceDetails.join(' + ') : 'Payant : ' + priceDetails.join(' + ');
        } else {
            title += 'Inclus';
        }
        icons.push(`<span style="display: inline-block; width: 18px; height: 18px; line-height: 18px; text-align: center; background: ${bgColor}; color: white; border-radius: 50%; font-size: 9px; font-weight: 700;" title="${title}">1</span>`);
    } else {
        icons.push(`<span style="display: inline-block; width: 18px; height: 18px; line-height: 18px; text-align: center; color: #d1d5db; font-size: 9px;">-</span>`);
    }

    // Icône VertVolt 2
    if (tariff.vertVolt === 2) {
        const isPaid = (tariff.vertVolt2Price && tariff.vertVolt2Price > 0) || (tariff.vertVolt2Kwh && tariff.vertVolt2Kwh > 0);
        let bgColor = greenColor;
        let title = 'VertVolt très engagé (niveau 2) - ';

        if (isPaid) {
            bgColor = filterVertVolt2 ? orangeColor : grayColor;

            const priceDetails = [];
            if (tariff.vertVolt2Price && tariff.vertVolt2Price > 0) {
                priceDetails.push(`${tariff.vertVolt2Price.toFixed(2)} €/mois`);
            }
            if (tariff.vertVolt2Kwh && tariff.vertVolt2Kwh > 0) {
                priceDetails.push(`${tariff.vertVolt2Kwh.toFixed(4)} €/kWh`);
            }
            title += filterVertVolt2 ? 'Payant - ACTIVÉ : ' + priceDetails.join(' + ') : 'Payant : ' + priceDetails.join(' + ');
        } else {
            title += 'Inclus';
        }
        icons.push(`<span style="display: inline-block; width: 18px; height: 18px; line-height: 18px; text-align: center; background: ${bgColor}; color: white; border-radius: 50%; font-size: 9px; font-weight: 700;" title="${title}">2</span>`);
    } else {
        icons.push(`<span style="display: inline-block; width: 18px; height: 18px; line-height: 18px; text-align: center; color: #d1d5db; font-size: 9px;">-</span>`);
    }

    return `<div style="display: flex; flex-direction: column; gap: 2px; align-items: center;">${icons.join('')}</div>`;
}

function showRecapTable() {
    const tariffs = TariffManager.load();
    const providers = TariffManager.loadProviders();
    const container = document.getElementById('recapTableContent');

    if (!container) {
        Logger.error('Container recapTableContent non trouvé');
        return;
    }

    if (tariffs.length === 0) {
        container.innerHTML = `
            <div class="no-tariffs">
                <h3>📋 Aucun forfait à afficher</h3>
                <p>Créez vos premiers forfaits pour les voir apparaître dans ce tableau récapitulatif.</p>
                <button onclick="showTab(0)" style="background: linear-gradient(135deg, var(--primary), var(--secondary)); margin-top: 1rem;">
                    ➕ Créer un forfait
                </button>
            </div>
        `;
        return;
    }

    const activeTariffs = tariffs.filter(t => TariffHelper.isActive(t));
    const inactiveTariffs = tariffs.filter(t => !TariffHelper.isActive(t));

    // Appliquer le tri si nécessaire
    if (recapTableSort.column) {
        const sortFunction = (a, b) => {
            let aVal, bVal;

            const aProvider = providers.find(p => p.id === a.fournisseurId);
            const bProvider = providers.find(p => p.id === b.fournisseurId);

            switch(recapTableSort.column) {
                case 'fournisseur':
                    aVal = (aProvider?.nom || a.fournisseur || 'Inconnu').toLowerCase();
                    bVal = (bProvider?.nom || b.fournisseur || 'Inconnu').toLowerCase();
                    break;
                case 'abonnement':
                    aVal = a.tarifs?.abonnement || 0;
                    bVal = b.tarifs?.abonnement || 0;
                    break;
                case 'prixMin':
                    // Récupérer le prix minimum
                    let aPrices = [];
                    let bPrices = [];

                    if (a.type === 'simple' && a.tarifs?.simple) aPrices.push(a.tarifs.simple);
                    if (a.type === 'hc_hp') {
                        if (a.tarifs?.hc) aPrices.push(a.tarifs.hc);
                        if (a.tarifs?.hp) aPrices.push(a.tarifs.hp);
                    }
                    if (a.type === 'advanced' && a.tarifs?.grille) {
                        a.tarifs.grille.forEach(rule => {
                            if (rule.prix) aPrices.push(parseFloat(rule.prix));
                        });
                    }

                    if (b.type === 'simple' && b.tarifs?.simple) bPrices.push(b.tarifs.simple);
                    if (b.type === 'hc_hp') {
                        if (b.tarifs?.hc) bPrices.push(b.tarifs.hc);
                        if (b.tarifs?.hp) bPrices.push(b.tarifs.hp);
                    }
                    if (b.type === 'advanced' && b.tarifs?.grille) {
                        b.tarifs.grille.forEach(rule => {
                            if (rule.prix) bPrices.push(parseFloat(rule.prix));
                        });
                    }

                    aVal = aPrices.length > 0 ? Math.min(...aPrices) : 0;
                    bVal = bPrices.length > 0 ? Math.min(...bPrices) : 0;
                    break;
                case 'regles':
                    aVal = TariffHelper.getRulesCount(a);
                    bVal = TariffHelper.getRulesCount(b);
                    break;
                case 'eco':
                    // Niveau écologique : VertVolt 2 (3) > VertVolt 1 (2) > Vert (1) > Standard (0)
                    aVal = a.vertVolt === 2 ? 3 : (a.vertVolt === 1 ? 2 : (a.isGreen ? 1 : 0));
                    bVal = b.vertVolt === 2 ? 3 : (b.vertVolt === 1 ? 2 : (b.isGreen ? 1 : 0));
                    break;
                case 'complexity':
                    aVal = TariffComplexity.calculate(a);
                    bVal = TariffComplexity.calculate(b);
                    break;
                default:
                    return 0;
            }

            if (typeof aVal === 'string') {
                return recapTableSort.direction === 'asc'
                    ? aVal.localeCompare(bVal)
                    : bVal.localeCompare(aVal);
            } else {
                return recapTableSort.direction === 'asc'
                    ? aVal - bVal
                    : bVal - aVal;
            }
        };

        tariffs.sort(sortFunction);
    }

    let html = `
        <div style="margin-bottom: 1.5rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
            <div>
                <p style="color: var(--text-secondary); font-weight: 600;">
                    📊 Total : <strong style="color: var(--primary);">${tariffs.length}</strong> forfait(s)
                    • <strong style="color: var(--success);">${activeTariffs.length}</strong> actif(s)
                    • <strong style="color: var(--text-secondary);">${inactiveTariffs.length}</strong> inactif(s)
                </p>
            </div>
            <div style="display: flex; gap: 0.75rem;">
                <button onclick="TariffManager.export()" style="background: linear-gradient(135deg, var(--info), #2563eb); padding: 0.75rem 1.5rem;">
                    📥 Exporter tout
                </button>
                <button onclick="verifyTariffs()" style="background: linear-gradient(135deg, var(--success), #16a34a); padding: 0.75rem 1.5rem; color: white;">
                    ✓ Vérifier
                </button>
                <button onclick="deleteAllTariffs()" style="background: linear-gradient(135deg, var(--danger, #e74c3c), #c0392b); padding: 0.75rem 1.5rem; color: white;">
                    🗑️ Supprimer tout
                </button>
            </div>
        </div>

        <div style="background: var(--gray-100); border: 1px solid var(--success); border-radius: 8px; padding: 15px; margin-bottom: 1.5rem;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                <h4 style="margin: 0; color: var(--text-primary); font-size: 0.95rem;">🌱 Filtres écologiques</h4>
                <button onclick="resetRecapEcoFilters()" style="background: var(--gray-400); color: white; border: none; padding: 5px 10px; border-radius: 5px; cursor: pointer; font-size: 12px;">
                    🔄 Réinitialiser
                </button>
            </div>
            <div style="display: flex; gap: 12px; flex-wrap: wrap;">
                <label style="display: flex; align-items: center; gap: 5px; cursor: pointer; text-transform: none; font-weight: normal; font-size: 13px;">
                    <input type="checkbox" id="recapFilterGreen" onchange="applyRecapEcoFilters()" style="cursor: pointer;">
                    <span style="color: var(--text-primary);">100 % électricité verte</span>
                </label>
                <label style="display: flex; align-items: center; gap: 5px; cursor: pointer; text-transform: none; font-weight: normal; font-size: 13px;">
                    <input type="checkbox" id="recapFilterVertVolt1" onchange="applyRecapEcoFilters()" style="cursor: pointer;">
                    <span style="color: var(--text-primary);">VertVolt engagé (niveau 1)</span>
                </label>
                <label style="display: flex; align-items: center; gap: 5px; cursor: pointer; text-transform: none; font-weight: normal; font-size: 13px;">
                    <input type="checkbox" id="recapFilterVertVolt2" onchange="applyRecapEcoFilters()" style="cursor: pointer;">
                    <span style="color: var(--text-primary);">VertVolt très engagé (niveau 2)</span>
                </label>
            </div>
        </div>

        <div style="overflow-x: auto;">
            <table class="recap-table">
                <thead>
                    <tr>
                        <th style="cursor: pointer; width: 80px;" onclick="sortRecapTable('complexity')" title="Cliquer pour trier par complexité">
                            ${recapTableSort.column === 'complexity' ? (recapTableSort.direction === 'asc' ? '▲' : '▼') : '⇅'}
                        </th>
                        <th style="cursor: pointer;" onclick="sortRecapTable('fournisseur')" title="Cliquer pour trier">
                            Forfait ${recapTableSort.column === 'fournisseur' ? (recapTableSort.direction === 'asc' ? '▲' : '▼') : '⇅'}
                        </th>
                        <th style="cursor: pointer; width: 50px;" onclick="sortRecapTable('eco')" title="Cliquer pour trier par niveau écologique (100=100% vert, 1=VertVolt 1, 2=VertVolt 2)">
                            🌱 ${recapTableSort.column === 'eco' ? (recapTableSort.direction === 'asc' ? '▲' : '▼') : '⇅'}
                        </th>
                        <th style="cursor: pointer;" onclick="sortRecapTable('abonnement')" title="Cliquer pour trier">
                            ABO ${recapTableSort.column === 'abonnement' ? (recapTableSort.direction === 'asc' ? '▲' : '▼') : '⇅'}
                        </th>
                        <th style="cursor: pointer;" onclick="sortRecapTable('prixMin')" title="Cliquer pour trier">
                            kWh (€) ${recapTableSort.column === 'prixMin' ? (recapTableSort.direction === 'asc' ? '▲' : '▼') : '⇅'}
                        </th>
                        <th style="cursor: pointer;" onclick="sortRecapTable('regles')" title="Cliquer pour trier">
                            Règles ${recapTableSort.column === 'regles' ? (recapTableSort.direction === 'asc' ? '▲' : '▼') : '⇅'}
                        </th>
                        <th>Lien</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
    `;

    tariffs.forEach(tariff => {
        const provider = providers.find(p => p.id === tariff.fournisseurId);
        const providerName = provider?.nom || tariff.fournisseur || 'Inconnu';
        const providerColor = provider?.couleur || '#6b7280';
        const isActive = TariffHelper.isActive(tariff);
        const rowClass = isActive ? '' : 'inactive-row';

        const abonnement = tariff.tarifs?.abonnement
            ? Math.round(tariff.tarifs.abonnement) + ' €'
            : '-';

        // Calculer les prix min et max
        let prixMin = '-';
        let prixMax = '-';
        let prices = [];

        if (tariff.type === 'simple') {
            if (tariff.tarifs?.simple) {
                prices.push(tariff.tarifs.simple);
            }
        } else if (tariff.type === 'hc_hp') {
            if (tariff.tarifs?.hc) prices.push(tariff.tarifs.hc);
            if (tariff.tarifs?.hp) prices.push(tariff.tarifs.hp);
        } else if (tariff.type === 'advanced') {
            // Pour les tarifs avancés, récupérer tous les prix de la grille
            if (tariff.tarifs?.grille && Array.isArray(tariff.tarifs.grille)) {
                tariff.tarifs.grille.forEach(rule => {
                    if (rule.prix) prices.push(parseFloat(rule.prix));
                });
            }
        }

        if (prices.length > 0) {
            const min = Math.min(...prices);
            const max = Math.max(...prices);
            prixMin = min.toFixed(2) + ' €';
            prixMax = max.toFixed(2) + ' €';

            // Si min = max, afficher seulement une valeur
            if (min === max) {
                prixMax = '-';
            }
        }

        const nbRules = TariffHelper.getRulesCount(tariff);
        const ecoIcons = getEcoIcons(tariff);

        // Calculer la complexité
        const complexityScore = TariffComplexity.calculate(tariff);
        const complexityLabel = TariffComplexity.getLabel(complexityScore);
        const complexityColor = TariffComplexity.getColor(complexityScore);

        html += `
            <tr class="${rowClass}" data-green="${tariff.isGreen || false}" data-vertvolt="${tariff.vertVolt || 0}">
                <td style="text-align: center;">
                    <span style="display: inline-block; background: ${complexityColor}; color: white; padding: 4px 8px; border-radius: 4px; font-size: 11px; font-weight: 600;" title="${complexityLabel}">
                        ${complexityScore}
                    </span>
                </td>
                <td>
                    <div style="display: flex; flex-direction: column; gap: 3px;">
                        <strong style="color: ${providerColor}; font-size: 14px;">${providerName}</strong>
                        <span style="color: var(--text-secondary); font-size: 14px;">${tariff.nom}</span>
                    </div>
                </td>
                <td style="text-align: center;">${ecoIcons}</td>
                <td>${abonnement}</td>
                <td>
                    <div style="display: flex; flex-direction: column; gap: 2px;">
                        <span style="color: var(--success); font-size: 14px;">Min: ${prixMin}</span>
                        <span style="color: var(--danger, #e74c3c); font-size: 14px;">Max: ${prixMax}</span>
                    </div>
                </td>
                <td style="text-align: center; font-weight: 600;">${nbRules}</td>
                <td style="text-align: center;">
                    <div style="display: flex; gap: 0.5rem; justify-content: center; align-items: center;">
                        ${tariff.lien
                            ? `<a href="${tariff.lien}" target="_blank" rel="noopener noreferrer"
                                 style="font-size: 1.25rem; text-decoration: none;"
                                 title="Lien offre: ${tariff.lien}">🔗</a>`
                            : ''}
                        ${tariff.lienPDF
                            ? `<a href="${tariff.lienPDF}" target="_blank" rel="noopener noreferrer"
                                 style="font-size: 1.25rem; text-decoration: none;"
                                 title="PDF: ${tariff.lienPDF}">📄</a>`
                            : ''}
                        ${!tariff.lien && !tariff.lienPDF ? '-' : ''}
                    </div>
                </td>
                <td>
                    <div style="display: flex; gap: 0.25rem;">
                        <button onclick="toggleTariff('${tariff.id}')"
                                class="btn-mini ${isActive ? 'btn-toggle' : 'btn-inactive'}"
                                title="${isActive ? 'Désactiver' : 'Activer'}">
                            ${isActive ? '👁️' : '🚫'}
                        </button>
                        <button onclick="editTariff('${tariff.id}')"
                                class="btn-mini btn-edit"
                                title="Éditer">
                            ✏️
                        </button>
                        <button onclick="deleteTariff('${tariff.id}')"
                                class="btn-mini btn-delete"
                                title="Supprimer">
                            🗑️
                        </button>
                    </div>
                </td>
            </tr>
        `;
    });

    html += `
                </tbody>
            </table>
        </div>

        <div style="margin-top: 1.5rem; padding: 1rem; background: var(--gray-100); border-radius: var(--radius-lg); font-size: 0.875rem; color: var(--text-secondary);">
            <strong style="color: var(--text-primary);">💡 Astuce :</strong> Cliquez sur les actions pour modifier rapidement vos forfaits.
            Les forfaits inactifs apparaissent grisés et ne sont pas inclus dans les comparaisons.
        </div>
    `;

    container.innerHTML = html;
    Logger.info('Tableau récapitulatif affiché');
}

// Fonction de tri du tableau récapitulatif
function sortRecapTable(column) {
    // Si on clique sur la même colonne, inverser la direction
    if (recapTableSort.column === column) {
        recapTableSort.direction = recapTableSort.direction === 'asc' ? 'desc' : 'asc';
    } else {
        // Nouvelle colonne, tri ascendant par défaut
        recapTableSort.column = column;
        recapTableSort.direction = 'asc';
    }

    // Réafficher le tableau avec le nouveau tri
    showRecapTable();

    Logger.info(`Tableau récap trié par ${column} (${recapTableSort.direction})`);
}

// Fonction pour supprimer tous les forfaits
function deleteAllTariffs() {
    const tariffs = TariffManager.load();
    const providers = TariffManager.loadProviders();

    if (tariffs.length === 0) {
        alert('Aucun forfait à supprimer.');
        return;
    }

    const confirmMessage = `⚠️ ATTENTION - Suppression TOTALE ⚠️\n\n` +
        `Vous êtes sur le point de supprimer :\n` +
        `• TOUS les ${tariffs.length} forfait(s)\n` +
        `• TOUS les ${providers.length} fournisseur(s)\n\n` +
        `Cette action est IRRÉVERSIBLE !\n\n` +
        `Êtes-vous absolument certain(e) de vouloir continuer ?`;

    if (!confirm(confirmMessage)) {
        Logger.info('Suppression totale annulée');
        return;
    }

    // Double confirmation pour éviter les erreurs
    const doubleConfirm = confirm(
        `🚨 DERNIÈRE CONFIRMATION 🚨\n\n` +
        `Confirmez-vous la suppression définitive de :\n` +
        `• ${tariffs.length} forfait(s)\n` +
        `• ${providers.length} fournisseur(s)\n\n` +
        `Cette action NE PEUT PAS être annulée.`
    );

    if (!doubleConfirm) {
        Logger.info('Suppression totale annulée (double confirmation)');
        return;
    }

    // Supprimer tous les forfaits et fournisseurs
    TariffManager.save([]);
    TariffManager.saveProviders([]);

    // Rafraîchir l'affichage
    showRecapTable();
    showTariffList();
    showProviderList();

    // Message de confirmation
    showSuccessMessage(`✅ ${tariffs.length} forfait(s) et ${providers.length} fournisseur(s) supprimé(s) avec succès`);
    Logger.info(`🗑️ ${tariffs.length} forfait(s) et ${providers.length} fournisseur(s) supprimé(s)`);
}

// Fonction pour vérifier la cohérence des tarifs HC/HP
function verifyTariffs() {
    const tariffs = TariffManager.load();
    const providers = TariffManager.loadProviders();

    if (tariffs.length === 0) {
        alert('Aucun forfait à vérifier.');
        return;
    }

    // Filtrer les forfaits HC/HP uniquement
    const hcHpTariffs = tariffs.filter(t => t.type === 'hc_hp');

    if (hcHpTariffs.length === 0) {
        alert('✓ Aucun forfait HC/HP à vérifier.\n\nSeuls les forfaits avec deux types de facturation (HC/HP) nécessitent une vérification.');
        return;
    }

    // Vérifier chaque forfait HC/HP
    const errors = [];
    hcHpTariffs.forEach(tariff => {
        // Les prix sont stockés dans tariff.tarifs.hc et tariff.tarifs.hp
        const prixKwhHC = parseFloat(tariff.tarifs?.hc);
        const prixKwhHP = parseFloat(tariff.tarifs?.hp);

        // Ignorer si les prix ne sont pas valides
        if (isNaN(prixKwhHC) || isNaN(prixKwhHP)) {
            return;
        }

        // Vérifier que HC < HP (strictement inférieur)
        if (prixKwhHC >= prixKwhHP) {
            const provider = providers.find(p => p.id === tariff.fournisseurId);
            const providerName = provider ? provider.nom : tariff.fournisseur;

            errors.push({
                nom: tariff.nom,
                fournisseur: providerName,
                prixKwhHC: prixKwhHC,
                prixKwhHP: prixKwhHP
            });
        }
    });

    // Afficher les résultats
    if (errors.length === 0) {
        const message = `✅ Vérification réussie !\n\n` +
            `Tous les ${hcHpTariffs.length} forfait(s) HC/HP sont corrects :\n` +
            `Les tarifs HC sont bien strictement inférieurs aux tarifs HP.`;

        alert(message);
        Logger.info(`✓ Vérification des tarifs: ${hcHpTariffs.length} forfaits vérifiés, 0 erreur`);
    } else {
        let message = `⚠️ Erreurs détectées !\n\n` +
            `${errors.length} forfait(s) sur ${hcHpTariffs.length} ont des tarifs incohérents :\n\n`;

        errors.forEach((err, index) => {
            message += `${index + 1}. ${err.fournisseur} - ${err.nom}\n`;
            message += `   HC: ${err.prixKwhHC.toFixed(4)}€ | HP: ${err.prixKwhHP.toFixed(4)}€\n`;
            message += `   ❌ Le tarif HC doit être strictement inférieur au tarif HP\n\n`;
        });

        message += `\nVeuillez corriger ces forfaits dans l'onglet "Gestion des forfaits".`;

        alert(message);
        Logger.warn(`⚠️ Vérification des tarifs: ${errors.length} erreur(s) trouvée(s) sur ${hcHpTariffs.length} forfaits`);
    }
}

// === FILTRES ÉCOLOGIQUES POUR TABLEAU RÉCAP ===

function applyRecapEcoFilters() {
    const filterGreen = document.getElementById('recapFilterGreen').checked;
    const filterVertVolt1 = document.getElementById('recapFilterVertVolt1').checked;
    const filterVertVolt2 = document.getElementById('recapFilterVertVolt2').checked;

    // Si aucun filtre n'est actif, tout afficher
    const noFilterActive = !filterGreen && !filterVertVolt1 && !filterVertVolt2;

    const rows = document.querySelectorAll('.recap-table tbody tr');
    let visibleCount = 0;

    rows.forEach(row => {
        const isGreen = row.getAttribute('data-green') === 'true';
        const vertVolt = parseInt(row.getAttribute('data-vertvolt') || '0');

        let shouldShow = false;

        if (noFilterActive) {
            // Aucun filtre actif : tout afficher
            shouldShow = true;
        } else {
            // Au moins un filtre actif : afficher si le forfait correspond à AU MOINS UN des filtres
            // 100% vert : afficher tous les forfaits verts (y compris VertVolt 1 et 2)
            if (filterGreen && (isGreen || vertVolt >= 1)) {
                shouldShow = true;
            }
            // VertVolt 1 : afficher niveau 1 ET niveau 2 (car niveau 2 inclut niveau 1)
            if (filterVertVolt1 && vertVolt >= 1) {
                shouldShow = true;
            }
            // VertVolt 2 : afficher uniquement niveau 2
            if (filterVertVolt2 && vertVolt >= 2) {
                shouldShow = true;
            }
        }

        if (shouldShow) {
            row.style.display = '';
            visibleCount++;
        } else {
            row.style.display = 'none';
        }
    });
}

function resetRecapEcoFilters() {
    document.getElementById('recapFilterGreen').checked = false;
    document.getElementById('recapFilterVertVolt1').checked = false;
    document.getElementById('recapFilterVertVolt2').checked = false;
    applyRecapEcoFilters();
}
