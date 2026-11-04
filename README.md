# Nvoke ⚡

Application de prise de notes ultra-légère, rapide et non-intrusive pour Windows.
Elle réside en tâche de fond dans la zone de notification (systray) et s'invoque instantanément en superposition de l'écran par raccourci clavier.

---

## 🚀 Démarrage rapide

Dans un terminal PowerShell ou invite de commandes dans ce dossier :
```powershell
npm start
```

L'application démarre, se loge dans la barre d'état système (systray) et s'ouvre immédiatement au premier lancement.

---

## ⌨️ Raccourcis Clavier & Éditeur

| Raccourci | Action |
|---|---|
| **`Ctrl + Alt + N`** *(global)* | **Invoquer / Masquer** Nvoke n'importe où sous Windows |
| **`Ctrl + Tab`** | **Bascule circulaire** entre **Écrire** → **Explorer** → **Todos** |
| **`Alt + C`** | **Mode Compagnon réunion** (colonne 25% bord-à-bord à droite de l'écran) |
| **`Alt + L`** | **Verrouiller / Déverrouiller** le maintien de la fenêtre à la perte de focus |
| **`Ctrl + ?`** / **`Ctrl + /`** | **Aide-mémoire** des raccourcis et de la syntaxe Markdown |
| **`Tab`** / **`Shift + Tab`** | **Sortir du formatage inline** ou **indenter / désindenter** d'un niveau |
| **`Shift + Entrée`** *(dans liste)* | **Saut de ligne indenté** sous la puce en cours sans créer de nouvelle puce |
| **`Ctrl + N`** | **Créer une nouvelle note** vierge (enregistre l'active automatiquement) |
| **`Échap`** | **Sauvegarder, réinitialiser** sur une note vierge et masquer l'overlay |
| **`Ctrl + B`** | Entoure la sélection avec `**gras**` |
| **`Ctrl + I`** | Entoure la sélection avec `*italique*` |
| **`Ctrl + U`** | Entoure la sélection avec `<u>souligné</u>` |
| **`Ctrl + S`** | Forcer l'enregistrement immédiat |
| **`Flèches Haut / Bas`** + **`Entrée`** | Naviguer dans les notes (**Explorer**) ou les tâches (**Todos**) |
| **`V`** *(dans Explorer)* | Valider / Dévalider la note sélectionnée (`#validé` + coche tous ses todos) |
| **`Espace`** *(dans Todos)* | Cocher / Décocher la tâche sélectionnée |

---

## ⚡ Slash Commands & Réunions (`$`)

Tape `/` dans l'éditeur pour ouvrir le menu contextuel (ou la commande suivie d'`Espace` / `Entrée`) :
- **`/todo`** : Insère une tâche `- [ ] ` (supporte une échéance `YYMMDD` en début de tâche ou via le calendrier interactif 📅)
- **`/h1`**, **`/h2`**, **`/h3`**, **`/h4`** : Insère un titre de niveau 1 à 4
- **`/bullet`** : Démarre une liste à puces `- `
- **`/quote`** : Démarre une citation `> `
- **`/code`** : Insère un bloc de code préformaté ` ```...``` `
- **`$`** *(dans le titre ou l'éditeur)* : Ouvre le sélecteur de réunions Outlook (`.ics`) du jour et de la semaine pour insérer un tag `$Réunion`

---

## 🖼️ Gestion des Images par collage (Paste) & Redimensionnement

- Fais un simple **`Ctrl + V`** d'une image (capture d'écran, presse-papier) directement dans l'éditeur.
- L'image est enregistrée dans le sous-dossier `images/` de ton dossier de notes (`img_<timestamp>_<id>.png`) et servie via le protocole sécurisé `safe-notes://`.
- Redimensionne la hauteur de l'image directement à la souris via sa poignée inférieure.
- **Nettoyage automatique** : Lors de la suppression d'une note dans l'explorateur, ses images qui ne sont plus référencées par aucune autre note sont automatiquement supprimées du dossier `images/`.

---

## ✨ Fonctionnalités & Architecture

- **Zéro perte de données & Synchronisation temps réel** : Auto-save debouncé avec cache mémoire intelligent (`mtimeMs` + `size`) et surveillance `fs.watch` du dossier de notes (cohabitation transparente avec `/hro-notes-review`).
- **Format 100% ouvert** : Toutes les notes sont des fichiers `.md` stockés dans ton dossier de notes configuré.
- **Indexation dynamique des `#tags`, `@mentions` et `$réunions`** : Mise en valeur automatique sous forme de pastilles colorées persistantes et filtrage instantané dans l'Explorateur.
- **Gestionnaire de Todos Split-View** : Agrégation de toutes les tâches à travers tes notes avec tri par échéance (`YYMMDD`), indicateurs de retard, aperçu contextuel interactif de la note source et validation rapide.
- **Thème Sombre & Thème Clair Ardoise** : Bascule instantanée depuis la barre d'outils.
- **Intégration Obsidian & Second Brain I.A.** : Connexion directe à un coffre Obsidian avec sas `nvoke/` et génération automatique de skills prêts à copier pour agents IA (Antigravity, Claude Code, Cursor, ChatGPT).
- **Mises à jour intégrées** : Notification automatique quotidienne dès qu'une nouvelle release est disponible sur GitHub avec téléchargement en 1 clic.
