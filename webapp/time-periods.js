// time-periods.js - Gestion des périodes horaires HC/HP et personnalisées

function isHeureCreuse(date) {
    const hour = date.getHours();
    const minute = date.getMinutes();
    const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    
    // Vérifier toutes les périodes HC définies
    const hcPeriods = document.querySelectorAll('.hc-period');
    
    for (let period of hcPeriods) {
        const periodNum = period.dataset.period;
        const startInput = document.getElementById(`hcStart${parseInt(periodNum) + 1}`);
        const endInput = document.getElementById(`hcEnd${parseInt(periodNum) + 1}`);
        
        if (startInput && endInput) {
            const start = startInput.value;
            const end = endInput.value;
            
            // Gérer le cas où la période traverse minuit (ex: 22:00 à 06:00)
            if (start > end) {
                if (timeStr >= start || timeStr < end) {
                    return true;
                }
            } else {
                if (timeStr >= start && timeStr < end) {
                    return true;
                }
            }
        }
    }
    
    return false;
}

function isHeureCeuseForDay(date, dayName) {
    const hour = date.getHours();
    const minute = date.getMinutes();
    const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    
    const startInput = document.getElementById(`${dayName}HCStart`);
    const endInput = document.getElementById(`${dayName}HCEnd`);
    
    if (!startInput || !endInput) return false;
    
    const start = startInput.value;
    const end = endInput.value;
    
    // Gérer le cas où la période traverse minuit
    if (start > end) {
        return timeStr >= start || timeStr < end;
    } else {
        return timeStr >= start && timeStr < end;
    }
}

function addHCPeriod() {
    hcPeriodCount++;
    const container = document.getElementById('hcPeriods');
    
    const newPeriod = document.createElement('div');
    newPeriod.className = 'controls hc-period';
    newPeriod.dataset.period = hcPeriodCount - 1;
    
    newPeriod.innerHTML = `
        <div class="control-group">
            <label>Période HC ${hcPeriodCount} - Début</label>
            <input type="time" id="hcStart${hcPeriodCount}" value="12:00">
        </div>
        <div class="control-group">
            <label>Période HC ${hcPeriodCount} - Fin</label>
            <input type="time" id="hcEnd${hcPeriodCount}" value="14:00">
        </div>
        <div class="control-group">
            <button type="button" class="remove-period" onclick="removeHCPeriod(${hcPeriodCount - 1})" style="background: var(--danger); margin-top: 25px;">Supprimer</button>
        </div>
    `;
    
    container.appendChild(newPeriod);
}

function removeHCPeriod(periodIndex) {
    const periods = document.querySelectorAll('.hc-period');
    if (periods.length <= 1) {
        alert('Vous devez garder au moins une période');
        return;
    }
    
    const periodToRemove = document.querySelector(`.hc-period[data-period="${periodIndex}"]`);
    if (periodToRemove) {
        periodToRemove.remove();
    }
}

function toggleCustomMode() {
    const mode = document.getElementById('customMode').value;
    const hourlyMode = document.getElementById('hourlyMode');
    const weeklyMode = document.getElementById('weeklyMode');
    
    if (mode === 'hourly') {
        hourlyMode.style.display = 'block';
        weeklyMode.style.display = 'none';
    } else {
        hourlyMode.style.display = 'none';
        weeklyMode.style.display = 'block';
    }
}

function addCustomPeriod() {
    customPeriodCount++;
    const container = document.getElementById('customPeriods');
    
    const newPeriod = document.createElement('div');
    newPeriod.className = 'controls custom-period';
    newPeriod.dataset.period = customPeriodCount - 1;
    
    newPeriod.innerHTML = `
        <div class="control-group">
            <label>Période ${customPeriodCount} - Début</label>
            <input type="time" id="period${customPeriodCount}Start" value="12:00">
        </div>
        <div class="control-group">
            <label>Période ${customPeriodCount} - Fin</label>
            <input type="time" id="period${customPeriodCount}End" value="14:00">
        </div>
        <div class="control-group">
            <label>Prix Période ${customPeriodCount} (€/kWh)</label>
            <input type="number" id="period${customPeriodCount}Price" value="0.1800" step="0.0001">
        </div>
        <div class="control-group">
            <button type="button" onclick="removeCustomPeriod(${customPeriodCount - 1})" style="background: var(--danger); margin-top: 25px;">Supprimer</button>
        </div>
    `;
    
    container.appendChild(newPeriod);
}

function removeCustomPeriod(periodIndex) {
    const periods = document.querySelectorAll('.custom-period');
    if (periods.length <= 1) {
        alert('Vous devez garder au moins une période');
        return;
    }
    
    const periodToRemove = document.querySelector(`[data-period="${periodIndex}"]`);
    if (periodToRemove) {
        periodToRemove.remove();
    }
}