// chart.js - Visualisations graphiques pour la comparaison

const ChartManager = {
    // Créer un graphique en barres horizontales pour comparer les forfaits
    createComparisonChart(results, containerId) {
        const container = document.getElementById(containerId);
        if (!container || !results || results.length === 0) return;

        // Trier par coût total
        const sortedResults = [...results].sort((a, b) => a.total - b.total);

        // Prendre les 10 meilleurs forfaits max pour la lisibilité
        const topResults = sortedResults.slice(0, 10);

        const maxTotal = Math.max(...topResults.map(r => r.total));

        let html = `
            <div style="background: var(--bg-primary); padding: 20px; border-radius: 12px; margin-bottom: 20px; box-shadow: var(--shadow-lg);">
                <h3 style="margin: 0 0 20px 0; color: var(--text-primary); display: flex; align-items: center; gap: 10px;">
                    📊 Comparaison Visuelle des Coûts
                    <span style="font-size: 0.75rem; font-weight: 400; color: var(--text-secondary);">(Top ${topResults.length} forfaits)</span>
                </h3>
                <div style="display: flex; flex-direction: column; gap: 12px;">
        `;

        topResults.forEach((result, index) => {
            const percentage = (result.total / maxTotal) * 100;
            const isBest = index === 0;

            // Couleurs en dégradé
            const barColor = isBest
                ? 'linear-gradient(135deg, #10b981, #059669)'
                : `linear-gradient(135deg, var(--primary), var(--secondary))`;

            html += `
                <div style="position: relative;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                        <div style="display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0;">
                            ${isBest ? '<span style="font-size: 16px;">🏆</span>' : `<span style="font-size: 12px; color: var(--text-secondary); width: 20px;">#${index + 1}</span>`}
                            <strong style="color: var(--text-primary); font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${result.name}</strong>
                        </div>
                        <div style="display: flex; gap: 12px; align-items: center; flex-shrink: 0;">
                            <span style="font-size: 11px; color: var(--text-secondary);">${result.provider}</span>
                            <strong style="color: ${isBest ? 'var(--success)' : 'var(--primary)'}; font-size: 14px; min-width: 80px; text-align: right;">
                                ${result.total.toFixed(2)} €
                            </strong>
                        </div>
                    </div>
                    <div style="background: var(--gray-200); height: 28px; border-radius: 6px; overflow: hidden; position: relative;">
                        <div style="background: ${barColor}; height: 100%; width: ${percentage}%; border-radius: 6px; transition: width 0.8s ease; display: flex; align-items: center; padding: 0 10px; min-width: 60px;">
                            <div style="font-size: 11px; color: white; font-weight: 600; white-space: nowrap;">
                                ${(percentage).toFixed(1)}%
                            </div>
                        </div>
                    </div>
                </div>
            `;
        });

        html += `
                </div>
                <div style="margin-top: 15px; padding: 12px; background: var(--gray-100); border-radius: 8px; font-size: 12px; color: var(--text-secondary);">
                    <strong style="color: var(--text-primary);">💡 Astuce :</strong>
                    Les barres représentent le coût total (consommation + abonnement).
                    Le forfait le moins cher est marqué par une couronne 🏆
                </div>
            </div>
        `;

        container.innerHTML = html;
        Logger.info('📊 Graphique de comparaison créé avec succès');
    },

    // Créer un graphique de répartition consommation vs abonnement
    createCostBreakdownChart(results, containerId) {
        const container = document.getElementById(containerId);
        if (!container || !results || results.length === 0) return;

        const sortedResults = [...results].sort((a, b) => a.total - b.total).slice(0, 5);

        let html = `
            <div style="background: var(--bg-primary); padding: 20px; border-radius: 12px; box-shadow: var(--shadow-lg);">
                <h3 style="margin: 0 0 20px 0; color: var(--text-primary);">
                    📈 Répartition des Coûts (Top 5)
                </h3>
                <div style="display: flex; flex-direction: column; gap: 16px;">
        `;

        sortedResults.forEach((result, index) => {
            const consoPercent = (result.consumption / result.total) * 100;
            const aboPercent = (result.subscription / result.total) * 100;

            html += `
                <div>
                    <div style="margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center;">
                        <strong style="color: var(--text-primary); font-size: 13px;">${result.name}</strong>
                        <span style="font-size: 12px; color: var(--text-secondary);">${result.total.toFixed(2)} €</span>
                    </div>
                    <div style="display: flex; height: 24px; border-radius: 6px; overflow: hidden; box-shadow: var(--shadow-sm);">
                        <div style="background: linear-gradient(135deg, #3b82f6, #2563eb); width: ${consoPercent}%; display: flex; align-items: center; justify-content: center; min-width: 40px;">
                            <span style="color: white; font-size: 10px; font-weight: 600;">${result.consumption.toFixed(0)} €</span>
                        </div>
                        <div style="background: linear-gradient(135deg, #8b5cf6, #7c3aed); width: ${aboPercent}%; display: flex; align-items: center; justify-content: center; min-width: 40px;">
                            <span style="color: white; font-size: 10px; font-weight: 600;">${result.subscription.toFixed(0)} €</span>
                        </div>
                    </div>
                </div>
            `;
        });

        html += `
                </div>
                <div style="margin-top: 15px; display: flex; gap: 15px; font-size: 11px; justify-content: center;">
                    <div style="display: flex; align-items: center; gap: 6px;">
                        <div style="width: 12px; height: 12px; background: linear-gradient(135deg, #3b82f6, #2563eb); border-radius: 3px;"></div>
                        <span style="color: var(--text-secondary);">Consommation</span>
                    </div>
                    <div style="display: flex; align-items: center; gap: 6px;">
                        <div style="width: 12px; height: 12px; background: linear-gradient(135deg, #8b5cf6, #7c3aed); border-radius: 3px;"></div>
                        <span style="color: var(--text-secondary);">Abonnement</span>
                    </div>
                </div>
            </div>
        `;

        container.innerHTML = html;
        Logger.info('📈 Graphique de répartition créé avec succès');
    }
};
