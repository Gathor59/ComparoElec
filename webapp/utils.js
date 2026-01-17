// utils.js - Fonctions utilitaires communes

// === VERSION ===
// IMPORTANT : Incrémenter de +0.1 à chaque mise à jour
const APP_VERSION = "6.0";

// === LOGGING SYSTEM ===
const Logger = {
    enabled: true, // Mettre à false en production

    log(...args) {
        if (this.enabled) console.log(...args);
    },

    warn(...args) {
        if (this.enabled) console.warn(...args);
    },

    error(...args) {
        console.error(...args); // Toujours afficher les erreurs
    },

    info(...args) {
        if (this.enabled) console.info(...args);
    }
};

// === VALIDATION ===
const Validator = {
    isValidPrice(value) {
        const num = parseFloat(value);
        return !isNaN(num) && num >= 0 && num <= 10; // Prix entre 0 et 10€/kWh
    },

    isValidSubscription(value) {
        const num = parseFloat(value);
        return !isNaN(num) && num >= 0 && num <= 1000; // Abonnement entre 0 et 1000€/mois
    },

    isValidTimeRange(start, end) {
        const timeRegex = /^([01]?\d|2[0-3]):([0-5]\d)$/;
        return timeRegex.test(start) && timeRegex.test(end);
    },

    isValidTariffName(name) {
        return typeof name === 'string' && name.trim().length > 0 && name.length <= 100;
    },

    isValidTariffType(type) {
        return ['simple', 'hc_hp', 'advanced'].includes(type);
    },

    validateTariff(tariff) {
        const errors = [];

        if (!this.isValidTariffName(tariff.nom)) {
            errors.push('Le nom du forfait est invalide');
        }

        if (!this.isValidTariffType(tariff.type)) {
            errors.push('Le type de forfait est invalide');
        }

        if (tariff.tarifs?.abonnement !== undefined && !this.isValidSubscription(tariff.tarifs.abonnement)) {
            errors.push('Le montant de l\'abonnement est invalide');
        }

        if (tariff.type === 'simple' && !this.isValidPrice(tariff.tarifs?.simple)) {
            errors.push('Le prix du tarif simple est invalide');
        }

        if (tariff.type === 'hc_hp') {
            if (!this.isValidPrice(tariff.tarifs?.hc)) {
                errors.push('Le prix des heures creuses est invalide');
            }
            if (!this.isValidPrice(tariff.tarifs?.hp)) {
                errors.push('Le prix des heures pleines est invalide');
            }
        }

        return {
            valid: errors.length === 0,
            errors
        };
    }
};

// === FORMATAGE ===
const Formatter = {
    formatPrice(price) {
        return typeof price === 'number' ? price.toFixed(4) : '0.0000';
    },

    formatCurrency(amount) {
        return typeof amount === 'number' ? amount.toFixed(2) + ' €' : '0.00 €';
    },

    formatDate(dateStr) {
        if (!dateStr) return 'N/A';
        try {
            const date = new Date(dateStr);
            return date.toLocaleDateString('fr-FR', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric'
            });
        } catch (e) {
            return dateStr;
        }
    },

    formatConsumption(kwh) {
        return typeof kwh === 'number' ? kwh.toFixed(2) + ' kWh' : '0.00 kWh';
    }
};

// === TARIFF HELPERS ===
const TariffHelper = {
    getTypeLabel(type) {
        const labels = {
            'simple': 'Simple',
            'hc_hp': 'HC/HP',
            'advanced': 'Avancé'
        };
        return labels[type] || type;
    },

    getRulesCount(tariff) {
        if (tariff.type === 'simple') return 1;
        if (tariff.type === 'hc_hp') {
            // HC/HP = toujours 2 règles minimum (HC + HP)
            const hcCount = tariff.tarifs?.heuresCreuses?.length || 0;
            return hcCount > 0 ? hcCount : 2;
        }
        if (tariff.type === 'advanced') {
            return tariff.tarifs?.grille ? tariff.tarifs.grille.length : 0;
        }
        return 0;
    },

    isActive(tariff) {
        return tariff.actif !== false;
    }
};

// === ERROR HANDLING ===
class AppError extends Error {
    constructor(message, type = 'general') {
        super(message);
        this.name = 'AppError';
        this.type = type;
        this.timestamp = new Date();
    }
}

function handleError(error, context = '') {
    Logger.error(`[${context}]`, error);

    let userMessage = 'Une erreur est survenue.';

    if (error instanceof AppError) {
        userMessage = error.message;
    } else if (error.message) {
        userMessage = error.message;
    }

    // Afficher un message à l'utilisateur
    showErrorMessage(userMessage);

    return userMessage;
}

function showErrorMessage(message) {
    // Créer une notification d'erreur temporaire
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: var(--danger);
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 15px rgba(0,0,0,0.3);
        z-index: 10001;
        max-width: 400px;
        animation: slideIn 0.3s ease;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 5000);
}

