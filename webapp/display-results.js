// display-results.js - Affichage des résultats et comparaisons

// Fonction helper pour obtenir les icônes écologiques (3 icônes séparées)
function getEcoIcons(tariff) {
    if (!tariff) {
        return '<div style="display: flex; flex-direction: column; gap: 2px; align-items: center;">-</div>';
    }

    const grayColor = '#9ca3af';
    const greenColor = '#10b981';
    const orangeColor = '#f97316';
    const icons = [];

    // Vérifier les filtres actifs
    const filterGreen = document.getElementById('filterGreen')?.checked || false;
    const filterVertVolt1 = document.getElementById('filterVertVolt1')?.checked || false;
    const filterVertVolt2 = document.getElementById('filterVertVolt2')?.checked || false;

    // Icône 100% Électricité Verte
    if (tariff.isGreen) {
        const isPaid = (tariff.greenPrice && tariff.greenPrice > 0) || (tariff.greenKwh && tariff.greenKwh > 0);
        let bgColor = greenColor;
        let title = '100% électricité verte - ';

        if (isPaid) {
            // Si payant et filtre actif : orange (activé)
            // Si payant et filtre inactif : gris (non activé)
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

function displayResults(containerId, data, title, calculationType = 'simple') {
    const container = document.getElementById(containerId);
    const period = getDataPeriod(data);
    
    // Récupérer le coût d'abonnement selon le type de calcul
    let monthlySubscription = 0;
    let subscriptionFieldId = '';
    
    switch(calculationType) {
        case 'simple':
            subscriptionFieldId = 'simpleSubscription';
            break;
        case 'hchp':
            subscriptionFieldId = 'hchpSubscription';
            break;
        case 'tempo':
            subscriptionFieldId = 'tempoSubscription';
            break;
    }
    
    const subscriptionInput = document.getElementById(subscriptionFieldId);
    if (subscriptionInput) {
        monthlySubscription = parseFloat(subscriptionInput.value) || 0;
    }
    
    const totalSubscriptionCost = period.months * monthlySubscription;
    
    let html = `<h3>Resultats ${title}</h3>`;
    
    // Affichage des informations sur l'abonnement
    if (monthlySubscription > 0) {
        html += `
            <div class="subscription-info">
                <div class="subscription-label">
                    Abonnement: ${monthlySubscription.toFixed(2)} €/mois × ${period.months} mois
                </div>
                <div class="subscription-value">
                    Total abonnement: ${totalSubscriptionCost.toFixed(2)} €
                </div>
            </div>
        `;
    }
    
    // Affichage des résultats par mois
    const monthlyData = groupData(data, 'month');
    let totalConsumptionCost = 0;
    let totalConsumption = 0;
    
    Object.entries(monthlyData).forEach(([month, monthData]) => {
        totalConsumptionCost += monthData.cout;
        totalConsumption += monthData.consommation;
        
        const monthTotal = monthData.cout + monthlySubscription;
        
        html += `
            <div class="month-container">
                <div class="result-item month-header" onclick="toggleDetail('${containerId}_${month}')">
                    <span class="result-label">
                        ${month} 
                        <span class="expand-icon">▼</span>
                    </span>
                    <div class="month-breakdown">
                        <div class="month-consumption">Conso: ${monthData.consommation.toFixed(2)} kWh - ${monthData.cout.toFixed(2)} €</div>
                        ${monthlySubscription > 0 ? `<div class="month-subscription">Abonnement: ${monthlySubscription.toFixed(2)} €</div>` : ''}
                        <div class="month-total"><strong>Total: ${monthTotal.toFixed(2)} €</strong></div>
                    </div>
                </div>
                
                ${generateMonthDetails(monthData, calculationType)}
                
                <div id="${containerId}_${month}" class="detail-container">
                    ${generateWeeklyDetails(data, month, containerId)}
                </div>
            </div>
        `;
    });
    
    // Total avec abonnement
    const grandTotal = totalConsumptionCost + totalSubscriptionCost;
    
    html += `
        <div class="result-item total">
            <span class="result-label">TOTAL COMPLET</span>
            <div class="total-breakdown">
                <div class="total-line consumption">
                    <span>Consommation: ${totalConsumption.toFixed(2)} kWh</span>
                    <span>${totalConsumptionCost.toFixed(2)} €</span>
                </div>
                ${monthlySubscription > 0 ? `
                <div class="total-line subscription">
                    <span>Abonnement (${period.months} mois)</span>
                    <span>${totalSubscriptionCost.toFixed(2)} €</span>
                </div>
                ` : ''}
                <div class="total-line final">
                    <span><strong>TOTAL</strong></span>
                    <span><strong>${grandTotal.toFixed(2)} €</strong></span>
                </div>
            </div>
        </div>
    `;
    
    container.innerHTML = html;
    container.style.display = 'block';
}

function generateMonthDetails(monthData, calculationType) {
    if (calculationType === 'simple') return '';
    
    let html = '<div class="month-details">';
    
    if (calculationType === 'hchp') {
        html += `
            <div class="tariff-grid">
                <div class="tariff-card hc-card">
                    <div class="tariff-icon">🌙</div>
                    <div class="tariff-label">Heures Creuses</div>
                    <div class="tariff-value">${monthData.hcConsommation.toFixed(2)} kWh</div>
                    <div class="tariff-cost">${monthData.hcCout.toFixed(2)} €</div>
                </div>
                <div class="tariff-card hp-card">
                    <div class="tariff-icon">☀️</div>
                    <div class="tariff-label">Heures Pleines</div>
                    <div class="tariff-value">${monthData.hpConsommation.toFixed(2)} kWh</div>
                    <div class="tariff-cost">${monthData.hpCout.toFixed(2)} €</div>
                </div>
            </div>
        `;
    } else if (calculationType === 'tempo') {
        html += `
            <div class="tariff-grid tempo-grid">
                <div class="tariff-card tempo-bleu-card">
                    <div class="tariff-icon">🔵</div>
                    <div class="tariff-label">Jours Bleus</div>
                    <div class="tariff-breakdown">
                        <div class="hc-hp-detail">
                            <span>HC: ${monthData.tempoDetails.Bleu.HC.conso.toFixed(1)} kWh - ${monthData.tempoDetails.Bleu.HC.cout.toFixed(2)} €</span>
                            <span>HP: ${monthData.tempoDetails.Bleu.HP.conso.toFixed(1)} kWh - ${monthData.tempoDetails.Bleu.HP.cout.toFixed(2)} €</span>
                        </div>
                    </div>
                    <div class="tariff-total">${monthData.tempoDetails.Bleu.total.toFixed(2)} €</div>
                </div>
                
                <div class="tariff-card tempo-blanc-card">
                    <div class="tariff-icon">⚪</div>
                    <div class="tariff-label">Jours Blancs</div>
                    <div class="tariff-breakdown">
                        <div class="hc-hp-detail">
                            <span>HC: ${monthData.tempoDetails.Blanc.HC.conso.toFixed(1)} kWh - ${monthData.tempoDetails.Blanc.HC.cout.toFixed(2)} €</span>
                            <span>HP: ${monthData.tempoDetails.Blanc.HP.conso.toFixed(1)} kWh - ${monthData.tempoDetails.Blanc.HP.cout.toFixed(2)} €</span>
                        </div>
                    </div>
                    <div class="tariff-total">${monthData.tempoDetails.Blanc.total.toFixed(2)} €</div>
                </div>
                
                <div class="tariff-card tempo-rouge-card">
                    <div class="tariff-icon">🔴</div>
                    <div class="tariff-label">Jours Rouges</div>
                    <div class="tariff-breakdown">
                        <div class="hc-hp-detail">
                            <span>HC: ${monthData.tempoDetails.Rouge.HC.conso.toFixed(1)} kWh - ${monthData.tempoDetails.Rouge.HC.cout.toFixed(2)} €</span>
                            <span>HP: ${monthData.tempoDetails.Rouge.HP.conso.toFixed(1)} kWh - ${monthData.tempoDetails.Rouge.HP.cout.toFixed(2)} €</span>
                        </div>
                    </div>
                    <div class="tariff-total">${monthData.tempoDetails.Rouge.total.toFixed(2)} €</div>
                </div>
            </div>
        `;
    } else if (calculationType === 'custom') {
        if (Object.keys(monthData.customDetails).length > 0) {
            html += `<div class="tariff-grid custom-grid">`;
            
            const dayNames = {
                'monday': 'Lundi', 'tuesday': 'Mardi', 'wednesday': 'Mercredi',
                'thursday': 'Jeudi', 'friday': 'Vendredi', 'saturday': 'Samedi', 'sunday': 'Dimanche'
            };
            
            Object.entries(monthData.customDetails).forEach(([day, dayData]) => {
                const isWeekend = day === 'saturday' || day === 'sunday';
                const cardClass = isWeekend ? 'custom-weekend-card' : 'custom-weekday-card';
                
                html += `
                    <div class="tariff-card ${cardClass}">
                        <div class="tariff-icon">${isWeekend ? '🌴' : '💼'}</div>
                        <div class="tariff-label">${dayNames[day] || day}</div>
                        <div class="tariff-breakdown">
                            <div class="hc-hp-detail">
                                <span>HC: ${dayData.HC.cout.toFixed(2)} €</span>
                                <span>HP: ${dayData.HP.cout.toFixed(2)} €</span>
                            </div>
                        </div>
                        <div class="tariff-total">${(dayData.HC.cout + dayData.HP.cout).toFixed(2)} €</div>
                    </div>
                `;
            });
            
            html += '</div>';
        } else {
            html += `
                <div class="tariff-grid">
                    <div class="tariff-card custom-hourly-card">
                        <div class="tariff-icon">⏰</div>
                        <div class="tariff-label">Périodes Horaires</div>
                        <div class="tariff-value">${monthData.consommation.toFixed(2)} kWh</div>
                        <div class="tariff-cost">${monthData.cout.toFixed(2)} €</div>
                    </div>
                </div>
            `;
        }
    }
    
    html += '</div>';
    return html;
}

function generateWeeklyDetails(data, month, containerId) {
    const [year, monthNum] = month.split('-');
    const monthData = data.filter(row => {
        const rowMonth = `${row.dateDebut.getFullYear()}-${String(row.dateDebut.getMonth() + 1).padStart(2, '0')}`;
        return rowMonth === month;
    });
    
    const weeklyData = groupData(monthData, 'week');
    let html = '<h4>📅 Détail par semaine:</h4>';
    
    Object.entries(weeklyData).forEach(([week, weekData]) => {
        html += `
            <div class="detail-item" onclick="toggleDetail('${containerId}_${week}')">
                <span>
                    📆 ${week} 
                    <span class="expand-icon">▼</span>
                </span>
                <span>${weekData.consommation.toFixed(2)} kWh - ${weekData.cout.toFixed(2)} €</span>
            </div>
            <div id="${containerId}_${week}" class="detail-container">
                ${generateDailyDetails(monthData, week, containerId)}
            </div>
        `;
    });
    
    return html;
}

function generateDailyDetails(data, week, containerId) {
    const [year, weekStr] = week.split('-S');
    const weekNum = parseInt(weekStr);
    
    const weekData = data.filter(row => {
        return getWeekNumber(row.dateDebut) === weekNum && 
               row.dateDebut.getFullYear() === parseInt(year);
    });
    
    const dailyData = groupData(weekData, 'day');
    let html = '<h5>📋 Détail par jour:</h5>';
    
    Object.entries(dailyData).forEach(([day, dayData]) => {
        const date = new Date(day);
        const dayName = date.toLocaleDateString('fr-FR', { weekday: 'long' });
        html += `
            <div class="detail-item">
                <span>📅 ${dayName} ${day}</span>
                <span>${dayData.consommation.toFixed(2)} kWh - ${dayData.cout.toFixed(2)} €</span>
            </div>
        `;
    });
    
    return html;
}

function toggleDetail(elementId) {
    const element = document.getElementById(elementId);
    const parentItem = element.previousElementSibling;
    
    if (element.style.display === 'block') {
        element.style.display = 'none';
        parentItem.classList.remove('expanded');
    } else {
        element.style.display = 'block';
        parentItem.classList.add('expanded');
    }
}

function displayExtendedComparison() {
    const container = document.getElementById('comparisonResults');
    let html = `
        <h3 style="margin: 0 0 10px 0; font-size: 1.1rem; color: var(--text-primary);">📊 Comparaison Complète des Forfaits Personnalisés</h3>
        <div style="background: var(--gray-100); border: 1px solid var(--success); border-radius: 8px; padding: 8px 12px; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center;">
            <p style="color: var(--success); margin: 0; font-weight: 600; font-size: 0.85rem;">
                ✅ Tous les forfaits personnalisés ont été calculés automatiquement
            </p>
            <button onclick="exportComparisonToCSV()" style="background: var(--success); color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-size: 13px; font-weight: 600; white-space: nowrap;">
                📥 Exporter CSV
            </button>
        </div>
        <div style="background: var(--gray-50); border: 1px solid var(--border-color); border-radius: 8px; padding: 15px; margin-bottom: 15px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                <h4 style="margin: 0; color: var(--text-primary); font-size: 0.95rem;">🌱 Filtres</h4>
                <button onclick="resetEcoFilters()" style="background: var(--gray-400); color: white; border: none; padding: 5px 10px; border-radius: 5px; cursor: pointer; font-size: 12px;">
                    🔄 Réinitialiser
                </button>
            </div>
            <div style="display: flex; gap: 12px; flex-wrap: wrap;">
                <label style="display: flex; align-items: center; gap: 5px; cursor: pointer; text-transform: none; font-weight: normal; font-size: 13px;">
                    <input type="checkbox" id="filterGreen" onchange="applyEcoFilters()" style="cursor: pointer;">
                    <span style="color: var(--text-primary);">100 % électricité verte</span>
                </label>
                <label style="display: flex; align-items: center; gap: 5px; cursor: pointer; text-transform: none; font-weight: normal; font-size: 13px;">
                    <input type="checkbox" id="filterVertVolt1" onchange="applyEcoFilters()" style="cursor: pointer;">
                    <span style="color: var(--text-primary);">VertVolt engagé (niveau 1)</span>
                </label>
                <label style="display: flex; align-items: center; gap: 5px; cursor: pointer; text-transform: none; font-weight: normal; font-size: 13px;">
                    <input type="checkbox" id="filterVertVolt2" onchange="applyEcoFilters()" style="cursor: pointer;">
                    <span style="color: var(--text-primary);">VertVolt très engagé (niveau 2)</span>
                </label>
            </div>
        </div>
        <table class="comparison-table" id="comparisonTable">
            <thead>
                <tr>
                    <th style="width: 80px;"></th>
                    <th>Fournisseur</th>
                    <th>Forfait</th>
                    <th style="width: 50px;" title="Options écologiques : 100=100% vert, 1=VertVolt 1, 2=VertVolt 2">🌱</th>
                    <th>Coût kWh</th>
                    <th>Total</th>
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>
    `;
    
    const results = [];
    
    // Récupérer seulement les forfaits personnalisés
    Object.entries(calculatedResults).forEach(([key, result]) => {
        if (key.startsWith('custom_')) {
            // Récupérer les infos du fournisseur pour les forfaits personnalisés
            const tariffs = TariffManager.load();
            const tariff = tariffs.find(t => t.id === key.replace('custom_', ''));
            const providers = TariffManager.loadProviders();
            const provider = providers.find(p => p.id === tariff?.fournisseurId);
            const providerName = provider ? provider.nom : (tariff?.fournisseur || 'Fournisseur inconnu');
            const tariffType = TariffHelper.getTypeLabel(tariff?.type || 'unknown');

            // Calculer la complexité du forfait
            const complexityScore = TariffComplexity.calculate(tariff);

            results.push({
                key: key,
                name: result.name,
                provider: providerName,
                type: tariffType,
                total: result.total,
                consumption: result.consumptionCost,
                subscription: result.subscriptionCost,
                tariffId: tariff?.id,
                tariffTypeRaw: tariff?.type,
                isGreen: tariff?.isGreen || false,
                vertVolt: tariff?.vertVolt || 0,
                complexity: complexityScore,
                complexityLabel: TariffComplexity.getLabel(complexityScore),
                complexityColor: TariffComplexity.getColor(complexityScore),
                tariff: tariff // Stocker le tariff complet pour accéder aux infos de supplément
            });
        }
    });
    
    if (results.length === 0) {
        html = `
            <h3 style="color: var(--text-primary);">📊 Comparaison des Forfaits</h3>
            <div style="background: var(--gray-100); border: 1px solid var(--warning); border-radius: 8px; padding: 20px; text-align: center;">
                <h4 style="color: var(--warning); margin-bottom: 15px;">⚠️ Aucun forfait à comparer</h4>
                <p style="color: var(--text-secondary); margin-bottom: 20px;">
                    Pour utiliser la comparaison, vous devez d'abord créer et activer au moins un forfait personnalisé.
                </p>
                <button onclick="showTab(0)" style="background: var(--success); color: white; border: none; padding: 12px 24px; border-radius: 5px; cursor: pointer;">
                    📦 Aller à la Gestion des Forfaits
                </button>
            </div>
        `;
        container.innerHTML = html;
        container.style.display = 'block';
        return;
    }
    
    // Calculer le nombre de mois dans les données
    const uniqueMonths = new Set();
    consumptionData.forEach(row => {
        const monthKey = `${row.dateDebut.getFullYear()}-${String(row.dateDebut.getMonth() + 1).padStart(2, '0')}`;
        uniqueMonths.add(monthKey);
    });
    const nbMonths = uniqueMonths.size;

    // Trier par coût total croissant
    results.sort((a, b) => a.total - b.total);

    results.forEach((result, index) => {
        const isBest = index === 0;
        const avgConsumption = nbMonths > 0 ? result.consumption / nbMonths : 0;
        const avgSubscription = nbMonths > 0 ? result.subscription / nbMonths : 0;
        const avgTotal = nbMonths > 0 ? result.total / nbMonths : 0;
        const ecoIcons = getEcoIcons(result.tariff);

        html += `
            <tr ${isBest ? 'class="best-option"' : ''} style="background: rgba(155, 89, 182, 0.1);" data-green="${result.isGreen}" data-vertvolt="${result.vertVolt}">
                <td style="text-align: center;">
                    <span style="display: inline-block; background: ${result.complexityColor}; color: white; padding: 4px 8px; border-radius: 4px; font-size: 11px; font-weight: 600;" title="${result.complexityLabel}">
                        ${result.complexity}
                    </span>
                </td>
                <td>${result.provider}</td>
                <td>${result.name}</td>
                <td style="text-align: center;">${ecoIcons}</td>
                <td>${result.consumption.toFixed(2)} €<br><span style="font-size: 11px; color: var(--text-secondary);">${avgConsumption.toFixed(2)} €/mois</span></td>
                <td>${result.total.toFixed(2)} €<br><span style="font-size: 11px; color: var(--text-secondary);">${avgTotal.toFixed(2)} €/mois</span></td>
                <td>
                    <button onclick="showTariffDetails('${result.key}')"
                            style="background: linear-gradient(135deg, #3498db, #2ecc71); color: white; border: none; padding: 6px 10px; border-radius: 5px; cursor: pointer; font-size: 12px; font-weight: 600;">
                        📊 Détails
                    </button>
                </td>
            </tr>
        `;
    });
    
    html += `
            </tbody>
        </table>

        <!-- Graphiques de comparaison -->
        <div id="comparisonChart" style="margin-top: 20px;"></div>
        <div id="breakdownChart" style="margin-top: 20px;"></div>
    `;

    container.innerHTML = html;
    container.style.display = 'block';

    // Générer les graphiques
    if (results.length > 0) {
        ChartManager.createComparisonChart(results, 'comparisonChart');
        ChartManager.createCostBreakdownChart(results, 'breakdownChart');
    }

    Logger.info(`Comparaison affichée: ${results.length} forfait(s)`);
}

// getTariffTypeLabel est maintenant dans utils.js (TariffHelper.getTypeLabel)

// === INDICATEUR DE PROGRESSION ===

function showProgressIndicator() {
    Logger.info('🎯 Affichage indicateur de progression');

    const existingIndicator = document.getElementById('progressIndicator');
    if (existingIndicator) {
        existingIndicator.remove();
    }
    
    const indicator = document.createElement('div');
    indicator.id = 'progressIndicator';
    indicator.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: var(--bg-primary);
        border: 2px solid var(--primary);
        border-radius: 10px;
        padding: 30px;
        box-shadow: 0 4px 20px rgba(0,0,0,0.3);
        z-index: 10000;
        text-align: center;
        min-width: 400px;
    `;

    indicator.innerHTML = `
        <h3 style="margin-top: 0; color: var(--primary);">📊 Calcul en cours...</h3>
        <div id="progressBar" style="
            width: 100%;
            height: 20px;
            background: var(--gray-200);
            border-radius: 10px;
            overflow: hidden;
            margin: 20px 0;
        ">
            <div id="progressFill" style="
                height: 100%;
                background: linear-gradient(90deg, var(--primary), var(--success));
                width: 0%;
                transition: width 0.3s ease;
            "></div>
        </div>
        <div id="progressText" style="color: var(--text-secondary); font-size: 14px;">
            Préparation...
        </div>
        <div style="margin-top: 15px; font-size: 12px; color: var(--text-secondary);">
            ⏱️ Calcul des forfaits personnalisés en cours
        </div>
    `;

    document.body.appendChild(indicator);
    Logger.info('✅ Indicateur de progression créé');
}

function updateProgressIndicator(completed, total, currentTariff) {
    const progressFill = document.getElementById('progressFill');
    const progressText = document.getElementById('progressText');
    
    if (progressFill && progressText) {
        const percentage = (completed / total) * 100;
        progressFill.style.width = percentage + '%';
        progressText.innerHTML = `
            <strong>${completed}/${total} forfaits calculés</strong><br>
            <span style="color: var(--success);">✅ ${currentTariff}</span>
        `;
    }
}

function hideProgressIndicator() {
    const indicator = document.getElementById('progressIndicator');
    if (indicator) {
        setTimeout(() => {
            indicator.style.opacity = '0';
            indicator.style.transform = 'translate(-50%, -50%) scale(0.9)';
            setTimeout(() => {
                indicator.remove();
            }, 300);
        }, 500); // Attendre un peu pour voir le 100%
    }
}

// === AFFICHAGE DÉTAILS PAR FORFAIT ===

function showTariffDetails(tariffKey) {
    Logger.info(`📊 Affichage des détails pour: ${tariffKey}`);

    // Récupérer les données
    const result = calculatedResults[tariffKey];
    if (!result) {
        showErrorMessage('Impossible de trouver les données du forfait');
        return;
    }

    // Récupérer la configuration du forfait
    const tariffs = TariffManager.load();
    const tariffId = tariffKey.replace('custom_', '');
    const tariff = tariffs.find(t => t.id === tariffId);

    if (!tariff) {
        showErrorMessage('Impossible de trouver la configuration du forfait');
        return;
    }

    // Grouper les données par jour
    const dailyData = groupDataByDay(result.data);

    // Créer la modal
    createDetailsModal(result.name, tariff, dailyData, result);
}

// Helper function pour obtenir la clé de date en heure locale (évite les problèmes de timezone avec toISOString)
function getLocalDateKeyFromDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function groupDataByDay(data) {
    const grouped = {};

    data.forEach(row => {
        if (!row.dateDebut) return;

        const dateKey = getLocalDateKeyFromDate(row.dateDebut); // Format YYYY-MM-DD en heure LOCALE (pas UTC!)

        if (!grouped[dateKey]) {
            grouped[dateKey] = {
                date: row.dateDebut,
                consommation: 0,
                cout: 0,
                hcConsommation: 0,
                hpConsommation: 0,
                hcCout: 0,
                hpCout: 0,
                ruleDetails: {}
            };
        }

        grouped[dateKey].consommation += row.consommation;
        grouped[dateKey].cout += row.cout || 0;

        // Accumuler HC/HP si applicable
        if (row.periode === 'HC') {
            grouped[dateKey].hcConsommation += row.consommation;
            grouped[dateKey].hcCout += row.cout || 0;
        } else if (row.periode === 'HP') {
            grouped[dateKey].hpConsommation += row.consommation;
            grouped[dateKey].hpCout += row.cout || 0;
        }

        // Accumuler par règle
        if (row.ruleName) {
            const ruleKey = row.ruleName;
            if (!grouped[dateKey].ruleDetails[ruleKey]) {
                grouped[dateKey].ruleDetails[ruleKey] = {
                    consommation: 0,
                    cout: 0,
                    ruleIndex: row.ruleIndex,
                    timeRanges: [] // Stocker les plages horaires
                };
            }
            grouped[dateKey].ruleDetails[ruleKey].consommation += row.consommation;
            grouped[dateKey].ruleDetails[ruleKey].cout += row.cout || 0;

            // Ajouter la plage horaire
            grouped[dateKey].ruleDetails[ruleKey].timeRanges.push({
                debut: row.dateDebut,
                fin: row.dateFin
            });
        }
    });

    // Convertir en tableau et trier par date
    return Object.values(grouped).sort((a, b) => a.date - b.date);
}

function createDetailsModal(tariffName, tariff, dailyData, result) {
    // Supprimer une modal existante
    const existingModal = document.getElementById('tariffDetailsModal');
    if (existingModal) {
        existingModal.remove();
    }

    // Créer la modal
    const modal = document.createElement('div');
    modal.id = 'tariffDetailsModal';
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.7);
        z-index: 10000;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
    `;

    const modalContent = document.createElement('div');
    modalContent.style.cssText = `
        background: var(--bg-primary);
        border-radius: 12px;
        max-width: 800px;
        max-height: 90vh;
        width: 100%;
        overflow-y: auto;
        box-shadow: 0 10px 40px rgba(0,0,0,0.3);
    `;

    // Construire le contenu HTML
    let html = `
        <div style="padding: 20px; background: var(--bg-primary);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; border-bottom: 2px solid var(--primary); padding-bottom: 15px;">
                <h2 style="margin: 0; color: var(--text-primary); font-size: 1.3rem;">📊 Détails - ${tariffName}</h2>
                <button onclick="document.getElementById('tariffDetailsModal').remove()"
                        style="background: var(--error); color: white; border: none; padding: 10px 20px; border-radius: 5px; cursor: pointer; font-weight: 600;">
                    ✖ Fermer
                </button>
            </div>
    `;

    // Section récapitulatif
    html += `
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 8px; margin-bottom: 25px;">
            <h3 style="margin-top: 0; color: white;">💰 Récapitulatif Global</h3>
    `;

    // Afficher le prix kWh pour les tarifs simples
    if (tariff.type === 'simple') {
        html += `
            <div style="background: rgba(255,255,255,0.15); padding: 12px; border-radius: 6px; margin-bottom: 15px;">
                <div style="font-size: 14px; opacity: 0.9; margin-bottom: 4px;">Prix du kWh</div>
                <div style="font-size: 20px; font-weight: bold;">${tariff.tarifs.simple} €/kWh</div>
            </div>
        `;
    }

    html += `
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px;">
                <div>
                    <div style="font-size: 14px; opacity: 0.9;">Coût Consommation</div>
                    <div style="font-size: 24px; font-weight: bold;">${result.consumptionCost.toFixed(2)} €</div>
                </div>
                <div>
                    <div style="font-size: 14px; opacity: 0.9;">Coût Abonnement</div>
                    <div style="font-size: 24px; font-weight: bold;">${result.subscriptionCost.toFixed(2)} €</div>
                </div>
                <div>
                    <div style="font-size: 14px; opacity: 0.9;">Coût Total</div>
                    <div style="font-size: 24px; font-weight: bold;">${result.total.toFixed(2)} €</div>
                </div>
            </div>
        </div>
    `;

    // Section HC/HP si applicable
    if (tariff.type === 'hc_hp') {
        const hcTotal = dailyData.reduce((sum, day) => sum + day.hcCout, 0);
        const hpTotal = dailyData.reduce((sum, day) => sum + day.hpCout, 0);
        const hcConso = dailyData.reduce((sum, day) => sum + day.hcConsommation, 0);
        const hpConso = dailyData.reduce((sum, day) => sum + day.hpConsommation, 0);

        html += `
            <div style="background: var(--gray-100); border: 2px solid var(--success); padding: 20px; border-radius: 8px; margin-bottom: 25px;">
                <h3 style="margin-top: 0; color: var(--success);">⚡ Détail Heures Creuses / Heures Pleines</h3>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
                    <div style="background: var(--bg-primary); padding: 15px; border-radius: 6px; border-left: 4px solid var(--info);">
                        <div style="font-size: 16px; font-weight: 600; color: var(--info); margin-bottom: 10px;">🌙 Heures Creuses</div>
                        <div style="color: var(--text-primary); margin-bottom: 5px;">Consommation: <strong>${hcConso.toFixed(2)} kWh</strong></div>
                        <div style="color: var(--text-primary);">Coût: <strong>${hcTotal.toFixed(2)} €</strong></div>
                        <div style="color: var(--text-secondary); font-size: 13px; margin-top: 8px;">Prix: ${tariff.tarifs.hc} €/kWh</div>
                    </div>
                    <div style="background: var(--bg-primary); padding: 15px; border-radius: 6px; border-left: 4px solid var(--warning);">
                        <div style="font-size: 16px; font-weight: 600; color: var(--warning); margin-bottom: 10px;">☀️ Heures Pleines</div>
                        <div style="color: var(--text-primary); margin-bottom: 5px;">Consommation: <strong>${hpConso.toFixed(2)} kWh</strong></div>
                        <div style="color: var(--text-primary);">Coût: <strong>${hpTotal.toFixed(2)} €</strong></div>
                        <div style="color: var(--text-secondary); font-size: 13px; margin-top: 8px;">Prix: ${tariff.tarifs.hp} €/kWh</div>
                    </div>
                </div>
            </div>
        `;
    }

    // Section règles avancées si applicable
    if (tariff.type === 'advanced' && tariff.tarifs.grille && tariff.tarifs.grille.length > 0) {
        html += generateAdvancedRulesSection(tariff, dailyData);
    }

    // Section détail par jour avec totaux semaine/mois
    html += generateDailyDetailsWithTotals(dailyData, tariff.type);

    html += `</div>`; // Fermer padding principal

    modalContent.innerHTML = html;
    modal.appendChild(modalContent);
    document.body.appendChild(modal);

    // Fermer avec clic sur le fond
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
        }
    });

    Logger.info('✅ Modal de détails affichée');
}

