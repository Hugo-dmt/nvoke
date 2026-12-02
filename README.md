# Nvoke ⚡

Bloc-notes flottant ultra-léger pour Windows, invoqué instantanément par raccourci clavier et pensé pour alimenter ton **Second Brain** avec ton **Agent I.A.**

---

## 📥 Installation & Mises à jour automatiques

1. Télécharge l'installeur **`Nvoke-Setup-X.Y.Z.exe`** depuis la **[dernière Release GitHub](https://github.com/Hugo-dmt/nvoke/releases/latest)**.
2. Lance l'exécutable : l'installation se fait en **1 clic** et Nvoke démarre automatiquement (icône dans la barre des tâches).
3. Au premier lancement, un **assistant en 2 étapes** configure ton espace et ouvre une note interactive `Welcome.md` pour tester l'éditeur.
4. **Mises à jour automatiques** : une fois installé, Nvoke vérifie chaque jour les nouveautés, télécharge les mises à jour en arrière-plan et les applique automatiquement.

---

## 🤖 Interaction avec ton Agent I.A. (Second Brain)

Nvoke transforme tes prises de notes rapides en matière directement exploitable par **Antigravity, Claude Code, Cursor, ChatGPT ou Claude Web** :

- **Architecture claire (compatible Obsidian ou dossier local)** :
  - `nvoke/` : ton sas de capture rapide (avec sous-dossier `images/`).
  - `nvoke_topics/` : tes fiches projets / thématiques consolidées.
  - `nvoke_archive/` : tes notes déjà traitées et archivées.
- **Directives `@agent` dans tes notes** : tape `/agent` (ou `@agent`) dans n'importe quelle note pour laisser une instruction à ton I.A. (ex: `@agent résume cette réu et liste les actions`). Elle les traitera en priorité lors de la review.
- **Skills prêts à copier (⚙️ Paramètres → Stockage & Agent I.A.)** : Nvoke génère automatiquement 2 configurations adaptées à tes vrais chemins locaux, au format **`SKILL.md`** ou **`Prompt universel`** :
  1. **Consultation & Briefing** : interroger tes notes, préparer ta journée ou retrouver un arbitrage passé.
  2. **Review journalière** : trier ton sas, exécuter tes directives `@agent`, ventiler dans tes dossiers sujets et archiver.

---

## ⌨️ Essentiel des raccourcis & commandes

| Raccourci / Commande | Action |
|---|---|
| **`Ctrl + Alt + N`** *(global)* | Afficher / masquer Nvoke n'importe où sous Windows |
| **`Ctrl + N`** / **`Ctrl + Tab`** | Nouvelle note / Basculer entre **Écrire → Notes → Tâches** |
| **`Alt + C`** / **`Alt + L`** | Mode Compagnon (colonne 25 %) / Verrouiller la fenêtre |
| **`/`** *(`/todo`, `/quote`, `/agent`)* | Menu des commandes rapides + tableaux Markdown & collage d'images (`Ctrl + V`) |
| **`$`** | Insérer une réunion depuis ton calendrier Outlook (`.ics`) |
| **`P`** *(dans Notes)* | Épingler / désépingler une note en accès rapide dans la barre supérieure 📌 |
| **`Ctrl + ?`** | Afficher l'aide-mémoire complet dans l'application |

---

<details>
<summary>🛠️ Pour les développeurs (lancer depuis les sources)</summary>

```powershell
npm install
npm start
```

</details>
