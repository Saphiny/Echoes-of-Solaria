# Echoes of Solaria

Mini JRPG 16-bit au tour par tour (style *Final Fantasy I–IV*), pensé et calibré en **320×240 pixel-perfect** (ratio 4:3 exact, mise à l'échelle entière ×3 pour l'écran **960×720** de l'**Anbernic RG 406V** et jouable sur smartphone en mode portrait façon Game Boy ou paysage).

**Déploiement GitHub Pages :** `https://saphiny.github.io/Echoes-of-Solaria/`

---

## 1. Commandes (Mobile Tactile Game Boy, RG 406V & Clavier)

| Action | Mobile Tactile (Game Boy) | Manette RG 406V (Gamepad API) | Clavier |
| --- | --- | --- | --- |
| Déplacement / Menus | Joystick tactile gauche | D-Pad ou Stick gauche | Flèches ou `Z` `Q` `S` `D` |
| Valider / Interagir | Bouton `A` | Bouton Sud (`0`) | `Entrée` ou `Espace` |
| Annuler / Retour | Bouton `B` | Bouton Est (`1`) | `Échap`, `Retour arrière` ou `X` |
| Menu complet FF | Bouton `START` | `Start` (`9`) ou Nord (`3`) | `Échap` ou `M` |
| Paramètres / Scan | Bouton `SELECT` | `Select` (`8`) | `Tab` ou `Maj` |

### Mode Mobile & Transparence réglable
- **Portrait (smartphone vertical) :** l'écran 4:3 reste net en haut et le joystick + boutons `A`, `B`, `START`, `SELECT` s'affichent dessous façon Game Boy.
- **Paysage :** l'écran remplit la vue et les commandes tactiles flottent en transparence sur les bords.
- **Dans `Paramètres` (via `SELECT`, l'écran-titre ou le menu `START`) :** réglez le **Pad Tactile** (`Auto` / `Actif` / `Masqué`), l'**Opacité Pad** en direct de **10% à 100%**, l'**Audio Chiptune**, les **Vibrations** et la vitesse des **Chargements** (`Normal` / `Rapide`). En mode `Auto`, le pad tactile s'affiche sur mobile/tablette et se masque automatiquement dès qu'une manette physique est utilisée.

---

## 2. Menu complet style *Final Fantasy* & Écrans de chargement

- **Menu `START` (avec `Paramètres` tout en bas) :**
  - **Objets** : *Fiole d'Aurore*, *Larme d'Éther*, *Élixir Solaire* utilisables hors combat.
  - **Magie** : liste des sorts avec lancer de *Rosée d'Aube* hors combat.
  - **Équipement (4 emplacements)** : `Arme`, `Armure`, **`Accessoire 1`** et **`Accessoire 2`** (gants, anneaux, colliers et broches comme *Anneau d'Ambre*, *Gants d'Aube*, *Collier du Zénith*, *Bague de Nacre*, *Broche d'Étoile*) avec échange et aperçu en direct des stats (`ATQ`, `DEF`, `MAG`, `PV`, `PM`).
  - **Statut**, **Sauver** et **Paramètres** (tout en bas, contenant également l'option **Retour à l'écran titre**).
- **Écrans de chargement rétro :** transitions animées avec barre de progression au démarrage, au lancement de quête, lors des entrées/sorties de bâtiments et du Sanctuaire (portes), et lors de la sauvegarde (aucun chargement entre zones extérieures ni avant les combats).

---

## 3. Planche de sprites PNG intégrée (`spritesheet.png`)

Les sprites personnalisés du jeu (`spritesheet.png`, 512×320 px avec transparence) sont activés par défaut dans `ASSETS` (`useExternalSheet: true`), tout en conservant des sprites procéduraux de repli dans [`game.js`](./game.js) :

- **Mappemonde et intérieurs séparés :** extérieurs des bâtiments (*Refuge d'Ambre*, *Cloître du Zénith*, *Sanctuaire du Crépuscule*), pont du *Gué des Aurores* (`bridge_h` 48×32), *Arbres murmurants* (24×24) et cartes intérieures accessibles via leurs portes.
- **Personnages (20×24, 4 directions × 4 frames) & Combat :** animations complètes du *Pèlerin de Solaria*, de la *Vigile d'Aube*, de la *Luciole d'Écorce*, de la *Sentinelle de Basalte* et de *Sélénéa, Soupir d'Éclipse*.
- **Service Worker :** `spritesheet.png` est pré-mis en cache dans `CORE_ASSETS` pour le jeu hors-ligne.

---

## 4. Déploiement GitHub Pages & Installation PWA / APK

- Le dépôt inclut `.nojekyll`, `manifest.json` (`orientation: "any"`, `display: "fullscreen"`) et `sw.js` (`echoes-of-solaria-v4`).
- **Installer sur smartphone / RG 406V :** ouvrez `https://saphiny.github.io/Echoes-of-Solaria/` dans Chrome, puis **Ajouter à l'écran d'accueil / Installer l'application** pour jouer hors-ligne sans barre de navigation.
- **Convertir en APK :** utilisez **PWABuilder** (`https://www.pwabuilder.com`) ou **Bubblewrap** (`bubblewrap init --manifest="https://saphiny.github.io/Echoes-of-Solaria/manifest.json"` puis `bubblewrap build`).