function generateAdvancedRulesSection(tariff, dailyData) {
    // Calculer la consommation et le coût par règle à partir des données réelles
    const ruleStats = {};

    // Initialiser les stats pour chaque règle
    tariff.tarifs.grille.forEach((rule, index) => {
        const ruleName = rule.nom || `Règle ${index + 1}`;
        ruleStats[ruleName] = {
            rule: rule,
            consommation: 0,
            cout: 0,
            index: index
        };
    });

    // Accumuler les données réelles depuis dailyData
    dailyData.forEach(day => {
        Object.entries(day.ruleDetails).forEach(([ruleName, details]) => {
            if (ruleStats[ruleName]) {
                ruleStats[ruleName].consommation += details.consommation;
                ruleStats[ruleName].cout += details.cout;
            }
        });
    });

    let html = `
        <div style="background: var(--gray-100); border: 2px solid var(--warning); padding: 20px; border-radius: 8px; margin-bottom: 25px;">
            <h3 style="margin-top: 0; color: var(--warning);">⚙️ Règles Tarifaires - Consommation Réelle</h3>
            <div style="display: grid; gap: 15px;">
    `;

    // Extraire toutes les dates présentes dans les données
    const dataDateSet = new Set();
    dailyData.forEach(day => {
        const dateKey = getLocalDateKeyFromDate(day.date);
        dataDateSet.add(dateKey);
    });

    Object.entries(ruleStats).forEach(([ruleName, stats]) => {
        const rule = stats.rule;
        const conditions = [];

        if (rule.conditions) {
            if (rule.conditions.specificDates && rule.conditions.specificDates.length > 0) {
                // Compter uniquement les dates spécifiques présentes dans les données
                const datesInData = rule.conditions.specificDates.filter(date => dataDateSet.has(date));
                const totalConfigured = rule.conditions.specificDates.length;
                const inData = datesInData.length;
                conditions.push(`📅 ${inData}/${totalConfigured} dates spécifiques`);
            }
            if (rule.conditions.heures && rule.conditions.heures.length > 0) {
                conditions.push(`🕐 ${rule.conditions.heures.join(', ')}`);
            }
            if (rule.conditions.jours && rule.conditions.jours.length > 0 && !rule.conditions.jours.includes('toute')) {
                conditions.push(`📆 ${rule.conditions.jours.join(', ')}`);
            }
            if (rule.conditions.mois && rule.conditions.mois.length > 0 && !rule.conditions.mois.includes('tous')) {
                conditions.push(`📆 ${rule.conditions.mois.join(', ')}`);
            }
            if (rule.conditions.saisons && rule.conditions.saisons.length > 0 && !rule.conditions.saisons.includes('toute')) {
                conditions.push(`🌤️ ${rule.conditions.saisons.join(', ')}`);
            }
        }

        const conditionsText = conditions.length > 0 ? conditions.join(' • ') : 'Toujours applicable';

        html += `
            <div style="background: var(--bg-primary); padding: 15px; border-radius: 6px; border-left: 4px solid var(--warning);">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                    <div style="font-weight: 600; color: var(--text-primary);">${ruleName}</div>
                    <div style="font-size: 18px; font-weight: bold; color: var(--success);">${rule.prix} €/kWh</div>
                </div>
                <div style="color: var(--text-secondary); font-size: 14px; margin-bottom: 10px;">${conditionsText}</div>
                <div style="background: var(--gray-50); padding: 10px; border-radius: 4px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                    <div>
                        <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 2px;">Consommation totale</div>
                        <div style="font-weight: 600; color: var(--text-primary);">${stats.consommation.toFixed(2)} kWh</div>
                    </div>
                    <div>
                        <div style="font-size: 12px; color: var(--text-secondary); margin-bottom: 2px;">Coût total</div>
                        <div style="font-weight: 600; color: var(--success);">${stats.cout.toFixed(2)} €</div>
                    </div>
                </div>
            </div>
        `;
    });

    html += `
            </div>
        </div>
    `;

    return html;
}

