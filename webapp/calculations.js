// calculations.js - Moteur de calculs tarifaires

// Cache des périodes HC globales pour éviter de lire le DOM à chaque calcul
let globalHCPeriodsCache = null;

// Sauvegarder l'état des filtres écologiques pour les restaurer après recalcul
let savedEcoFilters = {
    green: false,
    vertVolt1: false,
    vertVolt2: false
};

// Désactiver les filtres écologiques pendant les calculs
function disableEcoFilters() {
    const filters = ['filterGreen', 'filterVertVolt1', 'filterVertVolt2'];
    filters.forEach(filterId => {
        const filterElement = document.getElementById(filterId);
        if (filterElement) {
            filterElement.disabled = true;
            // Ajouter un style visuel pour montrer que c'est désactivé
            const label = filterElement.closest('label');
            if (label) {
                label.style.opacity = '0.5';
                label.style.cursor = 'not-allowed';
            }
        }
    });
}

// Réactiver les filtres écologiques après les calculs
function enableEcoFilters() {
    const filters = ['filterGreen', 'filterVertVolt1', 'filterVertVolt2'];
    filters.forEach(filterId => {
        const filterElement = document.getElementById(filterId);
        if (filterElement) {
            filterElement.disabled = false;
            // Restaurer le style visuel
            const label = filterElement.closest('label');
            if (label) {
                label.style.opacity = '1';
                label.style.cursor = 'pointer';
            }
        }
    });
}

// Fonction helper pour obtenir la clé du jour en heure locale (pas UTC)
function getLocalDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function groupData(data, level = 'month') {
    const grouped = {};
    
    data.forEach(row => {
        if (!row.dateDebut) return;

        let key;
        if (level === 'month') {
            key = `${row.dateDebut.getFullYear()}-${String(row.dateDebut.getMonth() + 1).padStart(2, '0')}`;
        } else if (level === 'week') {
            const weekNum = getWeekNumber(row.dateDebut);
            key = `${row.dateDebut.getFullYear()}-S${weekNum}`;
        } else if (level === 'day') {
            key = getLocalDateKey(row.dateDebut); // Utiliser heure locale au lieu de UTC
        }
        
        if (!grouped[key]) {
            grouped[key] = {
                consommation: 0,
                cout: 0,
                details: level === 'month' ? {} : level === 'week' ? {} : [],
                // Détails pour HC/HP
                hcConsommation: 0,
                hpConsommation: 0,
                hcCout: 0,
                hpCout: 0,
                // Détails pour Tempo
                tempoDetails: { 
                    Bleu: { HC: { conso: 0, cout: 0 }, HP: { conso: 0, cout: 0 }, total: 0 },
                    Blanc: { HC: { conso: 0, cout: 0 }, HP: { conso: 0, cout: 0 }, total: 0 },
                    Rouge: { HC: { conso: 0, cout: 0 }, HP: { conso: 0, cout: 0 }, total: 0 }
                },
                // Détails pour personnalisé
                customDetails: {}
            };
        }
        
        grouped[key].consommation += row.consommation;
        grouped[key].cout += row.cout || 0;
        
        // Accumulation HC/HP
        if (row.periode === 'HC') {
            grouped[key].hcConsommation += row.consommation;
            grouped[key].hcCout += row.cout || 0;
        } else if (row.periode === 'HP') {
            grouped[key].hpConsommation += row.consommation;
            grouped[key].hpCout += row.cout || 0;
        }
        
        // Accumulation Tempo
        if (row.couleur && row.periode) {
            const periode = row.periode;
            grouped[key].tempoDetails[row.couleur][periode].conso += row.consommation;
            grouped[key].tempoDetails[row.couleur][periode].cout += row.cout || 0;
            grouped[key].tempoDetails[row.couleur].total += row.cout || 0;
        }
        
        // Accumulation personnalisé
        if (row.jour) {
            if (!grouped[key].customDetails[row.jour]) {
                grouped[key].customDetails[row.jour] = { HC: { conso: 0, cout: 0 }, HP: { conso: 0, cout: 0 } };
            }
            grouped[key].customDetails[row.jour][row.periode].conso += row.consommation;
            grouped[key].customDetails[row.jour][row.periode].cout += row.cout || 0;
        }
        
        if (level === 'day') {
            grouped[key].details.push(row);
        }
    });
    
    return grouped;
}

