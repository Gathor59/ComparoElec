// theme.js - Gestion du thème sombre/clair

const ThemeManager = {
    // Charger le thème sauvegardé ou utiliser le thème clair par défaut
    load() {
        const savedTheme = localStorage.getItem('app-theme') || 'light';
        this.apply(savedTheme);
        return savedTheme;
    },

    // Appliquer un thème
    apply(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('app-theme', theme);
        this.updateToggleButton(theme);
    },

    // Basculer entre les thèmes
    toggle() {
        const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
        const newTheme = currentTheme === 'light' ? 'dark' : 'light';
        this.apply(newTheme);
        Logger.info(`🎨 Thème changé: ${newTheme}`);
    },

    // Mettre à jour l'icône du bouton
    updateToggleButton(theme) {
        const button = document.getElementById('themeToggle');
        if (button) {
            button.textContent = theme === 'light' ? '🌙' : '☀️';
            button.title = theme === 'light' ? 'Mode sombre' : 'Mode clair';
        }
    }
};

// Initialiser le thème au chargement
document.addEventListener('DOMContentLoaded', function() {
    ThemeManager.load();
});
