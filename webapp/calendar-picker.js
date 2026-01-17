// calendar-picker.js - Calendrier interactif pour sélection de dates

let calendarCurrentMonth = new Date();
let calendarSelectedDates = new Set();
let calendarRuleIndex = null;

function showCalendarPicker(ruleIndex) {
    calendarRuleIndex = ruleIndex;
    calendarCurrentMonth = new Date();
    calendarSelectedDates = new Set();

    // Récupérer les dates déjà sélectionnées depuis le champ hidden
    const existingDates = getSpecificDates(ruleIndex);
    existingDates.forEach(date => {
        calendarSelectedDates.add(date);
    });

    // Créer la modal
    const modal = document.createElement('div');
    modal.id = 'calendarModal';
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.7);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
    `;

    modal.innerHTML = `
        <div style="background: var(--bg-primary); border-radius: 12px; padding: 20px; max-width: 500px; width: 90%;">
            <h3 style="margin: 0 0 20px 0; text-align: center; color: var(--text-primary);">📅 Sélectionner des dates</h3>

            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                <button onclick="changeCalendarMonth(-1)" style="background: var(--info); color: white; border: none; padding: 8px 15px; border-radius: 5px; cursor: pointer;">◀ Précédent</button>
                <strong id="calendarMonthYear" style="color: var(--text-primary);"></strong>
                <button onclick="changeCalendarMonth(1)" style="background: var(--info); color: white; border: none; padding: 8px 15px; border-radius: 5px; cursor: pointer;">Suivant ▶</button>
            </div>

            <div id="calendarGrid"></div>

            <div style="margin-top: 15px; padding: 10px; background: var(--gray-100); border-radius: 5px;">
                <strong id="selectedCount" style="color: var(--text-primary);">0 date(s) sélectionnée(s)</strong>
            </div>

            <div style="margin-top: 20px; display: flex; gap: 10px; justify-content: flex-end;">
                <button onclick="closeCalendarPicker()" style="background: var(--danger); color: white; border: none; padding: 10px 20px; border-radius: 5px; cursor: pointer;">Annuler</button>
                <button onclick="applyCalendarSelection()" style="background: var(--success); color: white; border: none; padding: 10px 20px; border-radius: 5px; cursor: pointer;">✅ Valider</button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
    renderCalendar();
}

function renderCalendar() {
    const monthNames = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
                       'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
    const dayNames = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

    const year = calendarCurrentMonth.getFullYear();
    const month = calendarCurrentMonth.getMonth();

    // Mettre à jour le titre
    document.getElementById('calendarMonthYear').textContent = `${monthNames[month]} ${year}`;

    // Premier jour du mois (0 = dimanche, 1 = lundi, etc.)
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    // Ajuster pour que lundi soit le premier jour (0 = lundi)
    const startDay = firstDay === 0 ? 6 : firstDay - 1;

    let html = '<div style="display: grid; grid-template-columns: repeat(7, 1fr); gap: 5px;">';

    // En-têtes des jours
    dayNames.forEach(day => {
        html += `<div style="text-align: center; font-weight: bold; padding: 8px; font-size: 12px;">${day}</div>`;
    });

    // Cases vides avant le premier jour
    for (let i = 0; i < startDay; i++) {
        html += '<div></div>';
    }

    // Jours du mois
    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const isSelected = calendarSelectedDates.has(dateStr);
        const bgColor = isSelected ? '#27ae60' : '#ecf0f1';
        const textColor = isSelected ? 'white' : '#2c3e50';

        html += `
            <div onclick="toggleCalendarDate('${dateStr}')"
                 style="
                     text-align: center;
                     padding: 12px;
                     background: ${bgColor};
                     color: ${textColor};
                     border-radius: 5px;
                     cursor: pointer;
                     font-weight: ${isSelected ? 'bold' : 'normal'};
                     transition: all 0.2s;
                 "
                 onmouseover="this.style.transform='scale(1.1)'"
                 onmouseout="this.style.transform='scale(1)'">
                ${day}
            </div>
        `;
    }

    html += '</div>';

    document.getElementById('calendarGrid').innerHTML = html;
    document.getElementById('selectedCount').textContent = `${calendarSelectedDates.size} date(s) sélectionnée(s)`;
}

function toggleCalendarDate(dateStr) {
    if (calendarSelectedDates.has(dateStr)) {
        calendarSelectedDates.delete(dateStr);
    } else {
        calendarSelectedDates.add(dateStr);
    }
    renderCalendar();
}

function changeCalendarMonth(delta) {
    calendarCurrentMonth.setMonth(calendarCurrentMonth.getMonth() + delta);
    renderCalendar();
}

function applyCalendarSelection() {
    if (calendarRuleIndex === null) return;

    // Convertir le Set en tableau et sauvegarder
    const sortedDates = Array.from(calendarSelectedDates).sort();
    setSpecificDates(calendarRuleIndex, sortedDates);

    closeCalendarPicker();
}

function closeCalendarPicker() {
    const modal = document.getElementById('calendarModal');
    if (modal) {
        modal.remove();
    }
    calendarRuleIndex = null;
    calendarSelectedDates.clear();
}