function calculateComparison() {
    if (consumptionData.length === 0) {
        showErrorMessage('Veuillez charger un fichier de données');
        return;
    }

    Logger.info('🚀 Début du calcul de comparaison');

    // Désactiver les filtres écologiques pendant les calculs
    disableEcoFilters();

    // Récupérer les périodes HC globales UNE SEULE FOIS pour optimiser les performances
    globalHCPeriodsCache = getGlobalHCPeriods();
    Logger.info('⏰ Périodes HC globales:', globalHCPeriodsCache);

    // Afficher l'indicateur de progression
    showProgressIndicator();

    // Vider les résultats précédents
    calculatedResults = {};

    // Récupérer et sauvegarder les filtres écologiques actifs
    const filterGreen = document.getElementById('filterGreen')?.checked || false;
    const filterVertVolt1 = document.getElementById('filterVertVolt1')?.checked || false;
    const filterVertVolt2 = document.getElementById('filterVertVolt2')?.checked || false;
    const hasEcoFilter = filterGreen || filterVertVolt1 || filterVertVolt2;

    // Sauvegarder l'état des filtres
    savedEcoFilters = {
        green: filterGreen,
        vertVolt1: filterVertVolt1,
        vertVolt2: filterVertVolt2
    };

    // Charger tous les forfaits actifs
    let customTariffs = TariffManager.load().filter(t => t.actif !== false);

    // Appliquer les filtres écologiques si actifs
    if (hasEcoFilter) {
        customTariffs = customTariffs.filter(tariff => {
            const isGreen = tariff.isGreen || false;
            const vertVolt = tariff.vertVolt || 0;
            const hasGreenOption = (tariff.greenPrice && tariff.greenPrice > 0) || (tariff.greenKwh && tariff.greenKwh > 0);
            const hasVertVolt1Option = (tariff.vertVolt1Price && tariff.vertVolt1Price > 0) || (tariff.vertVolt1Kwh && tariff.vertVolt1Kwh > 0);
            const hasVertVolt2Option = (tariff.vertVolt2Price && tariff.vertVolt2Price > 0) || (tariff.vertVolt2Kwh && tariff.vertVolt2Kwh > 0);

            // Vérifier si le forfait correspond à au moins un filtre actif
            let matches = false;

            // Filtre 100% vert : inclure si vert par défaut OU si option verte disponible
            if (filterGreen && (isGreen || hasGreenOption || vertVolt >= 1)) {
                matches = true;
            }

            // Filtre VertVolt 1 : inclure si niveau 1/2 par défaut OU si option VertVolt 1 disponible
            if (filterVertVolt1 && (vertVolt >= 1 || hasVertVolt1Option)) {
                matches = true;
            }

            // Filtre VertVolt 2 : inclure si niveau 2 par défaut OU si option VertVolt 2 disponible
            if (filterVertVolt2 && (vertVolt >= 2 || hasVertVolt2Option)) {
                matches = true;
            }

            return matches;
        });

    }

    const totalTariffs = customTariffs.length;
    let completedTariffs = 0;

    if (totalTariffs === 0) {
        if (hasEcoFilter) {
            Logger.warn('⚠️ Aucun forfait ne correspond aux filtres écologiques');
            showErrorMessage('Aucun forfait ne correspond aux critères écologiques sélectionnés. Essayez de décocher certains filtres.');
        } else {
            Logger.warn('⚠️ Aucun forfait actif trouvé');
        }
        hideProgressIndicator();

        // Afficher quand même la comparaison (vide) avec un message d'aide
        displayExtendedComparison();

        // Restaurer l'état des filtres écologiques après l'affichage
        setTimeout(() => {
            if (document.getElementById('filterGreen')) {
                document.getElementById('filterGreen').checked = savedEcoFilters.green;
            }
            if (document.getElementById('filterVertVolt1')) {
                document.getElementById('filterVertVolt1').checked = savedEcoFilters.vertVolt1;
            }
            if (document.getElementById('filterVertVolt2')) {
                document.getElementById('filterVertVolt2').checked = savedEcoFilters.vertVolt2;
            }
            // Réactiver les filtres
            enableEcoFilters();
        }, 50);
        return;
    }
    
    // Fonction pour mettre à jour la progression
    function updateProgress(tariffName) {
        completedTariffs++;
        updateProgressIndicator(completedTariffs, totalTariffs, tariffName);
    }

    // Calculer les forfaits personnalisés un par un
    setTimeout(() => {
        calculateCustomTariffsSequentially(customTariffs, 0, updateProgress, () => {
            Logger.info('✅ Tous les calculs terminés');
            Logger.info('📊 Résultats calculés:', Object.keys(calculatedResults));
            displayExtendedComparison();
            hideProgressIndicator();

            // Restaurer l'état des filtres écologiques après l'affichage
            setTimeout(() => {
                if (document.getElementById('filterGreen')) {
                    document.getElementById('filterGreen').checked = savedEcoFilters.green;
                }
                if (document.getElementById('filterVertVolt1')) {
                    document.getElementById('filterVertVolt1').checked = savedEcoFilters.vertVolt1;
                }
                if (document.getElementById('filterVertVolt2')) {
                    document.getElementById('filterVertVolt2').checked = savedEcoFilters.vertVolt2;
                }
                // Réactiver les filtres
                enableEcoFilters();
            }, 50);
        });
    }, 100);
}

