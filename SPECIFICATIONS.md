# Spécifications & Architecture - Quick Notes

Document de cadrage validé lors de la session `/grill-me` du 12/10/2026.

---

## 1. Vision & Objectif
Une application de prise de notes ultra-légère, non intrusive, résidant en arrière-plan dans la zone de notification (systray), invocable instantanément en superposition de l'écran par raccourci clavier global (style PowerToys / Spotlight).

---

## 2. Choix Techniques & Stack
- **Environnement & Runtime** : Node.js (v24.18.0) & npm installés sur la machine Windows.
- **Framework Desktop** : **Electron ultra-optimisé** (fenêtre sans bordure `frameless`, masquée/affichée au raccourci sans relance de process, mémoire contenue).
- **Stockage des données** : Fichiers texte individuels **`.md` (Markdown brut)** dans un répertoire dédié (`./notes` ou configurable dans `%APPDATA%`).
  - Aucun format propriétaire ni base binaire fermée.
  - Indexation et extraction des `#tags` à chaud en mémoire pour une réactivité instantanée.

---

## 3. Comportements & Raccourcis Clavier
- **Raccourci d'invocation global** : `Ctrl + Alt + N` par défaut (enregistré au niveau OS via `globalShortcut`), personnalisable dans les paramètres.
- **Masquage / Minimiser dans le Tray** : Touche `Échap` (ou re-clic en dehors / perte de focus configurable).
- **Nouvelle note** : `Ctrl + N` (crée instantanément une nouvelle note vierge horodatée tout en sauvegardant l'active).
- **Sauvegarde** : Continue en temps réel (auto-save debouncé à la frappe et à la fermeture/masquage). Pas de `Ctrl + Enter` pour vider (réservé pour d'autres usages).
- **Bascule de vue** : Touche `Tab` (ou `Ctrl + O` / raccourci dédié) pour basculer entre :
  - **Vue 1 (Écriture rapide)** : Plein focus sur l'éditeur.
  - **Vue 2 (Explorateur)** : Liste chronologique des notes (date/heure décroissante), barre de recherche et filtres par `#tags`.

---

## 4. Éditeur & Rendu Markdown
- **Style de saisie** : WYSIWYG / Markdown inline fluide (style Notion / Obsidian Live Preview).
  - Formatage visuel direct : Titres (`#`), Gras (`**`), Italique (`*`), Souligné (`<u>`), Listes à puces / cases à cocher.
  - Détection automatique et mise en valeur visuelle des tags `#mon-tag`.

---

## 5. UI / UX & Design
- **Format** : Modale flottante centrée, bords arrondis, légère ombre portée moderne.
- **Thème** : Dark Mode moderne et épuré par défaut (palette slate / zinc, accents soignés pour les tags et highlights) avec bascule Light Mode disponible.
- **Zone de notification (System Tray)** :
  - Icône discrète dans la barre des tâches.
  - Menu contextuel : Ouvrir, Nouvelle note, Paramètres, Quitter.

---

## 6. Prochaines Étapes (Prévues pour demain)
1. Initialisation du projet Node / Electron (`package.json`, scripts, dépendances de base).
2. Configuration du cycle de vie du process principal (`main.js` : tray, fenêtres transparentes/frameless, raccourci global).
3. Développement de l'éditeur Markdown inline et du système d'auto-sauvegarde `.md`.
4. Développement du moteur d'extraction des `#tags` et de la vue d'exploration chronologique.
5. Tests en conditions réelles et packaging.