// Fonction pour fusionner et formater les plages horaires consécutives
function formatTimeRanges(timeRanges) {
    if (!timeRanges || timeRanges.length === 0) return '';

    // Trier par heure de début
    const sorted = timeRanges.sort((a, b) => a.debut - b.debut);

    // Fusionner les plages consécutives
    const merged = [];
    let current = { debut: sorted[0].debut, fin: sorted[0].fin };

    for (let i = 1; i < sorted.length; i++) {
        const range = sorted[i];
        // Si la plage commence exactement où la précédente se termine, fusionner
        if (range.debut.getTime() === current.fin.getTime()) {
            current.fin = range.fin;
        } else {
            merged.push(current);
            current = { debut: range.debut, fin: range.fin };
        }
    }
    merged.push(current);

    // Formater les plages
    return merged.map(range => {
        const startTime = `${range.debut.getHours().toString().padStart(2, '0')}:${range.debut.getMinutes().toString().padStart(2, '0')}`;
        const endTime = `${range.fin.getHours().toString().padStart(2, '0')}:${range.fin.getMinutes().toString().padStart(2, '0')}`;
        return `${startTime}-${endTime}`;
    }).join(', ');
}

function generateDailyDetailsWithTotals(dailyData, tariffType) {
    let html = `
        <div style="margin-bottom: 20px;">
            <h3 style="color: var(--text-primary); border-bottom: 2px solid var(--border-color); padding-bottom: 10px;">📅 Détail par Jour</h3>
            <div style="max-height: 500px; overflow-y: auto; border: 1px solid var(--border-color); border-radius: 6px; background: var(--bg-primary);">
                <table style="width: 100%; border-collapse: collapse;">
                    <thead style="position: sticky; top: 0; background: var(--gray-100); z-index: 1;">
                        <tr>
                            <th style="padding: 12px; text-align: left; border-bottom: 2px solid var(--border-color); font-weight: 600; color: var(--text-primary); width: 120px;">Date</th>
                            <th style="padding: 12px; text-align: left; border-bottom: 2px solid var(--border-color); font-weight: 600; color: var(--text-primary);">Détails</th>
                            <th style="padding: 12px; text-align: right; border-bottom: 2px solid var(--border-color); font-weight: 600; color: var(--text-primary); width: 100px;">kWh</th>
                            <th style="padding: 12px; text-align: right; border-bottom: 2px solid var(--border-color); font-weight: 600; color: var(--text-primary); width: 100px;">Euros</th>
                        </tr>
                    </thead>
                    <tbody>
    `;

    // Grouper par semaine et par mois pour calculer les totaux
    const weeklyData = {};
    const monthlyData = {};

    dailyData.forEach((day, index) => {
        const date = day.date;
        const weekKey = getWeekKey(date);
        const monthKey = getMonthKey(date);

        // Accumuler données hebdomadaires
        if (!weeklyData[weekKey]) {
            weeklyData[weekKey] = {
                consommation: 0,
                cout: 0,
                days: [],
                startDate: date,
                endDate: date
            };
        }
        weeklyData[weekKey].consommation += day.consommation;
        weeklyData[weekKey].cout += day.cout;
        weeklyData[weekKey].days.push(day);
        weeklyData[weekKey].endDate = date;

        // Accumuler données mensuelles
        if (!monthlyData[monthKey]) {
            monthlyData[monthKey] = {
                consommation: 0,
                cout: 0,
                days: [],
                year: date.getFullYear(),
                month: date.getMonth()
            };
        }
        monthlyData[monthKey].consommation += day.consommation;
        monthlyData[monthKey].cout += day.cout;
        monthlyData[monthKey].days.push(day);

        const bgColor = index % 2 === 0 ? 'var(--bg-primary)' : 'var(--gray-50)';
        const dateStr = day.date.toLocaleDateString('fr-FR', {
            weekday: 'short',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });

        // Afficher la ligne du jour
        html += `
            <tr style="background: ${bgColor};">
                <td style="padding: 10px; border-bottom: 1px solid var(--border-color); font-weight: 600; color: var(--text-primary);">${dateStr}</td>
                <td style="padding: 10px; border-bottom: 1px solid var(--border-color); color: var(--text-primary);">
        `;

        // Afficher les détails par règle si disponible
        if (Object.keys(day.ruleDetails).length > 0) {
            html += '<div style="font-size: 13px;">';
            Object.entries(day.ruleDetails).forEach(([ruleName, details]) => {
                const timeRangesStr = formatTimeRanges(details.timeRanges);
                html += `
                    <div style="color: var(--text-secondary); margin-bottom: 3px;">
                        <span style="color: var(--secondary); font-weight: 600;">⚙️ ${ruleName}:</span>
                        ${details.consommation.toFixed(2)} kWh
                        <span style="color: var(--text-secondary); font-size: 11px;">(${timeRangesStr})</span>
                        <span style="color: var(--success); font-weight: 600;">→ ${details.cout.toFixed(2)} €</span>
                    </div>
                `;
            });
            html += '</div>';
        } else {
            html += '<span style="color: var(--text-secondary); font-size: 13px;">—</span>';
        }

        html += `
                </td>
                <td style="padding: 10px; text-align: right; border-bottom: 1px solid var(--border-color); color: var(--text-primary);">${day.consommation.toFixed(2)}</td>
                <td style="padding: 10px; text-align: right; border-bottom: 1px solid var(--border-color); font-weight: 600; color: var(--success);">${day.cout.toFixed(2)}</td>
            </tr>
        `;

        // Vérifier si c'est la fin d'une semaine complète (dimanche)
        const isEndOfWeek = date.getDay() === 0; // 0 = dimanche
        const weekData = weeklyData[weekKey];
        if (isEndOfWeek && weekData.days.length === 7) {
            html += `
                <tr style="background: var(--gray-100); font-weight: 600;">
                    <td colspan="2" style="padding: 10px; border-bottom: 1px solid var(--border-color); text-align: left; color: var(--text-primary);">
                        📊 Total Semaine ${weekKey}
                    </td>
                    <td style="padding: 10px; text-align: right; border-bottom: 1px solid var(--border-color); color: var(--text-primary);">${weekData.consommation.toFixed(2)}</td>
                    <td style="padding: 10px; text-align: right; border-bottom: 1px solid var(--border-color); color: var(--info);">${weekData.cout.toFixed(2)}</td>
                </tr>
            `;
        }

        // Vérifier si c'est la fin d'un mois complet
        const isEndOfMonth = isLastDayOfMonth(date);
        const monthData = monthlyData[monthKey];
        if (isEndOfMonth && isCompleteMonth(monthData.year, monthData.month, monthData.days.length)) {
            const monthName = date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
            html += `
                <tr style="background: var(--gray-100); font-weight: 600;">
                    <td colspan="2" style="padding: 12px; border-bottom: 2px solid var(--border-color); text-align: left; color: var(--text-primary);">
                        📆 Total ${monthName}
                    </td>
                    <td style="padding: 12px; text-align: right; border-bottom: 2px solid var(--border-color); color: var(--text-primary);">${monthData.consommation.toFixed(2)}</td>
                    <td style="padding: 12px; text-align: right; border-bottom: 2px solid var(--border-color); color: var(--success);">${monthData.cout.toFixed(2)}</td>
                </tr>
            `;
        }
    });

    html += `
                    </tbody>
                </table>
            </div>
        </div>
    `;

    return html;
}

