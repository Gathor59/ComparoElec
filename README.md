# ComparoElec


Comparateur de tarifs électriques pour analyser et comparer les offres d'électricité en France.

Projet de Sébastien Gavois pour Next.ink, écriture du code avec Claude Code.

## Structure du projet

```
ComparoElec/
├── webapp/              # Application web
├── extension-chrome/    # Extension Chrome
└── extension-firefox/   # Extension Firefox
```

## webapp/

Application web permettant de :
- Importer vos données de consommation (fichiers Excel Enedis)
- Comparer les différents forfaits électriques (Base, HC/HP, Tempo, etc.)
- Visualiser les économies potentielles
- Gérer vos propres forfaits personnalisés

### Utilisation

Ouvrez simplement `webapp/index.html` dans votre navigateur.

## extension-chrome/

Extension Chrome pour faciliter l'import des données depuis les sites des fournisseurs.

## extension-firefox/

Extension Firefox (version adaptée de l'extension Chrome).

## Licence

MIT