function calculateCustomTariffsSequentially(tariffs, index, updateProgress, onComplete) {
    if (index >= tariffs.length) {
        onComplete();
        return;
    }
    
    const tariff = tariffs[index];

    setTimeout(() => {
        try {
            const period = getDataPeriod(consumptionData);
            const processedData = calculateCustomTariff(tariff, consumptionData);
            const totalConsumptionCost = processedData.reduce((sum, row) => sum + (row.cout || 0), 0);
            const baseSubscriptionCost = period.months * (tariff.tarifs?.abonnement || 0);

            // Utiliser les filtres sauvegardés au début du calcul (pas le DOM qui peut avoir été reconstruit)
            const filterGreen = savedEcoFilters.green;
            const filterVertVolt1 = savedEcoFilters.vertVolt1;
            const filterVertVolt2 = savedEcoFilters.vertVolt2;

            // Calculer les suppléments mensuels écologiques SEULEMENT si le filtre correspondant est actif
            let greenSupplement = 0;
            let vertVolt1Supplement = 0;
            let vertVolt2Supplement = 0;

            // Si filtre 100% vert actif ET forfait a une option verte payante
            if (filterGreen && tariff.greenPrice) {
                greenSupplement = period.months * tariff.greenPrice;
            }

            // Si filtre VertVolt 1 actif ET forfait a une option VertVolt 1 payante
            if (filterVertVolt1 && tariff.vertVolt1Price) {
                vertVolt1Supplement = period.months * tariff.vertVolt1Price;
            }

            // Si filtre VertVolt 2 actif ET forfait a une option VertVolt 2 payante
            if (filterVertVolt2 && tariff.vertVolt2Price) {
                vertVolt2Supplement = period.months * tariff.vertVolt2Price;
            }

            const totalSubscriptionCost = baseSubscriptionCost + greenSupplement + vertVolt1Supplement + vertVolt2Supplement;

            calculatedResults[`custom_${tariff.id}`] = {
                name: tariff.nom,
                data: processedData,
                total: totalConsumptionCost + totalSubscriptionCost,
                consumptionCost: totalConsumptionCost,
                subscriptionCost: totalSubscriptionCost,
                isGreen: tariff.isGreen || false,
                vertVolt: tariff.vertVolt || 0
            };
            
            updateProgress(tariff.nom);
            
            // Passer au suivant
            calculateCustomTariffsSequentially(tariffs, index + 1, updateProgress, onComplete);
        } catch (error) {
            handleError(error, `Calcul forfait ${tariff.nom}`);
            updateProgress(`${tariff.nom} (erreur)`);
            
            // Continuer malgré l'erreur
            calculateCustomTariffsSequentially(tariffs, index + 1, updateProgress, onComplete);
        }
    }, 100);
}