// Fonctions helpers pour les calculs de semaine/mois

function getWeekKey(date) {
    const year = date.getFullYear();
    const weekNum = getWeekNumber(date);
    return `${year}-S${weekNum}`;
}

function getMonthKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
}

function getWeekNumber(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

function isLastDayOfMonth(date) {
    const nextDay = new Date(date);
    nextDay.setDate(nextDay.getDate() + 1);
    return nextDay.getMonth() !== date.getMonth();
}

function isCompleteMonth(year, month, daysCount) {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    return daysCount === daysInMonth;
}
// === EXPORT CSV ===

function exportComparisonToCSV() {
    Logger.info("📥 Export CSV des résultats de comparaison");
    const results = [];
    Object.entries(calculatedResults).forEach(([key, result]) => {
        if (key.startsWith("custom_")) {
            const tariffs = TariffManager.load();
            const tariffId = key.replace("custom_", "");
            const tariff = tariffs.find(t => t.id === tariffId);
            const providers = TariffManager.loadProviders();
            const provider = providers.find(p => p.id === tariff?.fournisseurId);
            const providerName = provider ? provider.nom : (tariff?.fournisseur || "Fournisseur inconnu");
            results.push({
                name: tariff?.nom || "Forfait inconnu",
                provider: providerName,
                consumption: result.consumptionCost,
                subscription: result.subscriptionCost,
                total: result.total
            });
        }
    });
    if (results.length === 0) { showErrorMessage("Aucun résultat à exporter"); return; }
    const uniqueMonths = new Set();
    if (consumptionData && consumptionData.length > 0) {
        consumptionData.forEach(row => {
            const monthKey = row.dateDebut.getFullYear() + "-" + String(row.dateDebut.getMonth() + 1).padStart(2, "0");
            uniqueMonths.add(monthKey);
        });
    }
    const nbMonths = uniqueMonths.size || 1;
    results.sort((a, b) => a.total - b.total);
    let csv = "Rang,Forfait,Fournisseur,Coût Consommation (€),Coût Abonnement (€),Coût Total (€),Moyenne Conso/mois (€),Moyenne Abo/mois (€),Moyenne Total/mois (€)\n";
    results.forEach((result, index) => {
        const avgConsumption = nbMonths > 0 ? result.consumption / nbMonths : 0;
        const avgSubscription = nbMonths > 0 ? result.subscription / nbMonths : 0;
        const avgTotal = nbMonths > 0 ? result.total / nbMonths : 0;
        csv += (index + 1) + "," + JSON.stringify(result.name) + "," + JSON.stringify(result.provider) + "," + result.consumption.toFixed(2) + "," + result.subscription.toFixed(2) + "," + result.total.toFixed(2) + "," + avgConsumption.toFixed(2) + "," + avgSubscription.toFixed(2) + "," + avgTotal.toFixed(2) + "\n";
    });
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    const today = new Date();
    const dateStr = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") + "-" + String(today.getDate()).padStart(2, "0");
    link.setAttribute("href", url);
    link.setAttribute("download", "comparaison-forfaits-" + dateStr + ".csv");
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showSuccessMessage("Export CSV réussi : " + results.length + " forfait(s) exporté(s)");
    Logger.info("✅ " + results.length + " forfait(s) exporté(s) en CSV");
}

// === FILTRES ÉCOLOGIQUES ===

function applyEcoFilters() {
    // Relancer les calculs (qui tiendront compte des filtres)
    calculateComparison();
}

function resetEcoFilters() {
    document.getElementById('filterGreen').checked = false;
    document.getElementById('filterVertVolt1').checked = false;
    document.getElementById('filterVertVolt2').checked = false;
    applyEcoFilters();
}
