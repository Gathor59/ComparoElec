// tempo-utils.js - Utilitaires pour Tempo et gestion des dates

const JOURS_TEMPO = {
    "Rouge": [
        "2024-01-08", "2024-01-09", "2024-01-10", "2024-01-11",
        "2024-01-12", "2024-01-15", "2024-01-16", "2024-01-18", "2024-01-19",
        "2024-02-12", "2024-01-27", "2024-01-28",
        "2024-02-12", "2024-02-27", "2024-02-28",
        "2024-03-04", "2024-03-05", "2024-03-06", 
        "2024-03-11", "2024-03-12", "2024-03-29",
        "2024-12-03", "2024-12-10", "2024-12-11", "2024-12-12",
        "2024-12-13", "2024-12-16", "2024-12-27", "2024-12-30",
        "2025-01-02", "2025-01-03", "2025-01-10", "2025-01-13",
        "2025-01-14", "2025-01-15", "2025-01-16", "2025-01-17",
        "2025-01-20", "2025-01-21", "2025-01-22", "2025-01-30",
        "2025-01-31", "2025-02-03"
    ],
    "Blanc": [
        "2024-01-04", "2024-01-05", "2024-01-06", 
        "2024-01-13", "2024-01-17", "2024-01-20",
        "2024-01-26", "2024-01-29", "2024-01-30", "2024-01-31",
        "2024-02-01", "2024-02-02", "2024-02-05", "2024-02-13",
        "2024-02-19", "2024-02-20", "2024-02-23", "2024-02-24",
        "2024-02-26", "2024-02-29", 
        "2024-03-07", "2024-03-08", "2024-03-13", "2024-03-26",
        "2024-04-10", "2024-04-18", "2024-04-22", "2024-04-23",
        "2024-04-24", "2024-04-25", "2024-04-26",
        "2024-11-14", "2024-11-15", "2024-11-20",
        "2024-11-21", "2024-11-22", "2024-11-28",
        "2024-12-04", "2024-12-09", "2024-12-14",
        "2024-12-17", "2024-12-20", "2024-12-23",
        "2024-12-24", "2024-12-26", "2024-12-28", "2024-12-31",
        "2025-01-04", "2025-01-07", "2025-01-08", "2025-01-09",
        "2025-01-11", "2025-01-18", "2025-01-23", "2025-01-29",
        "2025-02-01", "2025-02-04", "2025-02-05", "2025-02-06",
        "2025-02-07", "2025-02-08", "2025-02-10", "2025-02-11",
        "2025-02-12", "2025-02-13", "2025-02-14", "2025-02-17",
        "2025-02-18", "2025-02-19", "2025-02-28",
        "2025-03-04", "2025-03-05", "2025-03-12", "2025-03-13"
    ]
};

function getTempoColor(date) {
    const hour = date.getHours();
    
    // Calculer la date de référence en format YYYY-MM-DD local
    let year = date.getFullYear();
    let month = date.getMonth();
    let day = date.getDate();
    
    // Si on est entre 00h00 et 06h00, utiliser le jour précédent
    if (hour < 6) {
        day = day - 1;
        // Gérer le passage au mois précédent
        if (day <= 0) {
            month = month - 1;
            if (month < 0) {
                month = 11;
                year = year - 1;
            }
            // Obtenir le dernier jour du mois précédent
            day = new Date(year, month + 1, 0).getDate();
        }
    }
    
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    
    if (JOURS_TEMPO.Rouge.includes(dateStr)) return 'Rouge';
    if (JOURS_TEMPO.Blanc.includes(dateStr)) return 'Blanc';
    return 'Bleu';
}

function isHeureCreuseTempo(date) {
    const hour = date.getHours();
    // Pour Tempo : HP de 6h00 à 22h00, HC de 22h00 à 6h00 le lendemain
    return hour < 6 || hour >= 22;
}

function getWeekNumber(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

function getDayName(dayIndex) {
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    return days[dayIndex];
}

function getDataPeriod(data) {
    if (data.length === 0) return { start: null, end: null, months: 0 };
    
    const dates = data.map(row => row.dateDebut).sort((a, b) => a - b);
    const start = dates[0];
    const end = dates[dates.length - 1];
    
    const months = (end.getFullYear() - start.getFullYear()) * 12 + 
                  (end.getMonth() - start.getMonth()) + 1;
    
    return { start, end, months };
}