function calculateCustomTariff(tariff, consumptionData) {
    // Utiliser les filtres sauvegardés au début du calcul pour les suppléments par kWh
    const filterGreen = savedEcoFilters.green;
    const filterVertVolt1 = savedEcoFilters.vertVolt1;
    const filterVertVolt2 = savedEcoFilters.vertVolt2;

    // Fonction pour calculer un forfait personnalisé
    return consumptionData.map(row => {
        let price = 0.2016; // Prix par défaut
        let ruleIndex = null;
        let ruleName = null;

        try {
            if (tariff.type === 'simple') {
                price = tariff.tarifs?.simple || 0.2016;
                ruleName = 'Tarif simple';
            } else if (tariff.type === 'hc_hp') {
                // Logique HC/HP personnalisée
                const isHC = isHeureCreuseCustom(row.dateDebut, tariff.tarifs?.heuresCreuses);
                price = isHC ? (tariff.tarifs?.hc || 0.1696) : (tariff.tarifs?.hp || 0.2146);
                ruleName = isHC ? 'HC' : 'HP';
            } else if (tariff.type === 'advanced') {
                // Logique avancée avec règles
                const result = getAdvancedPriceWithRule(row.dateDebut, tariff.tarifs?.grille);
                price = result.price;
                ruleIndex = result.ruleIndex;
                ruleName = result.ruleName;
            } else {
                Logger.warn(`⚠️ Type de tarif inconnu: ${tariff.type}`);
            }
        } catch (error) {
            Logger.error(`Erreur calcul prix ${tariff.nom}:`, error);
            price = 0.2016; // Prix de fallback
        }

        // Ajouter les suppléments écologiques par kWh SEULEMENT si le filtre correspondant est actif
        let greenKwhSupplement = 0;
        let vertVolt1KwhSupplement = 0;
        let vertVolt2KwhSupplement = 0;

        if (filterGreen && tariff.greenKwh) {
            greenKwhSupplement = tariff.greenKwh;
        }

        if (filterVertVolt1 && tariff.vertVolt1Kwh) {
            vertVolt1KwhSupplement = tariff.vertVolt1Kwh;
        }

        if (filterVertVolt2 && tariff.vertVolt2Kwh) {
            vertVolt2KwhSupplement = tariff.vertVolt2Kwh;
        }

        const finalPrice = price + greenKwhSupplement + vertVolt1KwhSupplement + vertVolt2KwhSupplement;

        const result = {
            ...row,
            cout: row.consommation * finalPrice,
            tariffName: tariff.nom,
            ruleIndex: ruleIndex,
            ruleName: ruleName,
            price: finalPrice
        };

        // Pour les tarifs HC/HP, ajouter l'information de période si elle n'existe pas déjà
        if (tariff.type === 'hc_hp' && !result.periode) {
            const isHC = isHeureCreuseCustom(row.dateDebut, tariff.tarifs?.heuresCreuses);
            result.periode = isHC ? 'HC' : 'HP';
        }

        return result;
    });
}

function isHeureCreuseCustom(date, heuresCreuses) {
    // Si le forfait a ses propres heures creuses définies, les utiliser
    if (heuresCreuses && heuresCreuses.length > 0) {
        const hour = date.getHours();
        const minute = date.getMinutes();
        const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

        return heuresCreuses.some(period => {
            const [start, end] = period.split('-');
            if (start > end) {
                return timeStr >= start || timeStr < end;
            } else {
                return timeStr >= start && timeStr < end;
            }
        });
    }

    // Sinon, utiliser le cache des périodes HC globales (optimisation performance)
    const globalPeriods = globalHCPeriodsCache || [];

    if (globalPeriods.length === 0) {
        // Fallback sur les heures par défaut si aucune période globale n'est configurée
        const hour = date.getHours();
        return (hour >= 22 || hour < 6);
    }

    const hour = date.getHours();
    const minute = date.getMinutes();
    const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

    return globalPeriods.some(period => {
        const [start, end] = period.split('-');
        if (start > end) {
            return timeStr >= start || timeStr < end;
        } else {
            return timeStr >= start && timeStr < end;
        }
    });
}

