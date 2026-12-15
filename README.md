# Echoes of Solaria

Mini JRPG 16-bit au tour par tour (style *Final Fantasy I–IV*), pensé et calibré en **320×240 pixel-perfect** (ratio 4:3 exact, mise à l'échelle entière ×3 pour l'écran **960×720** de l'**Anbernic RG 406V** sous Android).

**Déploiement GitHub Pages :** `https://saphiny.github.io/Echoes-of-Solaria/`

---

## 1. Commandes (RG 406V & Clavier)

| Action | Manette RG 406V (Gamepad API) | Clavier |
| --- | --- | --- |
| Déplacement / Navigation menus | Croix directionnelle (D-Pad) ou Stick gauche | Flèches ou `Z` `Q` `S` `D` |
| Interagir / Confirmer | Bouton Sud (`A` / bouton `0`) | `Entrée` ou `Espace` |
| Annuler / Retour | Bouton Est (`B` / bouton `1`) | `Échap`, `Retour arrière` ou `X` |
| Menu Pause | `Start` (bouton `9`) ou Bouton Nord (bouton `3`) | `Échap` ou `M` |

- Un anti-rebond directionnel de **160 ms** évite le défilement trop rapide dans les menus.
- L'audio Web Audio API se débloque automatiquement dès la première pression de touche, de bouton de manette ou au toucher de l'écran.
- La progression est sauvegardée automatiquement en local dans `localStorage`.

---

## 2. Injecter une planche de sprites PNG (`spritesheet.png`)

Les graphismes procéduraux de repli sont dessinés automatiquement au démarrage sur des canvas hors-écran. Pour utiliser votre propre planche `spritesheet.png` :

1. Placez `spritesheet.png` à la racine du projet (à côté de `index.html`).
2. Ouvrez [`game.js`](./game.js) tout en haut, dans l'objet `ASSETS` :
   ```js
   const ASSETS = {
     useExternalSheet: true,       // <-- passer à true
     spritesheetSrc: './spritesheet.png',
     tileSize: 16,
     ...
   ```
3. Alignez vos tuiles 16×16 et sprites de combat selon les coordonnées `{ x, y, w, h }` définies dans `ASSETS.map` (ou ajustez ces rectangles directement dans `ASSETS.map`).
4. Le Service Worker (`sw.js`) mettra automatiquement `spritesheet.png` en cache dès son premier chargement HTTP 200 pour la lecture hors-ligne.

---

## 3. Déploiement GitHub Pages & Installation sur Anbernic RG 406V

### Déploiement sur GitHub Pages
- Le dépôt contient `.nojekyll` à la racine ainsi que des chemins relatifs (`./`) dans `index.html`, `manifest.json` et `sw.js` pour fonctionner directement depuis le sous-chemin `/Echoes-of-Solaria/`.
- Configuration GitHub Pages : **Settings → Pages → Deploy from a branch**, branche **`main`**, dossier **`/ (root)`**.
- URL publique : `https://saphiny.github.io/Echoes-of-Solaria/`.

### Installer la PWA hors-ligne sur la RG 406V
1. Sur la **RG 406V**, ouvrez **Google Chrome** à l'adresse `https://saphiny.github.io/Echoes-of-Solaria/`.
2. Touchez le menu `⋮` puis **Ajouter à l'écran d'accueil** / **Installer l'application**.
3. Lancez l'icône **Solaria** depuis le lanceur Android : le jeu démarre en **plein écran paysage sans barre d'adresse**, avec support complet hors-ligne grâce à `manifest.json` et `sw.js`.

### Option : Générer un fichier `.apk` Android natif

- **Via PWABuilder (le plus rapide) :**
  1. Rendez-vous sur `https://www.pwabuilder.com` avec l'URL `https://saphiny.github.io/Echoes-of-Solaria/`.
  2. Cliquez sur **Package for stores → Android → Generate Package** pour télécharger un `.apk` signé prêt à copier et installer sur la RG 406V.
- **Via Bubblewrap CLI (Google) :**
  ```bash
  npm i -g @bubblewrap/cli
  bubblewrap init --manifest="https://saphiny.github.io/Echoes-of-Solaria/manifest.json"
  bubblewrap build
  ```
  Installez ensuite `app-release-signed.apk` sur la console (`adb install app-release-signed.apk`).