function showSuccessMessage(message) {
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: var(--success);
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 15px rgba(0,0,0,0.3);
        z-index: 10001;
        max-width: 400px;
        animation: slideIn 0.3s ease;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// === ANIMATIONS CSS ===
if (!document.querySelector('#utils-animations')) {
    const style = document.createElement('style');
    style.id = 'utils-animations';
    style.textContent = `
        @keyframes slideIn {
            from { transform: translateX(400px); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
        }
        @keyframes slideOut {
            from { transform: translateX(0); opacity: 1; }
            to { transform: translateX(400px); opacity: 0; }
        }
    `;
    document.head.appendChild(style);
}

// === COMPLEXITÉ DES FORFAITS ===
const TariffComplexity = {
    /**
     * Calcule le score de complexité d'un forfait
     * @param {Object} tariff - Le forfait à analyser
     * @returns {number} Score de complexité (0-5)
     */
    calculate(tariff) {
        if (!tariff || !tariff.type) return 0;

        // Tarif simple : complexité 0
        if (tariff.type === 'simple') {
            return 0;
        }

        // Tarif HC/HP : complexité 1
        if (tariff.type === 'hc_hp') {
            return 1;
        }

        // Tarif avancé : complexité 2 à 5
        if (tariff.type === 'advanced') {
            let complexity = 2; // Base pour tarif avancé

            if (tariff.tarifs && tariff.tarifs.grille && Array.isArray(tariff.tarifs.grille)) {
                const grille = tariff.tarifs.grille;
                const nbRules = grille.length;

                // Analyser les caractéristiques des règles
                let hasTimeRanges = false;
                let hasWeekdays = false;
                let hasDifferentSeasons = false;
                let hasSpecificMonths = false;
                let uniqueTimePeriods = new Set();

                grille.forEach(rule => {
                    // Vérifier la structure moderne (conditions)
                    if (rule.conditions) {
                        if (rule.conditions.heures && rule.conditions.heures.length > 0) {
                            hasTimeRanges = true;
                            rule.conditions.heures.forEach(h => uniqueTimePeriods.add(h));
                        }
                        if (rule.conditions.jours && rule.conditions.jours.length > 0) {
                            const jours = rule.conditions.jours;
                            if (!jours.includes('tous') && jours.length < 7) hasWeekdays = true;
                        }
                        if (rule.conditions.saisons && rule.conditions.saisons.length > 0) {
                            if (!rule.conditions.saisons.includes('toute')) hasDifferentSeasons = true;
                        }
                        if (rule.conditions.mois && rule.conditions.mois.length > 0) {
                            if (!rule.conditions.mois.includes('tous')) hasSpecificMonths = true;
                        }
                    }

                    // Vérifier aussi l'ancienne structure (datesSpecifiques, etc.)
                    if (rule.datesSpecifiques && rule.datesSpecifiques.length > 0) complexity += 1;
                });

                // Attribution des points de complexité selon le nombre de règles
                if (nbRules >= 12) {
                    complexity += 2;  // Très complexe
                } else if (nbRules >= 8) {
                    complexity += 1.5;
                } else if (nbRules >= 5) {
                    complexity += 1;
                } else if (nbRules >= 3) {
                    complexity += 0.5;
                }

                // Complexité supplémentaire selon les caractéristiques
                if (uniqueTimePeriods.size >= 4) complexity += 1;      // Beaucoup de plages horaires
                if (hasWeekdays) complexity += 0.5;                    // Jours spécifiques
                if (hasDifferentSeasons) complexity += 0.5;            // Saisons différentes
                if (hasSpecificMonths) complexity += 0.5;              // Mois spécifiques

                // Plafonner à 5
                complexity = Math.min(5, Math.round(complexity));
            }

            return complexity;
        }

        return 0;
    },

    /**
     * Retourne le label textuel du niveau de complexité
     * @param {number} score - Score de complexité (0-5)
     * @returns {string} Label du niveau
     */
    getLabel(score) {
        const labels = {
            0: 'Très simple',
            1: 'Simple',
            2: 'Moyen',
            3: 'Complexe',
            4: 'Très complexe',
            5: 'Expert'
        };
        return labels[score] || 'Inconnu';
    },

    /**
     * Retourne une couleur associée au niveau de complexité
     * @param {number} score - Score de complexité (0-5)
     * @returns {string} Code couleur hexadécimal
     */
    getColor(score) {
        const colors = {
            0: '#10b981', // Vert
            1: '#22c55e', // Vert clair
            2: '#eab308', // Jaune
            3: '#f59e0b', // Orange
            4: '#ef4444', // Rouge
            5: '#dc2626'  // Rouge foncé
        };
        return colors[score] || '#6b7280';
    }
};