function getAdvancedPrice(date, grille) {
    if (!grille || grille.length === 0) return 0.2016; // Prix par défaut

    // PRIORITE 1 : Chercher d'abord une règle avec DATES SPECIFIQUES
    for (let rule of grille) {
        if (rule.conditions && rule.conditions.specificDates && rule.conditions.specificDates.length > 0) {
            if (ruleApplies(date, rule.conditions)) {
                return rule.prix;
            }
        }
    }

    // PRIORITE 2 : Chercher dans les règles GENERALES (sans dates spécifiques)
    for (let rule of grille) {
        if (!rule.conditions || !rule.conditions.specificDates || rule.conditions.specificDates.length === 0) {
            if (ruleApplies(date, rule.conditions)) {
                return rule.prix;
            }
        }
    }

    // Si aucune règle ne s'applique, utiliser le prix de la première règle par défaut
    return grille[0].prix;
}

function getAdvancedPriceWithRule(date, grille) {
    if (!grille || grille.length === 0) {
        return { price: 0.2016, ruleIndex: null, ruleName: 'Défaut' };
    }

    // PRIORITE 1 : Chercher d'abord une règle avec DATES SPECIFIQUES
    for (let i = 0; i < grille.length; i++) {
        const rule = grille[i];
        if (rule.conditions && rule.conditions.specificDates && rule.conditions.specificDates.length > 0) {
            if (ruleApplies(date, rule.conditions)) {
                return {
                    price: rule.prix,
                    ruleIndex: i,
                    ruleName: rule.nom || `Règle ${i + 1}`
                };
            }
        }
    }

    // PRIORITE 2 : Chercher dans les règles GENERALES (sans dates spécifiques)
    for (let i = 0; i < grille.length; i++) {
        const rule = grille[i];
        if (!rule.conditions || !rule.conditions.specificDates || rule.conditions.specificDates.length === 0) {
            if (ruleApplies(date, rule.conditions)) {
                return {
                    price: rule.prix,
                    ruleIndex: i,
                    ruleName: rule.nom || `Règle ${i + 1}`
                };
            }
        }
    }

    // Si aucune règle ne s'applique, utiliser le prix de la première règle par défaut
    return {
        price: grille[0].prix,
        ruleIndex: 0,
        ruleName: grille[0].nom || 'Règle 1 (défaut)'
    };
}

function ruleApplies(date, conditions) {
    if (!conditions) return true;

    // NOUVEAU : Vérification des dates spécifiques avec gestion correcte du +1
    if (conditions.specificDates && conditions.specificDates.length > 0) {
        const dateStr = getLocalDateKey(date); // Format YYYY-MM-DD en heure locale
        const isSpecificDate = conditions.specificDates.includes(dateStr);
        let isNextDayOfSpecificDate = false;

        // TOUJOURS vérifier si c'est le jour SUIVANT d'une date spécifique avec plage +1
        // (même si on est déjà sur une date spécifique, car on peut être les deux à la fois!)
        if (conditions.heures && conditions.heures.length > 0) {
            // Vérifier si au moins une plage horaire a le suffixe +1
            const hasNextDayRange = conditions.heures.some(h => h.endsWith('+1'));
            if (hasNextDayRange) {
                // Vérifier si hier est une date spécifique
                const yesterday = new Date(date);
                yesterday.setDate(yesterday.getDate() - 1);
                const yesterdayStr = getLocalDateKey(yesterday);
                if (conditions.specificDates.includes(yesterdayStr)) {
                    isNextDayOfSpecificDate = true;
                }
            }
        }

        // Si on n'est ni sur une date spécifique ni le lendemain, règle non applicable
        if (!isSpecificDate && !isNextDayOfSpecificDate) {
            return false;
        }

        // Vérification des heures pour les dates spécifiques
        if (conditions.heures && conditions.heures.length > 0) {
            const hour = date.getHours();
            const minute = date.getMinutes();
            const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

            let hourMatches = false;
            for (let heure of conditions.heures) {
                const hasNextDay = heure.endsWith('+1');
                const cleanHeure = hasNextDay ? heure.slice(0, -2) : heure;
                const [start, end] = cleanHeure.split('-');

                if (hasNextDay) {
                    // Pour une plage +1 avec date spécifique :
                    // - Si on est SUR la date spécifique : vérifier >= start
                    // - Si on est le LENDEMAIN : vérifier < end
                    // - IMPORTANT : On peut être les DEUX à la fois (dates consécutives)!
                    if (isSpecificDate && timeStr >= start) {
                        // On est sur la date spécifique (ex: 17/12 à 22:00)
                        // ET on est après l'heure de début
                        hourMatches = true;
                        break;
                    }
                    if (isNextDayOfSpecificDate && timeStr < end) {
                        // On est le lendemain de la date spécifique (ex: 17/12 à 02:00 après 16/12)
                        // ET on est avant l'heure de fin
                        hourMatches = true;
                        break;
                    }
                } else if (start > end) {
                    // Plage qui traverse minuit (ancienne syntaxe sans +1)
                    if (timeStr >= start || timeStr < end) {
                        hourMatches = true;
                        break;
                    }
                } else {
                    // Plage normale dans la même journée
                    if (timeStr >= start && timeStr < end) {
                        hourMatches = true;
                        break;
                    }
                }
            }
            if (!hourMatches) {
                return false;
            }
        }
        // Si on arrive ici, c'est une date spécifique (ou lendemain) et les heures matchent
        // On ignore les autres conditions (jours/mois/saisons) pour les dates spécifiques
        return true;
    }

    // Vérifier les heures (pour les règles NON spécifiques à une date)
    if (conditions.heures && conditions.heures.length > 0) {
        const hour = date.getHours();
        const minute = date.getMinutes();
        const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

        let hourMatches = false;
        for (let heure of conditions.heures) {
            // Gérer le suffixe +1 pour les plages qui traversent minuit
            const hasNextDay = heure.endsWith('+1');
            const cleanHeure = hasNextDay ? heure.slice(0, -2) : heure;
            const [start, end] = cleanHeure.split('-');

            if (hasNextDay) {
                // Plage qui traverse minuit avec +1 explicite
                // Ex: "06:00-06:00+1" signifie de 06:00 aujourd'hui à 06:00 demain
                if (timeStr >= start || timeStr < end) {
                    hourMatches = true;
                    break;
                }
            } else if (start > end) {
                // Plage qui traverse minuit (ancienne syntaxe, ex: "22:00-06:00")
                if (timeStr >= start || timeStr < end) {
                    hourMatches = true;
                    break;
                }
            } else {
                // Plage normale dans la même journée
                if (timeStr >= start && timeStr < end) {
                    hourMatches = true;
                    break;
                }
            }
        }
        if (!hourMatches) {
            return false;
        }
    }
    
    // Si on a des dates spécifiques, on ignore les autres conditions (jours/mois/saisons)
    if (conditions.specificDates && conditions.specificDates.length > 0) {
        return true;
    }
    
    // Vérifier les jours
    if (conditions.jours && conditions.jours.length > 0 && !conditions.jours.includes('toute')) {
        const dayNames = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
        const dayName = dayNames[date.getDay()];
        
        if (!conditions.jours.includes(dayName)) {
            return false;
        }
    }
    
    // Vérifier les mois
    if (conditions.mois && conditions.mois.length > 0 && !conditions.mois.includes('tous')) {
        const monthNames = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 
                          'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
        const monthName = monthNames[date.getMonth()];
        
        if (!conditions.mois.includes(monthName)) {
            return false;
        }
    }
    
    // Vérifier les saisons
    if (conditions.saisons && conditions.saisons.length > 0 && !conditions.saisons.includes('toute')) {
        const month = date.getMonth();
        let season = '';
        
        if (month >= 2 && month <= 4) season = 'printemps';
        else if (month >= 5 && month <= 7) season = 'ete';
        else if (month >= 8 && month <= 10) season = 'automne';
        else season = 'hiver';
        
        if (!conditions.saisons.includes(season)) {
            return false;
        }
    }
    
    return true;
}