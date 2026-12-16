/**
 * ============================================================================
 * ECHOES OF SOLARIA
 * Mini JRPG 16-bit au tour par tour (style Final Fantasy I à IV)
 * Optimisé 4:3 pixel-perfect (320x240) pour Anbernic RG 406V / Android & Web
 * Architecture : Vanilla JS ES6+, HTML5 Canvas, Web Audio API, Gamepad API
 * ============================================================================
 */
'use strict';

// Dimensions natives strictes 4:3 (multiple exact x3 de 960x720 sur RG 406V)
const NATIVE_WIDTH = 320;
const NATIVE_HEIGHT = 240;
const TILE_SIZE = 16;
const SAVE_STORAGE_KEY = 'echoes_of_solaria_save_v1';
const SETTINGS_STORAGE_KEY = 'echoes_of_solaria_settings_v1';

// ============================================================================
// 1. GESTIONNAIRE D'ASSETS (Fallback procédural + support spritesheet.png)
// ============================================================================
/**
 * Objet central ASSETS :
 * Pour remplacer les graphismes procéduraux par une planche PNG externe :
 *   1. Déposez votre fichier "spritesheet.png" à côté de index.html.
 *   2. Passez ASSETS.useExternalSheet à true.
 *   3. Ajustez au besoin les rectangles { x, y, w, h } dans ASSETS.map.
 */
const ASSETS = {
  useExternalSheet: true,
  spritesheetSrc: './spritesheet.png',
  tileSize: TILE_SIZE,
  sheetImage: null,
  loaded: false,

  // Coordonnées de découpe (x, y, w, h) dans spritesheet.png (512x320)
  map: {
    // Tuiles d'environnement & objets 16x16 (et éléments multi-tuiles)
    grass_amber:      { x: 0,   y: 0,  w: 16, h: 16 },
    grass_flower:     { x: 16,  y: 0,  w: 16, h: 16 },
    path_stone:       { x: 32,  y: 0,  w: 16, h: 16 },
    water_0:          { x: 48,  y: 0,  w: 16, h: 16 },
    water_1:          { x: 64,  y: 0,  w: 16, h: 16 },
    bridge:           { x: 80,  y: 0,  w: 16, h: 16 },
    forest_floor:     { x: 96,  y: 0,  w: 16, h: 16 },
    cloister_floor:   { x: 112, y: 0,  w: 16, h: 16 },
    cloister_wall:    { x: 128, y: 0,  w: 16, h: 16 },
    sanctuary_floor:  { x: 144, y: 0,  w: 16, h: 16 },
    sanctuary_wall:   { x: 160, y: 0,  w: 16, h: 16 },
    chest_closed:     { x: 176, y: 0,  w: 16, h: 16 },
    chest_open:       { x: 192, y: 0,  w: 16, h: 16 },
    icon_sun:         { x: 208, y: 0,  w: 16, h: 16 },
    echo_crystal:     { x: 224, y: 0,  w: 16, h: 16 },
    icon_fiole:       { x: 240, y: 0,  w: 16, h: 16 },
    icon_larme:       { x: 256, y: 0,  w: 16, h: 16 },
    icon_sword:       { x: 272, y: 0,  w: 16, h: 16 },
    icon_armor:       { x: 288, y: 0,  w: 16, h: 16 },
    tree_whisper:     { x: 304, y: 0,  w: 24, h: 24 },
    bridge_h:         { x: 328, y: 0,  w: 48, h: 32 },

    // Sprites combat vue latérale (48x48 héros, 40x40 luciole, 48x48 sentinelle, 56x56 sélénéa)
    battle_hero_idle:       { x: 0,   y: 112, w: 48, h: 48 },
    battle_hero_attack:     { x: 48,  y: 112, w: 48, h: 48 },
    battle_hero_cast:       { x: 96,  y: 112, w: 48, h: 48 },
    battle_hero_hurt:       { x: 144, y: 112, w: 48, h: 48 },
    battle_hero_ko:         { x: 192, y: 112, w: 48, h: 48 },

    enemy_luciole:          { x: 0,   y: 160, w: 40, h: 40 },
    enemy_luciole_idle:     { x: 0,   y: 160, w: 40, h: 40 },
    enemy_luciole_attack:   { x: 40,  y: 160, w: 40, h: 40 },
    enemy_luciole_hurt:     { x: 80,  y: 160, w: 40, h: 40 },

    enemy_sentinelle:       { x: 128, y: 160, w: 48, h: 48 },
    enemy_sentinelle_idle:  { x: 128, y: 160, w: 48, h: 48 },
    enemy_sentinelle_attack:{ x: 176, y: 160, w: 48, h: 48 },
    enemy_sentinelle_hurt:  { x: 224, y: 160, w: 48, h: 48 },
    enemy_sentinelle_ko:    { x: 272, y: 160, w: 48, h: 48 },

    enemy_selenea:          { x: 0,   y: 216, w: 56, h: 56 },
    enemy_selenea_idle_0:   { x: 0,   y: 216, w: 56, h: 56 },
    enemy_selenea_idle_1:   { x: 56,  y: 216, w: 56, h: 56 },
    enemy_selenea_attack:   { x: 112, y: 216, w: 56, h: 56 },
    enemy_selenea_hurt:     { x: 168, y: 216, w: 56, h: 56 },
    enemy_selenea_ko:       { x: 224, y: 216, w: 56, h: 56 }
  },

  // Canvas hors-écran générés en repli (Fallback)
  sprites: {}
};

// Enregistrement des animations 4 directions x 4 frames (20x24) dans ASSETS.map
(() => {
  const dirs = ['down', 'up', 'left', 'right'];
  for (const [prefix, yPos] of [['hero', 32], ['npc_vigile', 56], ['npc_selenea', 80]]) {
    for (let di = 0; di < dirs.length; di++) {
      for (let f = 0; f < 4; f++) {
        ASSETS.map[`${prefix}_${dirs[di]}_${f}`] = { x: (di * 4 + f) * 20, y: yPos, w: 20, h: 24 };
      }
    }
  }
  for (let f = 0; f < 4; f++) {
    ASSETS.map[`npc_vigile_${f}`] = { x: f * 20, y: 56, w: 20, h: 24 };
    ASSETS.map[`npc_selenea_${f}`] = { x: f * 20, y: 80, w: 20, h: 24 };
  }
})();

/**
 * Fabrique de sprites et tuiles pixel-art procéduraux sur canvas hors-écran.
 */
class SpriteBank {
  static createCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return c;
  }

  static paintGrid(w, h, rows, palette) {
    const c = SpriteBank.createCanvas(w, h);
    const ctx = c.getContext('2d');
    for (let y = 0; y < rows.length && y < h; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length && x < w; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const col = palette[ch];
        if (col) {
          ctx.fillStyle = col;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return c;
  }

  static flipHorizontal(srcCanvas) {
    const c = SpriteBank.createCanvas(srcCanvas.width, srcCanvas.height);
    const ctx = c.getContext('2d');
    ctx.translate(srcCanvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(srcCanvas, 0, 0);
    return c;
  }

  static init() {
    // --- TUILES 16x16 ---
    ASSETS.sprites.grass_amber = SpriteBank.buildGrass(false);
    ASSETS.sprites.grass_flower = SpriteBank.buildGrass(true);
    ASSETS.sprites.path_stone = SpriteBank.buildPathStone();
    ASSETS.sprites.water_0 = SpriteBank.buildWater(0);
    ASSETS.sprites.water_1 = SpriteBank.buildWater(1);
    ASSETS.sprites.bridge = SpriteBank.buildBridge();
    ASSETS.sprites.forest_floor = SpriteBank.buildForestFloor();
    ASSETS.sprites.tree_whisper = SpriteBank.buildTreeWhisper();
    ASSETS.sprites.cloister_floor = SpriteBank.buildCloisterFloor();
    ASSETS.sprites.cloister_wall = SpriteBank.buildCloisterWall();
    ASSETS.sprites.cloister_arch = SpriteBank.buildCloisterArch();
    ASSETS.sprites.sanctuary_floor = SpriteBank.buildSanctuaryFloor();
    ASSETS.sprites.sanctuary_wall = SpriteBank.buildSanctuaryWall();
    ASSETS.sprites.cliff = SpriteBank.buildCliff();
    ASSETS.sprites.chest_closed = SpriteBank.buildChest(false);
    ASSETS.sprites.chest_open = SpriteBank.buildChest(true);
    ASSETS.sprites.stele = SpriteBank.buildStele();
    ASSETS.sprites.echo_crystal = SpriteBank.buildEchoCrystal();

    // Bâtiments extérieurs & intérieurs 16x16
    ASSETS.sprites.house_roof = SpriteBank.buildHouseRoof('#9c4a35', '#c46646', '#6b2c1f', '#e8c678');
    ASSETS.sprites.house_wall = SpriteBank.buildHouseWall();
    ASSETS.sprites.cloister_roof = SpriteBank.buildHouseRoof('#4e548a', '#737bb8', '#303461', '#f5d88a');
    ASSETS.sprites.temple_roof = SpriteBank.buildHouseRoof('#231d4a', '#3c3278', '#14102e', '#d9b566');
    ASSETS.sprites.door_closed = SpriteBank.buildDoor(false);
    ASSETS.sprites.sanctuary_door = SpriteBank.buildDoor(true);
    ASSETS.sprites.door_mat = SpriteBank.buildDoorMat();
    ASSETS.sprites.wood_floor = SpriteBank.buildWoodFloor();
    ASSETS.sprites.wood_wall = SpriteBank.buildWoodWall();
    ASSETS.sprites.bed = SpriteBank.buildBed();
    ASSETS.sprites.table = SpriteBank.buildTable();

    // Icônes UI de repli (si planche pas encore chargée)
    ASSETS.sprites.icon_sun = ASSETS.sprites.echo_crystal;
    ASSETS.sprites.icon_fiole = ASSETS.sprites.chest_closed;
    ASSETS.sprites.icon_larme = ASSETS.sprites.echo_crystal;
    ASSETS.sprites.icon_sword = ASSETS.sprites.stele;
    ASSETS.sprites.icon_armor = ASSETS.sprites.cloister_wall;

    // --- EXPLORATION : PÈLERIN DE SOLARIA (repli 16x16 pour 4 dirs x 4 frames) ---
    ASSETS.sprites.hero_down_0 = SpriteBank.buildHeroDown(0);
    ASSETS.sprites.hero_down_1 = SpriteBank.buildHeroDown(1);
    ASSETS.sprites.hero_up_0 = SpriteBank.buildHeroUp(0);
    ASSETS.sprites.hero_up_1 = SpriteBank.buildHeroUp(1);
    ASSETS.sprites.hero_left_0 = SpriteBank.buildHeroSide(0);
    ASSETS.sprites.hero_left_1 = SpriteBank.buildHeroSide(1);
    ASSETS.sprites.hero_right_0 = SpriteBank.flipHorizontal(ASSETS.sprites.hero_left_0);
    ASSETS.sprites.hero_right_1 = SpriteBank.flipHorizontal(ASSETS.sprites.hero_left_1);
    for (const d of ['down', 'up', 'left', 'right']) {
      ASSETS.sprites[`hero_${d}_2`] = ASSETS.sprites[`hero_${d}_0`];
      ASSETS.sprites[`hero_${d}_3`] = ASSETS.sprites[`hero_${d}_1`];
    }

    // --- EXPLORATION : PNJ ---
    ASSETS.sprites.npc_vigile_0 = SpriteBank.buildVigile(0);
    ASSETS.sprites.npc_vigile_1 = SpriteBank.buildVigile(1);
    ASSETS.sprites.npc_vigile_2 = ASSETS.sprites.npc_vigile_0;
    ASSETS.sprites.npc_vigile_3 = ASSETS.sprites.npc_vigile_1;
    ASSETS.sprites.npc_selenea_0 = SpriteBank.buildSeleneaMap(0);
    ASSETS.sprites.npc_selenea_1 = SpriteBank.buildSeleneaMap(1);
    ASSETS.sprites.npc_selenea_2 = ASSETS.sprites.npc_selenea_0;
    ASSETS.sprites.npc_selenea_3 = ASSETS.sprites.npc_selenea_1;
    for (const d of ['down', 'up', 'left', 'right']) {
      for (let f = 0; f < 4; f++) {
        ASSETS.sprites[`npc_vigile_${d}_${f}`] = ASSETS.sprites[`npc_vigile_${f % 2}`];
        ASSETS.sprites[`npc_selenea_${d}_${f}`] = ASSETS.sprites[`npc_selenea_${f % 2}`];
      }
    }

    // --- COMBAT VUE LATÉRALE ---
    ASSETS.sprites.battle_hero_idle = SpriteBank.buildBattleHero('idle');
    ASSETS.sprites.battle_hero_attack = SpriteBank.buildBattleHero('attack');
    ASSETS.sprites.battle_hero_cast = SpriteBank.buildBattleHero('cast');
    ASSETS.sprites.battle_hero_hurt = SpriteBank.buildBattleHero('hurt');
    ASSETS.sprites.battle_hero_ko = ASSETS.sprites.battle_hero_hurt;
    ASSETS.sprites.enemy_luciole = SpriteBank.buildEnemyLuciole();
    ASSETS.sprites.enemy_luciole_idle = ASSETS.sprites.enemy_luciole;
    ASSETS.sprites.enemy_luciole_attack = ASSETS.sprites.enemy_luciole;
    ASSETS.sprites.enemy_luciole_hurt = ASSETS.sprites.enemy_luciole;
    ASSETS.sprites.enemy_sentinelle = SpriteBank.buildEnemySentinelle();
    ASSETS.sprites.enemy_sentinelle_idle = ASSETS.sprites.enemy_sentinelle;
    ASSETS.sprites.enemy_sentinelle_attack = ASSETS.sprites.enemy_sentinelle;
    ASSETS.sprites.enemy_sentinelle_hurt = ASSETS.sprites.enemy_sentinelle;
    ASSETS.sprites.enemy_sentinelle_ko = ASSETS.sprites.enemy_sentinelle;
    ASSETS.sprites.enemy_selenea = SpriteBank.buildEnemySelenea();
    ASSETS.sprites.enemy_selenea_idle_0 = ASSETS.sprites.enemy_selenea;
    ASSETS.sprites.enemy_selenea_idle_1 = ASSETS.sprites.enemy_selenea;
    ASSETS.sprites.enemy_selenea_attack = ASSETS.sprites.enemy_selenea;
    ASSETS.sprites.enemy_selenea_hurt = ASSETS.sprites.enemy_selenea;
    ASSETS.sprites.enemy_selenea_ko = ASSETS.sprites.enemy_selenea;

    // Chargement optionnel de la planche externe si activée dans ASSETS
    if (ASSETS.useExternalSheet && ASSETS.spritesheetSrc) {
      const img = new Image();
      img.onload = () => {
        ASSETS.sheetImage = img;
        ASSETS.loaded = true;
      };
      img.onerror = () => {
        console.warn('spritesheet.png introuvable : utilisation des sprites procéduraux.');
      };
      img.src = ASSETS.spritesheetSrc;
    }
  }

  static draw(ctx, key, dx, dy, dw, dh) {
    const w = dw || (ASSETS.map[key] ? ASSETS.map[key].w : TILE_SIZE);
    const h = dh || (ASSETS.map[key] ? ASSETS.map[key].h : TILE_SIZE);
    if (ASSETS.useExternalSheet && ASSETS.loaded && ASSETS.sheetImage && ASSETS.map[key]) {
      const r = ASSETS.map[key];
      ctx.drawImage(ASSETS.sheetImage, r.x, r.y, r.w, r.h, Math.round(dx), Math.round(dy), w, h);
      return;
    }
    const spr = ASSETS.sprites[key];
    if (spr) {
      ctx.drawImage(spr, Math.round(dx), Math.round(dy), w, h);
    }
  }

  static buildHouseRoof(darkCol, midCol, shadowCol, trimCol) {
    const c = SpriteBank.createCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.fillStyle = darkCol;
    ctx.fillRect(0, 0, 16, 16);
    for (let y = 0; y < 14; y += 4) {
      ctx.fillStyle = midCol;
      ctx.fillRect(0, y, 16, 2);
      ctx.fillStyle = shadowCol;
      ctx.fillRect(0, y + 3, 16, 1);
      for (let x = (y % 8 === 0 ? 0 : 2); x < 16; x += 4) {
        ctx.fillRect(x, y, 1, 3);
      }
    }
    ctx.fillStyle = trimCol;
    ctx.fillRect(0, 14, 16, 2);
    return c;
  }

  static buildHouseWall() {
    const c = SpriteBank.createCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#cfc3a9';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#5c3b28';
    ctx.fillRect(0, 0, 16, 2);
    ctx.fillRect(0, 0, 2, 16);
    ctx.fillRect(14, 0, 2, 16);
    ctx.fillRect(0, 14, 16, 2);
    // Fenêtre éclairée d'ambre
    ctx.fillStyle = '#3b2418';
    ctx.fillRect(5, 4, 6, 7);
    ctx.fillStyle = '#f5d88a';
    ctx.fillRect(6, 5, 4, 5);
    ctx.fillStyle = '#5c3b28';
    ctx.fillRect(7, 5, 1, 5);
    ctx.fillRect(6, 7, 4, 1);
    return c;
  }

  static buildDoor(isSanctuary) {
    const c = SpriteBank.createCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.fillStyle = isSanctuary ? '#2a274d' : '#a89c84';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = isSanctuary ? '#e6c26b' : '#523420';
    ctx.fillRect(2, 1, 12, 15);
    ctx.fillStyle = isSanctuary ? '#120e2b' : '#784e30';
    ctx.fillRect(4, 3, 8, 12);
    ctx.fillStyle = isSanctuary ? '#7862c9' : '#4a2e1a';
    ctx.fillRect(7, 3, 2, 12);
    ctx.fillStyle = '#f5d88a';
    ctx.fillRect(10, 8, 2, 2);
    ctx.fillStyle = isSanctuary ? '#504b80' : '#7d7260';
    ctx.fillRect(2, 15, 12, 1);
    return c;
  }

  static buildDoorMat() {
    const c = SpriteBank.createCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#18142e';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#8c383b';
    ctx.fillRect(2, 3, 12, 10);
    ctx.fillStyle = '#e8c474';
    ctx.strokeRect(2.5, 3.5, 11, 9);
    // Petite flèche d'indication vers la sortie
    ctx.fillRect(7, 6, 2, 4);
    ctx.fillRect(5, 8, 6, 1);
    ctx.fillRect(6, 9, 4, 1);
    return c;
  }

  static buildWoodFloor() {
    const c = SpriteBank.createCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#734a2d';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#875938';
    ctx.fillRect(0, 1, 16, 2);
    ctx.fillRect(0, 5, 16, 2);
    ctx.fillRect(0, 9, 16, 2);
    ctx.fillRect(0, 13, 16, 2);
    ctx.fillStyle = '#4d2f1a';
    for (let y = 0; y < 16; y += 4) {
      ctx.fillRect(0, y + 3, 16, 1);
      ctx.fillRect(y % 8 === 0 ? 6 : 11, y, 1, 4);
    }
    return c;
  }

  static buildWoodWall() {
    const c = SpriteBank.createCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#3c2516';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#5c3a24';
    ctx.fillRect(1, 2, 14, 11);
    ctx.fillStyle = '#b3a384';
    ctx.fillRect(2, 3, 12, 6);
    ctx.fillStyle = '#29180e';
    ctx.fillRect(0, 14, 16, 2);
    return c;
  }

  static buildBed() {
    const c = SpriteBank.createCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.drawImage(SpriteBank.buildWoodFloor(), 0, 0);
    ctx.fillStyle = '#4a2d19';
    ctx.fillRect(2, 1, 12, 14);
    ctx.fillStyle = '#e8eaf6';
    ctx.fillRect(4, 3, 8, 3);
    ctx.fillStyle = '#335ea8';
    ctx.fillRect(3, 6, 10, 8);
    ctx.fillStyle = '#5685cf';
    ctx.fillRect(4, 7, 8, 4);
    ctx.fillStyle = '#f5d88a';
    ctx.fillRect(3, 6, 10, 1);
    return c;
  }

  static buildTable() {
    const c = SpriteBank.createCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.drawImage(SpriteBank.buildWoodFloor(), 0, 0);
    ctx.fillStyle = '#3b2213';
    ctx.fillRect(2, 10, 2, 5);
    ctx.fillRect(12, 10, 2, 5);
    ctx.fillStyle = '#875736';
    ctx.fillRect(1, 4, 14, 7);
    ctx.fillStyle = '#5e3a21';
    ctx.fillRect(1, 9, 14, 2);
    // Grimoire & bougie
    ctx.fillStyle = '#f5e6ba';
    ctx.fillRect(4, 5, 5, 4);
    ctx.fillStyle = '#d6c18d';
    ctx.fillRect(6, 5, 1, 4);
    ctx.fillStyle = '#fff5b8';
    ctx.fillRect(11, 3, 2, 4);
    ctx.fillStyle = '#ffaa3b';
    ctx.fillRect(11, 2, 2, 1);
    return c;
  }

  // --- Construction des tuiles ---
  static buildGrass(withFlowers) {
    const c = SpriteBank.createCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5f7b41';
    ctx.fillRect(0, 0, 16, 16);
    const blades = [
      [2, 3, '#7e9c4c'], [3, 2, '#b9a85a'], [7, 6, '#7e9c4c'], [8, 5, '#ceb564'],
      [12, 2, '#7e9c4c'], [13, 1, '#ceb564'], [4, 11, '#7e9c4c'], [5, 10, '#b9a85a'],
      [11, 13, '#7e9c4c'], [12, 12, '#ceb564'], [1, 14, '#4e6835'], [14, 8, '#4e6835'],
      [9, 10, '#6e8c48'], [6, 14, '#4e6835']
    ];
    for (const [x, y, col] of blades) {
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
    if (withFlowers) {
      const flowers = [[4, 5], [11, 9], [7, 13]];
      for (const [fx, fy] of flowers) {
        ctx.fillStyle = '#f6e7a6';
        ctx.fillRect(fx, fy - 1, 1, 1);
        ctx.fillRect(fx, fy + 1, 1, 1);
        ctx.fillRect(fx - 1, fy, 1, 1);
        ctx.fillRect(fx + 1, fy, 1, 1);
        ctx.fillStyle = '#fff9de';
        ctx.fillRect(fx, fy, 1, 1);
      }
    }
    return c;
  }

  static buildPathStone() {
    const c = SpriteBank.createCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#8b7b5c';
    ctx.fillRect(0, 0, 16, 16);
    const stones = [
      [1, 1, 6, 5, '#b6a47e', '#6f6147'],
      [8, 2, 7, 6, '#aa9874', '#6f6147'],
      [2, 8, 5, 6, '#aa9874', '#6f6147'],
      [9, 9, 6, 5, '#bca982', '#6f6147']
    ];
    for (const [x, y, w, h, light, dark] of stones) {
      ctx.fillStyle = light;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#d3c299';
      ctx.fillRect(x, y, w - 1, 1);
      ctx.fillRect(x, y, 1, h - 1);
      ctx.fillStyle = dark;
      ctx.fillRect(x + 1, y + h - 1, w - 1, 1);
      ctx.fillRect(x + w - 1, y + 1, 1, h - 1);
    }
    return c;
  }

  static buildWater(frame) {
    const c = SpriteBank.createCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2d4b7a';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#3d6396';
    ctx.fillRect(0, 2, 16, 2);
    ctx.fillRect(0, 10, 16, 2);
    const shift = frame === 0 ? 0 : 4;
    ctx.fillStyle = '#8eb5dc';
    ctx.fillRect((2 + shift) % 14, 3, 4, 1);
    ctx.fillRect((9 + shift) % 14, 7, 5, 1);
    ctx.fillRect((4 + shift) % 14, 12, 4, 1);
    ctx.fillStyle = '#e7dcb8'; // reflet nacré d'aurore
    ctx.fillRect((3 + shift) % 14, 3, 2, 1);
    ctx.fillRect((10 + shift) % 14, 12, 2, 1);
    return c;
  }

  static buildBridge() {
    const c = SpriteBank.createCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#7e766b';
    ctx.fillRect(0, 0, 16, 16);
    // Dalles du pont de pierre avec parapets dorés sur les côtés
    ctx.fillStyle = '#c8beab';
    ctx.fillRect(0, 0, 2, 16);
    ctx.fillRect(14, 0, 2, 16);
    ctx.fillStyle = '#60584e';
    ctx.fillRect(2, 0, 1, 16);
    ctx.fillRect(13, 0, 1, 16);
    for (let y = 0; y < 16; y += 4) {
      ctx.fillStyle = '#a99e8b';
      ctx.fillRect(3, y, 10, 3);
      ctx.fillStyle = '#d4c9b2';
      ctx.fillRect(3, y, 10, 1);
      ctx.fillStyle = '#5c544a';
      ctx.fillRect(3, y + 3, 10, 1);
    }
    return c;
  }

  static buildForestFloor() {
    const c = SpriteBank.createCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2d4739';
    ctx.fillRect(0, 0, 16, 16);
    const specks = [
      [2, 2, '#3d5e48'], [5, 6, '#3d5e48'], [12, 4, '#5a6e4c'],
      [9, 11, '#3d5e48'], [3, 13, '#80794d'], [13, 13, '#3d5e48'],
      [7, 3, '#21352a'], [10, 8, '#21352a'], [4, 9, '#5e8878']
    ];
    for (const [x, y, col] of specks) {
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
    return c;
  }

  static buildTreeWhisper() {
    const pal = {
      'k': '#14201c',
      'd': '#213d32',
      'm': '#335a44',
      'l': '#577c4e',
      'g': '#c6ae5c',
      't': '#5a3d2b',
      'b': '#3b2519',
      's': '#243a2e'
    };
    return SpriteBank.paintGrid(16, 16, [
      '.....kkkkkk.....',
      '...kkllllllkk...',
      '..kllgggggllmk..',
      '.kllgllllllmmmk.',
      '.klmmmmmmmmmmmk.',
      'kkmmmllllmmmmmdk',
      'kmmllggggmmmmmdd',
      'kmmmmmmmmmmmdddd',
      'kdddmmmmmmdddddk',
      '.kddddddddddddk.',
      '..kkddddddddkk..',
      '....kkkttkkk....',
      '......bttb......',
      '......bttb......',
      '....ssbttbss....',
      '................'
    ], pal);
  }

  static buildCloisterFloor() {
    const c = SpriteBank.createCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#b9b2a1';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#d8d0bc';
    ctx.fillRect(1, 1, 6, 6);
    ctx.fillRect(9, 1, 6, 6);
    ctx.fillRect(1, 9, 6, 6);
    ctx.fillRect(9, 9, 6, 6);
    ctx.fillStyle = '#8b8372';
    ctx.fillRect(0, 7, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(7, 0, 1, 16);
    ctx.fillRect(15, 0, 1, 16);
    ctx.fillStyle = '#e7dcb4';
    ctx.fillRect(3, 3, 2, 2);
    ctx.fillRect(11, 11, 2, 2);
    return c;
  }

  static buildCloisterWall() {
    const c = SpriteBank.createCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#706b66';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#d4cab5';
    ctx.fillRect(0, 0, 16, 3);
    ctx.fillStyle = '#f2d98a'; // filet d'or ancien du Cloître
    ctx.fillRect(0, 3, 16, 1);
    ctx.fillStyle = '#999286';
    ctx.fillRect(1, 5, 6, 4);
    ctx.fillRect(9, 5, 6, 4);
    ctx.fillRect(0, 10, 4, 4);
    ctx.fillRect(5, 10, 6, 4);
    ctx.fillRect(12, 10, 4, 4);
    ctx.fillStyle = '#4f4a45';
    ctx.fillRect(0, 14, 16, 2);
    return c;
  }

  static buildCloisterArch() {
    const c = SpriteBank.createCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.drawImage(SpriteBank.buildCloisterFloor(), 0, 0);
    // Piliers de l'arche sur les bords gauche/droite
    ctx.fillStyle = '#cec4ad';
    ctx.fillRect(0, 0, 2, 16);
    ctx.fillRect(14, 0, 2, 16);
    ctx.fillStyle = '#f0d788';
    ctx.fillRect(2, 0, 1, 3);
    ctx.fillRect(13, 0, 1, 3);
    return c;
  }

  static buildSanctuaryFloor() {
    const c = SpriteBank.createCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#252646';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#33365e';
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = '#1b1c36';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 0, 1, 16);
    // Rune lunaire discrète
    ctx.fillStyle = '#5b6399';
    ctx.fillRect(7, 4, 2, 1);
    ctx.fillRect(6, 5, 1, 6);
    ctx.fillRect(9, 5, 1, 6);
    ctx.fillRect(7, 11, 2, 1);
    ctx.fillStyle = '#9faae0';
    ctx.fillRect(7, 7, 2, 2);
    return c;
  }

  static buildSanctuaryWall() {
    const c = SpriteBank.createCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#14152b';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#474c7e';
    ctx.fillRect(0, 0, 16, 3);
    ctx.fillStyle = '#c8c4ee';
    ctx.fillRect(0, 3, 16, 1);
    ctx.fillStyle = '#2c2f57';
    ctx.fillRect(1, 5, 6, 8);
    ctx.fillRect(9, 5, 6, 8);
    ctx.fillStyle = '#e5cf8e';
    ctx.fillRect(3, 7, 2, 3);
    ctx.fillRect(11, 7, 2, 3);
    return c;
  }

  static buildCliff() {
    const c = SpriteBank.createCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#413b46';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#68606d';
    ctx.fillRect(0, 0, 16, 4);
    ctx.fillStyle = '#8b8190';
    ctx.fillRect(1, 1, 6, 2);
    ctx.fillRect(9, 1, 6, 2);
    ctx.fillStyle = '#29242e';
    ctx.fillRect(0, 12, 16, 4);
    ctx.fillRect(7, 4, 1, 8);
    return c;
  }

  static buildChest(opened) {
    const pal = {
      'k': '#1e1612',
      'w': '#7d4d2a',
      'l': '#a86a3a',
      'g': '#f0cf72',
      'd': '#b38932',
      'i': '#171124',
      'e': '#9be8ff'
    };
    const rowsClosed = [
      '................',
      '................',
      '..kkkkkkkkkkkk..',
      '.kggggggggggggk.',
      '.kllllllllllllk.',
      '.kggddddddddggk.',
      '.kwwwwwwwwwwwwk.',
      '.kgggggkkgggggk.',
      '.kwwwwkggkwwwwk.',
      '.kwwwwwwwwwwwwk.',
      '.kddddddddddddk.',
      '..kkkkkkkkkkkk..',
      '................',
      '................',
      '................',
      '................'
    ];
    const rowsOpen = [
      '..kkkkkkkkkkkk..',
      '.kggggggggggggk.',
      '.kllllllllllllk.',
      '.kggggggggggggk.',
      '.kiiiiiiiiiiiik.',
      '.kiieeeeeeeeii k'.replace(' ', ''),
      '.kiiiiiiiiiiiik.',
      '.kgggggkkgggggk.',
      '.kwwwwkggkwwwwk.',
      '.kwwwwwwwwwwwwk.',
      '.kddddddddddddk.',
      '..kkkkkkkkkkkk..',
      '................',
      '................',
      '................',
      '................'
    ];
    return SpriteBank.paintGrid(16, 16, opened ? rowsOpen : rowsClosed, pal);
  }

  static buildStele() {
    const pal = {
      'k': '#222233',
      's': '#8f8b9c',
      'l': '#c8c4d4',
      'g': '#f5d988',
      'd': '#595566'
    };
    return SpriteBank.paintGrid(16, 16, [
      '................',
      '.....kkkkkk.....',
      '....kllllllk....',
      '...klsssssslk...',
      '...kssggggssk...',
      '...kssgssgssk...',
      '...kssggggssk...',
      '...kssssssssk...',
      '...kssddddssk...',
      '...kssddddssk...',
      '...kssssssssk...',
      '..kkddddddddkk..',
      '..kssssssssssk..',
      '..kkkkkkkkkkkk..',
      '................',
      '................'
    ], pal);
  }

  static buildEchoCrystal() {
    const pal = {
      'k': '#1e2c4a',
      'b': '#7be6ff',
      'w': '#ffffff',
      'g': '#f5e296',
      'd': '#3f7fb8'
    };
    return SpriteBank.paintGrid(16, 16, [
      '.......kk.......',
      '......kwwk......',
      '.....kwbbwk.....',
      '....kwbbbbwk....',
      '....kbbggbbk....',
      '...kbbggggbbk...',
      '...kdbggggbdk...',
      '...kddbbbbddk...',
      '....kddddddk....',
      '....kddddddk....',
      '.....kddddk.....',
      '......kddk......',
      '.......kk.......',
      '................',
      '................',
      '................'
    ], pal);
  }

  // --- Sprites d'exploration 16x16 ---
  static heroPalette() {
    return {
      'k': '#161426',
      'h': '#f5d88a', // couronne / bandeau d'ambre
      'f': '#f4cfb2', // visage
      'e': '#2a2244', // yeux
      'c': '#4560a8', // manteau de pèlerin bleu nuit
      'l': '#6f92db', // reflets du manteau
      'w': '#f4eed8', // tunique d'astre claire
      'g': '#e8c468', // broderies dorées
      'b': '#4a3528'  // bottes
    };
  }

  static buildHeroDown(frame) {
    const rows0 = [
      '.....kkkkkk.....',
      '....kcccccck....',
      '...kclllllcck...',
      '...kchhhhhhck...',
      '...kcffffffck...',
      '...kcfefeffck...',
      '....kffffffk....',
      '...kkwwwwwwkk...',
      '..kclwwggwwlck..',
      '..kclwwwwwwlck..',
      '..kfkwwwwwwkfk..',
      '...kkccggcckk...',
      '....kcccccck....',
      '....kbb..bbk....',
      '....kkk..kkk....',
      '................'
    ];
    const rows1 = [
      '.....kkkkkk.....',
      '....kcccccck....',
      '...kclllllcck...',
      '...kchhhhhhck...',
      '...kcffffffck...',
      '...kcfefeffck...',
      '....kffffffk....',
      '...kkwwwwwwkk...',
      '..kclwwggwwlck..',
      '..kclwwwwwwlck..',
      '..kfkwwwwwwkfk..',
      '...kkccggcckk...',
      '....kcccccck....',
      '...kbb....bbk...',
      '...kkk....kkk...',
      '................'
    ];
    return SpriteBank.paintGrid(16, 16, frame === 0 ? rows0 : rows1, SpriteBank.heroPalette());
  }

  static buildHeroUp(frame) {
    const rows0 = [
      '.....kkkkkk.....',
      '....kcccccck....',
      '...kclllllcck...',
      '...kcccccccck...',
      '...kclllllcck...',
      '...kcccccccck...',
      '....kcccccck....',
      '...kkggggggkk...',
      '..kclccccccclk..',
      '..kclccccccclk..',
      '..kccclllccclk..',
      '...kkcccccckk...',
      '....kcccccck....',
      '....kbb..bbk....',
      '....kkk..kkk....',
      '................'
    ];
    const rows1 = [...rows0];
    rows1[13] = '...kbb....bbk...';
    rows1[14] = '...kkk....kkk...';
    return SpriteBank.paintGrid(16, 16, frame === 0 ? rows0 : rows1, SpriteBank.heroPalette());
  }

  static buildHeroSide(frame) {
    const rows0 = [
      '.....kkkkkk.....',
      '....kcccccck....',
      '...kclllllcck...',
      '...kchhhhhcck...',
      '...kffhhhhcck...',
      '...kefcccck.....',
      '....kfffffk.....',
      '....kwwwwckk....',
      '...kwwggcclck...',
      '...kwwwwcclck...',
      '...kfkwwccclk...',
      '....kccccggk....',
      '.....kcccck.....',
      '.....kbbkbbk....',
      '.....kkk.kkk....',
      '................'
    ];
    const rows1 = [...rows0];
    rows1[13] = '....kbb..bbk....';
    rows1[14] = '....kkk..kkk....';
    return SpriteBank.paintGrid(16, 16, frame === 0 ? rows0 : rows1, SpriteBank.heroPalette());
  }

  static buildVigile(frame) {
    const pal = {
      'k': '#1c182c',
      'w': '#f8f2dc',
      's': '#d5d4e8',
      'g': '#f2cf78',
      'a': '#7ed4ff',
      'f': '#f4cfb2',
      'e': '#2a2a4e'
    };
    const rows = [
      '.....kkkkkk.....',
      '....kssssssk....',
      '...kswwwwwwsk...',
      '...ksggggggsk...',
      '...kssffffssk...',
      '...kssfefessk...',
      '....ksffffsk....',
      '...kkwwwwwwkk...',
      '..kaakwggwkwsk..',
      '..kggkwwwwkwsk..',
      '...kskwwwwksk...',
      '...kskwggwksk...',
      '...kskwwwwksk...',
      '...kksssssskk...',
      '....kkkkkkkk....',
      '................'
    ];
    if (frame === 1) {
      rows[8] = '..kwwkwggwkwsk..';
      rows[9] = '..kaakwwwwkwsk..';
    }
    return SpriteBank.paintGrid(16, 16, rows, pal);
  }

  static buildSeleneaMap(frame) {
    const pal = {
      'k': '#0f0d1e',
      'p': '#3c2e6b',
      'v': '#6b53a8',
      'm': '#b7a8e8',
      'g': '#f5d88a',
      'f': '#e2dcf4',
      'e': '#fff2aa'
    };
    const rows = [
      '....kkkkkkkk....',
      '...kpvvvvvvpk...',
      '..kpvmmmmmmvpk..',
      '..kpvgffffgvpk..',
      '..kpvfeffefvpk..',
      '...kpffffffpk...',
      '..kkppppppppkk..',
      '.kpvvpggggpvvpk.',
      '.kpvvppppppvvpk.',
      '.kpvpvmmmmvpvpk.',
      '..kkpvmmmmvpkk..',
      '...kpvvvvvvpk...',
      '...kpvvvvvvpk...',
      '....kppppppk....',
      '.....kkkkkk.....',
      '................'
    ];
    if (frame === 1) {
      rows[7] = '.kmvvpggggpvvmk.';
    }
    return SpriteBank.paintGrid(16, 16, rows, pal);
  }

  // --- Sprites de combat (vue latérale FF) ---
  static buildBattleHero(pose) {
    const c = SpriteBank.createCanvas(28, 28);
    const ctx = c.getContext('2d');
    const ox = pose === 'attack' ? -3 : pose === 'hurt' ? 2 : 0;
    const oy = pose === 'cast' ? -1 : 0;

    // Ombre au sol
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(8, 24, 14, 3);

    // Corps du Pèlerin de Solaria (orienté vers la gauche)
    const drawPx = (x, y, w, h, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(x + ox, y + oy, w, h);
    };

    // Capuche & manteau bleu nuit
    drawPx(11, 3, 9, 8, '#3d569b');
    drawPx(12, 2, 7, 2, '#6284cf');
    drawPx(14, 5, 8, 9, '#2b3f7a'); // cape arrière
    // Visage & bandeau d'or
    drawPx(9, 5, 6, 6, '#f4cfb2');
    drawPx(9, 4, 7, 2, '#f5d88a');
    drawPx(10, 7, 2, 2, '#221c38'); // oeil
    // Tunique d'Astre
    drawPx(10, 11, 8, 9, '#f2ecd4');
    drawPx(11, 12, 6, 2, '#e8c468'); // écharpe/ceinture or
    drawPx(13, 14, 5, 6, '#4560a8'); // pan de manteau
    // Bottes
    drawPx(10, 20, 3, 5, '#4a3528');
    drawPx(15, 20, 3, 5, '#4a3528');

    // Lame de Rosée selon la pose
    if (pose === 'attack') {
      // Épée tendue vers l'avant-gauche avec éclat matinal
      drawPx(2, 11, 9, 2, '#f8fbff');
      drawPx(1, 11, 2, 1, '#fff2b0');
      drawPx(9, 10, 2, 4, '#f0cf72'); // garde
      drawPx(7, 13, 4, 3, '#f4cfb2'); // bras
    } else if (pose === 'cast') {
      // Bras levé canalisant la lumière d'astre
      drawPx(6, 7, 4, 3, '#f4cfb2');
      drawPx(4, 3, 4, 4, '#fff4b8');
      drawPx(5, 4, 2, 2, '#ffffff');
      drawPx(11, 14, 3, 3, '#f0cf72');
    } else {
      // Garde calme, Lame de Rosée prête
      drawPx(6, 13, 4, 3, '#f4cfb2');
      drawPx(5, 11, 2, 6, '#f0cf72');
      drawPx(3, 6, 2, 8, '#eef6ff');
      drawPx(3, 5, 1, 2, '#fff5bd');
    }

    if (pose === 'hurt') {
      ctx.fillStyle = 'rgba(255, 140, 120, 0.35)';
      ctx.fillRect(7 + ox, 3 + oy, 15, 21);
    }

    return c;
  }

  static buildEnemyLuciole() {
    const pal = {
      'k': '#171c1e',
      'b': '#59422e',
      'd': '#3c2a1d',
      'm': '#7c5c3e',
      'g': '#73a86b',
      'y': '#fff29c',
      'w': '#ffffff',
      'a': '#9fe8d4'
    };
    return SpriteBank.paintGrid(28, 28, [
      '............................',
      '............................',
      '...........kk..kk...........',
      '..........kaakkwwk..........',
      '.........kaaakwwwwk.........',
      '.........kaakwwwwak.........',
      '..........kkkaaaakk.........',
      '........kkkkbmmmmbkkkk......',
      '......kkmmmbbbbbbbbmmkk.....',
      '.....kmmbgggggggggggbmmk....',
      '....kmbggyyyyyyyyyyggbmk....',
      '....kmbgbbyywwwwyybbgbmk....',
      '...kmmbgyywwwwwwwwyygbmmk...',
      '...kdbbbgyywwwwwwyygbbbdmk..',
      '...kddbbggyyyyyyyyggbbddk...',
      '....kddbbbggggggggbbbddk....',
      '....kddbbbbbbbbbbbbbbddk....',
      '.....kdddbbbddddbbbdddk.....',
      '......kkddddbbbbddddkk......',
      '.......kdkkddddddkkdk.......',
      '......kdk...kkkk...kdk......',
      '.....kdk............kdk.....',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................'
    ], pal);
  }

  static buildEnemySentinelle() {
    const pal = {
      'k': '#11121c',
      's': '#4b4e63',
      'l': '#7a7f9c',
      'h': '#a9afc9',
      'd': '#2d3042',
      'g': '#f2cf78',
      'a': '#ff8e5c',
      'w': '#fff4cc'
    };
    return SpriteBank.paintGrid(32, 32, [
      '................................',
      '............kkkkkkkk............',
      '..........kkhhhhhhhhkk..........',
      '.........khllllllllllhk.........',
      '........khlsssssssssslhk........',
      '........klssddkkkkddsslk........',
      '.......klsdkaaaaaaaakdslk.......',
      '.......klsdkwwaaaawwkdslk.......',
      '.......klssddkkkkkkddsslk.......',
      '......kksssssssssssssssskk......',
      '....kkhhllssssssssssssllhhkk....',
      '...khhllssggggggggggggssllhhk...',
      '..khllsssggddddddddddggsssllhk..',
      '..klssssggddkkkkkkkkddggsssslk..',
      '..klssddssddddddddddddssddsslk..',
      '.khlssddssddllggggllddssddsslhk.',
      '.klsddddssddlgwwwwglddssddddslk.',
      '.klsddddssddddggggddddssddddslk.',
      '.kddssddssddddddddddddssddssddk.',
      '..kkddkkssddddddddddddsskkddkk..',
      '....kk..kssddkkkkkkddssk..kk....',
      '........kssdk......kdssk........',
      '.......kssddk......kddssk.......',
      '.......kssddk......kddssk.......',
      '.......kddddk......kddddk.......',
      '......kdddddk......kdddddk......',
      '......kkkkkkk......kkkkkkk......',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................'
    ], pal);
  }

  static buildEnemySelenea() {
    const pal = {
      'k': '#0c0918',
      'd': '#241b47',
      'p': '#45357d',
      'v': '#7862bd',
      'm': '#c2b6f0',
      'g': '#f6d887',
      'w': '#fff9e2',
      'f': '#e7e1f7',
      'e': '#ffe478'
    };
    return SpriteBank.paintGrid(40, 40, [
      '........................................',
      '................kkkkkkkk................',
      '..............kkggggggggkk..............',
      '.............kgwwwwwwwwwwgk.............',
      '............kgwwggggggggwwgk............',
      '............kgwddddddddddwgk............',
      '...........kkpvvvvvvvvvvvvpkk...........',
      '..........kpvmmmmmmmmmmmmmmvpk..........',
      '.........kpvmmggffffffffggmmvpk.........',
      '........kpvmmgffffffffffgmmvvpk.........',
      '........kpvmgffkeeeeeeekffgmvpk.........',
      '........kpvmgffkewwwwwekffgmvpk.........',
      '........kpvmmgffffffffffffgmvpk.........',
      '.........kpvmmgfffmmmmfffgmvpk..........',
      '........kkppppggggggggggggppppkk........',
      '......kkvvvvppddddddddddddppvvvvkk......',
      '....kkmmvvpppddddggggggddddpppvvmmkk....',
      '...kmvvvppddddddgwwwwwwgddddddppvvvmk...',
      '..kmvvppddddggggddddddddggggddddppvvmk..',
      '..kmvppddddggggddmmmmmmddggggddddppvmk..',
      '..kppdddddggddddmmvvvvmmddddggdddddppk..',
      '...kkddddddddppmvvvvvvvvmppddddddddkk...',
      '....kdddddddppvvddddddddvvppdddddddk....',
      '....kddddddppvvddddggddddvvppddddddk....',
      '...kddddddppvvddddgwwgddddvvppddddddk...',
      '...kddddpppvvddddggggggddddvvpppddddk...',
      '..kddddppvvvddddddggggddddddvvvppddddk..',
      '..kdddppvvvddddddddddddddddddvvvppdddk..',
      '..kddppvvvdddddddppppppdddddddvvvppddk..',
      '...kkpvvvddddddppppppppppddddddvvvpkk...',
      '....kpvvddddddppppppppppppddddddvvpk....',
      '....kppddddddpppp..kk..ppppddddddppk....',
      '.....kkdddddpppp........ppppdddddkk.....',
      '.......kkkkpppp..........ppppkkkk.......',
      '..........kpppk..........kpppk..........',
      '...........kkk............kkk...........',
      '........................................',
      '........................................',
      '........................................',
      '........................................'
    ], pal);
  }
}

// ============================================================================
// 2. POLICE PIXEL-ART 5x9 (ASCII + Accents et ponctuation française complets)
// ============================================================================
const PIXEL_FONT_GLYPHS = {
  ' ': ['.....','.....','.....','.....','.....','.....','.....','.....','.....'],
  'A': ['.....','..#..','.#.#.','#...#','#####','#...#','#...#','#...#','.....'],
  'B': ['.....','####.','#...#','#...#','####.','#...#','#...#','####.','.....'],
  'C': ['.....','.####','#....','#....','#....','#....','#....','.####','.....'],
  'D': ['.....','####.','#...#','#...#','#...#','#...#','#...#','####.','.....'],
  'E': ['.....','#####','#....','#....','####.','#....','#....','#####','.....'],
  'F': ['.....','#####','#....','#....','####.','#....','#....','#....','.....'],
  'G': ['.....','.####','#....','#....','#..##','#...#','#...#','.####','.....'],
  'H': ['.....','#...#','#...#','#...#','#####','#...#','#...#','#...#','.....'],
  'I': ['.....','.###.','..#..','..#..','..#..','..#..','..#..','.###.','.....'],
  'J': ['.....','..###','...#.','...#.','...#.','...#.','#..#.','.##..','.....'],
  'K': ['.....','#...#','#..#.','#.#..','##...','#.#..','#..#.','#...#','.....'],
  'L': ['.....','#....','#....','#....','#....','#....','#....','#####','.....'],
  'M': ['.....','#...#','##.##','#.#.#','#...#','#...#','#...#','#...#','.....'],
  'N': ['.....','#...#','##..#','#.#.#','#..##','#...#','#...#','#...#','.....'],
  'O': ['.....','.###.','#...#','#...#','#...#','#...#','#...#','.###.','.....'],
  'P': ['.....','####.','#...#','#...#','####.','#....','#....','#....','.....'],
  'Q': ['.....','.###.','#...#','#...#','#...#','#.#.#','#..#.','.##.#','.....'],
  'R': ['.....','####.','#...#','#...#','####.','#.#..','#..#.','#...#','.....'],
  'S': ['.....','.####','#....','#....','.###.','....#','....#','####.','.....'],
  'T': ['.....','#####','..#..','..#..','..#..','..#..','..#..','..#..','.....'],
  'U': ['.....','#...#','#...#','#...#','#...#','#...#','#...#','.###.','.....'],
  'V': ['.....','#...#','#...#','#...#','#...#','#...#','.#.#.','..#..','.....'],
  'W': ['.....','#...#','#...#','#...#','#.#.#','#.#.#','##.##','#...#','.....'],
  'X': ['.....','#...#','#...#','.#.#.','..#..','.#.#.','#...#','#...#','.....'],
  'Y': ['.....','#...#','#...#','.#.#.','..#..','..#..','..#..','..#..','.....'],
  'Z': ['.....','#####','....#','...#.','..#..','.#...','#....','#####','.....'],

  // Majuscules accentuées françaises
  'À': ['.#...','..#..','..#..','.#.#.','#...#','#####','#...#','#...#','.....'],
  'Â': ['..#..','.#.#.','..#..','.#.#.','#...#','#####','#...#','#...#','.....'],
  'É': ['...#.','..#..','#####','#....','####.','#....','#....','#####','.....'],
  'È': ['.#...','..#..','#####','#....','####.','#....','#....','#####','.....'],
  'Ê': ['..#..','.#.#.','#####','#....','####.','#....','#....','#####','.....'],
  'Ç': ['.....','.####','#....','#....','#....','#....','.####','..#..','.#...'],
  'Ô': ['..#..','.#.#.','.###.','#...#','#...#','#...#','#...#','.###.','.....'],
  'Î': ['..#..','.#.#.','.###.','..#..','..#..','..#..','..#..','.###.','.....'],
  'Ù': ['.#...','..#..','#...#','#...#','#...#','#...#','#...#','.###.','.....'],

  // Minuscules
  'a': ['.....','.....','.....','.###.','....#','.####','#...#','.####','.....'],
  'b': ['.....','#....','#....','####.','#...#','#...#','#...#','####.','.....'],
  'c': ['.....','.....','.....','.####','#....','#....','#....','.####','.....'],
  'd': ['.....','....#','....#','.####','#...#','#...#','#...#','.####','.....'],
  'e': ['.....','.....','.....','.###.','#...#','#####','#....','.####','.....'],
  'f': ['.....','..##.','.#..#','.#...','####.','.#...','.#...','.#...','.....'],
  'g': ['.....','.....','.....','.####','#...#','#...#','.####','....#','.###.'],
  'h': ['.....','#....','#....','####.','#...#','#...#','#...#','#...#','.....'],
  'i': ['.....','..#..','.....','.##..','..#..','..#..','..#..','.###.','.....'],
  'j': ['.....','...#.','.....','..##.','...#.','...#.','...#.','#..#.','.##..'],
  'k': ['.....','#....','#....','#..#.','#.#..','##...','#.#..','#..#.','.....'],
  'l': ['.....','.##..','..#..','..#..','..#..','..#..','..#..','.###.','.....'],
  'm': ['.....','.....','.....','##.#.','#.#.#','#.#.#','#...#','#...#','.....'],
  'n': ['.....','.....','.....','####.','#...#','#...#','#...#','#...#','.....'],
  'o': ['.....','.....','.....','.###.','#...#','#...#','#...#','.###.','.....'],
  'p': ['.....','.....','.....','####.','#...#','#...#','####.','#....','#....'],
  'q': ['.....','.....','.....','.####','#...#','#...#','.####','....#','....#'],
  'r': ['.....','.....','.....','#.##.','##..#','#....','#....','#....','.....'],
  's': ['.....','.....','.....','.####','#....','.###.','....#','####.','.....'],
  't': ['.....','..#..','..#..','####.','..#..','..#..','..#.#','...#.','.....'],
  'u': ['.....','.....','.....','#...#','#...#','#...#','#...#','.####','.....'],
  'v': ['.....','.....','.....','#...#','#...#','#...#','.#.#.','..#..','.....'],
  'w': ['.....','.....','.....','#...#','#...#','#.#.#','#.#.#','.#.#.','.....'],
  'x': ['.....','.....','.....','#...#','.#.#.','..#..','.#.#.','#...#','.....'],
  'y': ['.....','.....','.....','#...#','#...#','#...#','.####','....#','.###.'],
  'z': ['.....','.....','.....','#####','...#.','..#..','.#...','#####','.....'],

  // Minuscules accentuées françaises
  'à': ['.#...','..#..','.....','.###.','....#','.####','#...#','.####','.....'],
  'â': ['..#..','.#.#.','.....','.###.','....#','.####','#...#','.####','.....'],
  'ä': ['.#.#.','.....','.....','.###.','....#','.####','#...#','.####','.....'],
  'é': ['...#.','..#..','.....','.###.','#...#','#####','#....','.####','.....'],
  'è': ['.#...','..#..','.....','.###.','#...#','#####','#....','.####','.....'],
  'ê': ['..#..','.#.#.','.....','.###.','#...#','#####','#....','.####','.....'],
  'ë': ['.#.#.','.....','.....','.###.','#...#','#####','#....','.####','.....'],
  'î': ['..#..','.#.#.','.....','.##..','..#..','..#..','..#..','.###.','.....'],
  'ï': ['.#.#.','.....','.....','.##..','..#..','..#..','..#..','.###.','.....'],
  'ô': ['..#..','.#.#.','.....','.###.','#...#','#...#','#...#','.###.','.....'],
  'ö': ['.#.#.','.....','.....','.###.','#...#','#...#','#...#','.###.','.....'],
  'ù': ['.#...','..#..','.....','#...#','#...#','#...#','#...#','.####','.....'],
  'û': ['..#..','.#.#.','.....','#...#','#...#','#...#','#...#','.####','.....'],
  'ü': ['.#.#.','.....','.....','#...#','#...#','#...#','#...#','.####','.....'],
  'ç': ['.....','.....','.....','.####','#....','#....','.####','..#..','.#...'],
  'œ': ['.....','.....','.....','.####','#.#.#','####.','#.#..','.####','.....'],

  // Chiffres & ponctuation
  '0': ['.....','.###.','#..##','#.#.#','#.#.#','##..#','#...#','.###.','.....'],
  '1': ['.....','..#..','.##..','..#..','..#..','..#..','..#..','.###.','.....'],
  '2': ['.....','.###.','#...#','....#','..##.','.#...','#....','#####','.....'],
  '3': ['.....','####.','....#','....#','.###.','....#','....#','####.','.....'],
  '4': ['.....','#...#','#...#','#...#','#####','....#','....#','....#','.....'],
  '5': ['.....','#####','#....','####.','....#','....#','#...#','.###.','.....'],
  '6': ['.....','.###.','#....','####.','#...#','#...#','#...#','.###.','.....'],
  '7': ['.....','#####','....#','...#.','..#..','..#..','..#..','..#..','.....'],
  '8': ['.....','.###.','#...#','#...#','.###.','#...#','#...#','.###.','.....'],
  '9': ['.....','.###.','#...#','#...#','.####','....#','....#','.###.','.....'],
  '.': ['.....','.....','.....','.....','.....','.....','.##..','.##..','.....'],
  ',': ['.....','.....','.....','.....','.....','.....','..#..','..#..','.#...'],
  ':': ['.....','.....','.....','.##..','.##..','.....','.##..','.##..','.....'],
  ';': ['.....','.....','.....','.##..','.##..','.....','..#..','..#..','.#...'],
  '!': ['.....','..#..','..#..','..#..','..#..','..#..','.....','..#..','.....'],
  '?': ['.....','.###.','#...#','....#','..##.','..#..','.....','..#..','.....'],
  '\'':['.....','..#..','..#..','.#...','.....','.....','.....','.....','.....'],
  '’': ['.....','..#..','..#..','.#...','.....','.....','.....','.....','.....'],
  '"': ['.....','.#.#.','.#.#.','.....','.....','.....','.....','.....','.....'],
  '-': ['.....','.....','.....','.....','.###.','.....','.....','.....','.....'],
  '—': ['.....','.....','.....','.....','#####','.....','.....','.....','.....'],
  '+': ['.....','.....','..#..','..#..','#####','..#..','..#..','.....','.....'],
  '/': ['.....','....#','...#.','...#.','..#..','.#...','.#...','#....','.....'],
  '(': ['.....','...#.','..#..','.#...','.#...','.#...','..#..','...#.','.....'],
  ')': ['.....','.#...','..#..','...#.','...#.','...#.','..#..','.#...','.....'],
  '[': ['.....','.###.','.#...','.#...','.#...','.#...','.#...','.###.','.....'],
  ']': ['.....','.###.','...#.','...#.','...#.','...#.','...#.','.###.','.....'],
  '%': ['.....','##..#','##.#.','..#..','..#..','.#.##','#..##','.....','.....'],
  '…': ['.....','.....','.....','.....','.....','.....','.....','#.#.#','.....'],
  '▸': ['.....','.....','.#...','.##..','.###.','.##..','.#...','.....','.....'],
  '▼': ['.....','.....','.....','#####','.###.','..#..','.....','.....','.....'],
  '★': ['.....','..#..','..#..','#####','.###.','.#.#.','#...#','.....','.....'],
  '«': ['.....','.....','.#.#.','#.#..','.#.#.','.....','.....','.....','.....'],
  '»': ['.....','.....','.#.#.','..#.#','.#.#.','.....','.....','.....','.....'],
  '•': ['.....','.....','.....','..#..','.###.','..#..','.....','.....','.....'],
  '_': ['.....','.....','.....','.....','.....','.....','.....','#####','.....'],
  '=': ['.....','.....','.....','#####','.....','#####','.....','.....','.....'],
  '*': ['.....','.#.#.','..#..','#####','..#..','.#.#.','.....','.....','.....'],
  '&': ['.....','.##..','#..#.','.#...','.#.#.','#..#.','#..#.','.##.#','.....'],
  '→': ['.....','.....','..#..','...#.','#####','...#.','..#..','.....','.....'],
  '<': ['.....','...#.','..#..','.#...','..#..','...#.','.....','.....','.....'],
  '>': ['.....','.#...','..#..','...#.','..#..','.#...','.....','.....','.....']
};

class PixelFont {
  static CHAR_W = 6;
  static LINE_H = 11;

  static measure(text) {
    return (text || '').length * PixelFont.CHAR_W;
  }

  static drawText(ctx, text, x, y, color = '#ffffff', shadow = '#06081a', scale = 1) {
    if (!text) return;
    const baseX = Math.round(x);
    const baseY = Math.round(y);
    const str = String(text);

    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      const glyph = PIXEL_FONT_GLYPHS[ch] || PIXEL_FONT_GLYPHS[' '];
      const gx = baseX + i * PixelFont.CHAR_W * scale;

      if (shadow) {
        ctx.fillStyle = shadow;
        for (let row = 0; row < 9; row++) {
          const line = glyph[row];
          for (let col = 0; col < 5; col++) {
            if (line[col] === '#') {
              ctx.fillRect(gx + col * scale + scale, baseY + row * scale + scale, scale, scale);
            }
          }
        }
      }

      ctx.fillStyle = color;
      for (let row = 0; row < 9; row++) {
        const line = glyph[row];
        for (let col = 0; col < 5; col++) {
          if (line[col] === '#') {
            ctx.fillRect(gx + col * scale, baseY + row * scale, scale, scale);
          }
        }
      }
    }
  }

  static drawCentered(ctx, text, centerX, y, color = '#ffffff', shadow = '#06081a', scale = 1) {
    const w = PixelFont.measure(text) * scale;
    PixelFont.drawText(ctx, text, Math.round(centerX - w / 2), y, color, shadow, scale);
  }

  static drawTitleGold(ctx, text, centerX, y, scale = 2) {
    const w = PixelFont.measure(text) * scale;
    const baseX = Math.round(centerX - w / 2);
    const baseY = Math.round(y);
    const rowColors = [
      '#fffbe6', '#fff2bd', '#f7df91', '#f0cf72',
      '#e2b855', '#d19f40', '#ba842d', '#9e6c21', '#7d5218'
    ];

    for (let i = 0; i < text.length; i++) {
      const glyph = PIXEL_FONT_GLYPHS[text[i]] || PIXEL_FONT_GLYPHS[' '];
      const gx = baseX + i * PixelFont.CHAR_W * scale;

      // Halo sombre et ombre portée 16-bit
      ctx.fillStyle = '#090a1d';
      for (let row = 0; row < 9; row++) {
        const line = glyph[row];
        for (let col = 0; col < 5; col++) {
          if (line[col] === '#') {
            ctx.fillRect(gx + col * scale + 2, baseY + row * scale + 2, scale, scale);
          }
        }
      }

      // Dégradé or pâle ligne par ligne
      for (let row = 0; row < 9; row++) {
        ctx.fillStyle = rowColors[row] || '#f5d88a';
        const line = glyph[row];
        for (let col = 0; col < 5; col++) {
          if (line[col] === '#') {
            ctx.fillRect(gx + col * scale, baseY + row * scale, scale, scale);
          }
        }
      }
    }
  }

  static wrapText(text, maxWidthPx) {
    const maxChars = Math.max(1, Math.floor(maxWidthPx / PixelFont.CHAR_W));
    const paragraphs = String(text).split('\n');
    const lines = [];

    for (const para of paragraphs) {
      const words = para.split(' ');
      let current = '';
      for (const word of words) {
        if (!current) {
          current = word;
        } else if ((current + ' ' + word).length <= maxChars) {
          current += ' ' + word;
        } else {
          lines.push(current);
          current = word;
        }
      }
      if (current) lines.push(current);
    }
    return lines;
  }
}

// ============================================================================
// 3. SYNTHÉTISEUR AUDIO PROCÉDURAL (Web Audio API compatible Android)
// ============================================================================
class AudioSynth {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.unlocked = false;
    this.lastStepAt = 0;
  }

  /**
   * Débloque ou crée paresseusement l'AudioContext dès la première action
   * utilisateur (touche clavier, bouton manette ou toucher écran).
   */
  unlock() {
    if (this.muted) return;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.22;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = true;
    } catch (_) {
      // Environnement sans audio : silencieux sans erreur
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.22, this.ctx.currentTime, 0.01);
    }
    return this.muted;
  }

  tone(freq, dur = 0.08, type = 'triangle', vol = 0.3, delay = 0, slideTo = null) {
    if (this.muted || !this.ctx || !this.master) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  noise(dur = 0.07, vol = 0.16, delay = 0, bandFreq = 900) {
    if (this.muted || !this.ctx || !this.master) return;
    const sr = this.ctx.sampleRate;
    const len = Math.max(1, Math.floor(sr * dur));
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = bandFreq;
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime + delay;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
  }

  playStep(isForest = false) {
    const t = performance.now();
    if (t - this.lastStepAt < 140) return;
    this.lastStepAt = t;
    this.noise(0.035, 0.07, 0, isForest ? 520 : 880);
  }

  playCursor() {
    this.tone(740, 0.04, 'triangle', 0.18);
  }

  playConfirm() {
    this.tone(587.33, 0.05, 'triangle', 0.22, 0);
    this.tone(880.0, 0.08, 'sine', 0.22, 0.045);
  }

  playCancel() {
    this.tone(392.0, 0.06, 'triangle', 0.2, 0, 261.63);
  }

  playDawnChime() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((n, i) => this.tone(n, 0.28, 'sine', 0.2, i * 0.075));
  }

  playSword() {
    this.noise(0.09, 0.26, 0, 1900);
    this.tone(420, 0.09, 'sawtooth', 0.18, 0, 150);
    this.tone(240, 0.08, 'square', 0.12, 0.03, 95);
  }

  playHit() {
    this.noise(0.08, 0.24, 0, 420);
    this.tone(170, 0.12, 'square', 0.2, 0, 68);
  }

  playSpellLight() {
    const notes = [659.25, 880.0, 1174.66, 1567.98];
    notes.forEach((n, i) => this.tone(n, 0.16, 'triangle', 0.22, i * 0.045));
    this.tone(1760, 0.24, 'sine', 0.18, 0.16, 1046.5);
  }

  playSpellHeal() {
    const notes = [523.25, 587.33, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.tone(n, 0.22, 'sine', 0.2, i * 0.065));
  }

  playSpellShield() {
    this.tone(440, 0.18, 'triangle', 0.2, 0);
    this.tone(659.25, 0.24, 'sine', 0.2, 0.06);
    this.tone(880, 0.28, 'sine', 0.16, 0.12);
  }

  playSpellEther() {
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((n, i) => this.tone(n, 0.18, 'sine', 0.19, i * 0.06));
  }

  playEnemyCast() {
    this.tone(330, 0.18, 'sawtooth', 0.18, 0, 140);
    this.tone(247, 0.24, 'triangle', 0.2, 0.08, 110);
  }

  playEncounter() {
    const seq = [330, 392, 493.88, 659.25];
    seq.forEach((n, i) => this.tone(n, 0.1, 'square', 0.16, i * 0.055));
  }

  playLevelUp() {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
    const times = [0, 0.09, 0.18, 0.27, 0.42, 0.54];
    fanfare.forEach((n, i) => this.tone(n, i === 5 ? 0.36 : 0.12, 'triangle', 0.22, times[i]));
  }

  playVictory() {
    const chord = [
      [523.25, 0], [659.25, 0.09], [783.99, 0.18], [1046.5, 0.30],
      [783.99, 0.44], [1046.5, 0.56], [1318.51, 0.72]
    ];
    for (const [n, d] of chord) {
      this.tone(n, d === 0.72 ? 0.55 : 0.16, 'triangle', 0.22, d);
    }
  }

  playDefeat() {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((n, i) => this.tone(n, 0.28, 'sine', 0.2, i * 0.18));
  }
}

// ============================================================================
// 4. GESTIONNAIRE D'ENTRÉES UNIFIÉ (Tactile Game Boy + Gamepad RG 406V + Clavier)
// ============================================================================
class InputManager {
  constructor(onFirstInput) {
    this.onFirstInput = onFirstInput || (() => {});
    this.keys = new Set();

    // État logique courant et précédent pour détection de front (justPressed)
    this.held = {
      up: false, down: false, left: false, right: false,
      confirm: false, cancel: false, pause: false, select: false
    };
    this.prevHeld = { ...this.held };

    // Anti-rebond directionnel de 160 ms dans les menus
    this.menuCooldownMs = 160;
    this.lastMenuDirTime = { up: 0, down: 0, left: 0, right: 0 };
    this.stickDeadzone = 0.35;

    // État du joystick et des boutons tactiles Game Boy (multi-touch par pointerId)
    this.touchHeld = {
      up: false, down: false, left: false, right: false,
      confirm: false, cancel: false, pause: false, select: false
    };
    this.activeButtonPointers = new Map(); // pointerId -> { action, el }
    this.joyPointerId = null;

    // Configuration d'affichage tactile & haptique
    this.hasTouchDevice = this._detectTouchDevice();
    this.touchMode = 'auto'; // 'auto' | 'on' | 'off'
    this.touchOpacity = 0.65;
    this.hapticsEnabled = true;
    this.usingGamepad = false;

    // Tap direct sur le canvas uniquement (ignoré sur #touch-controls)
    this.pointerConfirmQueued = false;

    this._bindEvents();
    this._bindTouchControls();
    this.applyTouchSettings(this.touchMode, this.touchOpacity, this.hapticsEnabled);
  }

  _detectTouchDevice() {
    if (typeof window === 'undefined') return false;
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    return Boolean('ontouchstart' in window || (navigator && navigator.maxTouchPoints > 0) || coarse);
  }

  _triggerUnlock() {
    this.onFirstInput();
  }

  _vibrate(ms = 10) {
    if (!this.hapticsEnabled) return;
    try {
      if (navigator && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch (_) {
      // Haptique indisponible
    }
  }

  applyTouchSettings(mode, opacity, haptics) {
    this.touchMode = mode || 'auto';
    this.touchOpacity = Math.max(0.1, Math.min(1.0, Number(opacity) || 0.65));
    if (typeof haptics === 'boolean') this.hapticsEnabled = haptics;

    const show = this.touchMode === 'on' || (this.touchMode === 'auto' && this.hasTouchDevice && !this.usingGamepad);
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('touch-active', show);
      document.documentElement.style.setProperty('--touch-opacity', this.touchOpacity.toFixed(2));
      const overlay = document.getElementById('touch-controls');
      if (overlay) {
        overlay.setAttribute('aria-hidden', show ? 'false' : 'true');
      }
    }
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) {
        e.preventDefault();
      }
      this.keys.add(k);
      this._triggerUnlock();
    }, { passive: false });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this._resetTouchState();
    });

    window.addEventListener('gamepadconnected', () => {
      this._triggerUnlock();
    });

    window.addEventListener('pointerdown', (e) => {
      this._triggerUnlock();
      if (e.target && typeof e.target.closest === 'function' && e.target.closest('#touch-controls')) {
        return;
      }
      this.pointerConfirmQueued = true;
    }, { passive: true });
  }

  _resetTouchState() {
    this.joyPointerId = null;
    this.activeButtonPointers.clear();
    for (const k of Object.keys(this.touchHeld)) {
      this.touchHeld[k] = false;
    }
    const base = document.getElementById('touch-stick-base');
    const knob = document.getElementById('touch-stick-knob');
    if (base) base.classList.remove('active');
    if (knob) knob.style.transform = 'translate(0px, 0px)';
    const pressedBtns = document.querySelectorAll('#touch-controls .pressed');
    pressedBtns.forEach((btn) => btn.classList.remove('pressed'));
  }

  _syncTouchButtonsHeld() {
    const counts = { confirm: 0, cancel: 0, pause: 0, select: 0 };
    for (const entry of this.activeButtonPointers.values()) {
      if (counts[entry.action] !== undefined) {
        counts[entry.action] += 1;
      }
    }
    for (const action of Object.keys(counts)) {
      this.touchHeld[action] = counts[action] > 0;
    }
  }

  _bindTouchControls() {
    if (typeof document === 'undefined') return;
    const controls = document.getElementById('touch-controls');
    if (!controls) return;

    // Boutons A, B, START, SELECT
    const buttons = controls.querySelectorAll('[data-action]');
    buttons.forEach((btn) => {
      const action = btn.getAttribute('data-action');
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._triggerUnlock();
        if (this.touchMode === 'auto' && this.usingGamepad) {
          this.usingGamepad = false;
          this.applyTouchSettings(this.touchMode, this.touchOpacity, this.hapticsEnabled);
        }
        try {
          if (btn.setPointerCapture) btn.setPointerCapture(e.pointerId);
        } catch (_) {}
        this.activeButtonPointers.set(e.pointerId, { action, el: btn });
        btn.classList.add('pressed');
        this._syncTouchButtonsHeld();
        this._vibrate(10);
      });

      const releaseBtn = (e) => {
        const entry = this.activeButtonPointers.get(e.pointerId);
        if (entry) {
          this.activeButtonPointers.delete(e.pointerId);
          // Retirer la classe .pressed seulement si plus aucun doigt sur ce bouton
          const stillHeld = Array.from(this.activeButtonPointers.values()).some((v) => v.el === entry.el);
          if (!stillHeld) entry.el.classList.remove('pressed');
          this._syncTouchButtonsHeld();
        }
      };
      btn.addEventListener('pointerup', releaseBtn);
      btn.addEventListener('pointercancel', releaseBtn);
      btn.addEventListener('lostpointercapture', releaseBtn);
    });

    // Joystick analogique tactile
    const joy = document.getElementById('touch-joystick');
    const base = document.getElementById('touch-stick-base');
    const knob = document.getElementById('touch-stick-knob');
    if (joy && base && knob) {
      const updateStick = (clientX, clientY) => {
        const rect = base.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const maxR = Math.max(18, rect.width * 0.34);
        const dx = clientX - cx;
        const dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        const clamped = Math.min(maxR, dist);
        const angle = Math.atan2(dy, dx);
        const kx = dist > 0 ? Math.cos(angle) * clamped : 0;
        const ky = dist > 0 ? Math.sin(angle) * clamped : 0;
        knob.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;

        const nx = kx / maxR;
        const ny = ky / maxR;
        const dead = 0.28;
        this.touchHeld.left = nx < -dead;
        this.touchHeld.right = nx > dead;
        this.touchHeld.up = ny < -dead;
        this.touchHeld.down = ny > dead;
      };

      const releaseStick = (e) => {
        if (e.pointerId !== this.joyPointerId) return;
        this.joyPointerId = null;
        this.touchHeld.up = false;
        this.touchHeld.down = false;
        this.touchHeld.left = false;
        this.touchHeld.right = false;
        base.classList.remove('active');
        knob.style.transform = 'translate(0px, 0px)';
      };

      joy.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._triggerUnlock();
        if (this.touchMode === 'auto' && this.usingGamepad) {
          this.usingGamepad = false;
          this.applyTouchSettings(this.touchMode, this.touchOpacity, this.hapticsEnabled);
        }
        this.joyPointerId = e.pointerId;
        try {
          if (joy.setPointerCapture) joy.setPointerCapture(e.pointerId);
        } catch (_) {}
        base.classList.add('active');
        updateStick(e.clientX, e.clientY);
        this._vibrate(6);
      });

      joy.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this.joyPointerId) return;
        e.preventDefault();
        updateStick(e.clientX, e.clientY);
      });

      joy.addEventListener('pointerup', releaseStick);
      joy.addEventListener('pointercancel', releaseStick);
      joy.addEventListener('lostpointercapture', releaseStick);
    }
  }

  _readGamepad() {
    const state = {
      up: false, down: false, left: false, right: false,
      confirm: false, cancel: false, pause: false, select: false
    };
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return state;
    }
    const pads = navigator.getGamepads();
    if (!pads) return state;

    let anyActive = false;
    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (!gp || !gp.connected) continue;

      const btns = gp.buttons || [];
      const axes = gp.axes || [];
      const pressed = (idx) => Boolean(btns[idx] && (btns[idx].pressed || btns[idx].value > 0.5));

      if (pressed(12)) state.up = true;
      if (pressed(13)) state.down = true;
      if (pressed(14)) state.left = true;
      if (pressed(15)) state.right = true;

      if (axes.length >= 2) {
        if (axes[1] < -this.stickDeadzone) state.up = true;
        if (axes[1] > this.stickDeadzone) state.down = true;
        if (axes[0] < -this.stickDeadzone) state.left = true;
        if (axes[0] > this.stickDeadzone) state.right = true;
      }

      if (pressed(0)) state.confirm = true;
      if (pressed(1)) state.cancel = true;
      if (pressed(3) || pressed(9)) state.pause = true;
      if (pressed(8)) state.select = true;

      for (let b = 0; b < btns.length; b++) {
        if (pressed(b)) {
          anyActive = true;
          this._triggerUnlock();
          break;
        }
      }
      if (axes.length >= 2 && (Math.abs(axes[0]) > this.stickDeadzone || Math.abs(axes[1]) > this.stickDeadzone)) {
        anyActive = true;
      }
    }

    if (anyActive && this.touchMode === 'auto' && !this.usingGamepad) {
      this.usingGamepad = true;
      this.applyTouchSettings(this.touchMode, this.touchOpacity, this.hapticsEnabled);
    }
    return state;
  }

  update() {
    this.prevHeld = { ...this.held };
    const gp = this._readGamepad();

    const hasKey = (...list) => list.some((k) => this.keys.has(k));

    this.held.up = hasKey('arrowup', 'z', 'w') || gp.up || this.touchHeld.up;
    this.held.down = hasKey('arrowdown', 's') || gp.down || this.touchHeld.down;
    this.held.left = hasKey('arrowleft', 'q', 'a') || gp.left || this.touchHeld.left;
    this.held.right = hasKey('arrowright', 'd') || gp.right || this.touchHeld.right;

    this.held.confirm = hasKey('enter', ' ') || gp.confirm || this.touchHeld.confirm;
    this.held.cancel = hasKey('escape', 'backspace', 'x') || gp.cancel || this.touchHeld.cancel;
    this.held.pause = hasKey('escape', 'm') || gp.pause || this.touchHeld.pause;
    this.held.select = hasKey('tab', 'shift') || gp.select || this.touchHeld.select;
  }

  justPressed(action) {
    if (action === 'confirm' && this.pointerConfirmQueued) {
      this.pointerConfirmQueued = false;
      return true;
    }
    return Boolean(this.held[action] && !this.prevHeld[action]);
  }

  consumePointerQueue() {
    this.pointerConfirmQueued = false;
  }

  /**
   * Retourne une direction pour les menus avec anti-rebond de 160 ms.
   */
  getMenuDirection(nowMs) {
    const dirs = ['up', 'down', 'left', 'right'];
    for (const dir of dirs) {
      if (this.held[dir]) {
        if (!this.prevHeld[dir] || nowMs - this.lastMenuDirTime[dir] >= this.menuCooldownMs) {
          this.lastMenuDirTime[dir] = nowMs;
          return dir;
        }
      } else {
        this.lastMenuDirTime[dir] = 0;
      }
    }
    return null;
  }

  /**
   * Direction brute continue pour l'exploration case par case.
   */
  getMoveVector() {
    if (this.held.up) return { dx: 0, dy: -1, dir: 'up' };
    if (this.held.down) return { dx: 0, dy: 1, dir: 'down' };
    if (this.held.left) return { dx: -1, dy: 0, dir: 'left' };
    if (this.held.right) return { dx: 1, dy: 0, dir: 'right' };
    return null;
  }
}

// ============================================================================
// 5. DONNÉES DU JEU (Équipement, Sorts, Objets, Ennemis, Dialogues)
// ============================================================================
const DATA = {
  prologue: [
    'Avant que le ciel ne se voile, Solaria chantait par la voix de ses astres.',
    'Chaque pierre et chaque feuille de la Sylve des Murmures gardait en mémoire les Échos de Solaria.',
    'Puis vint l\'Éclipse : un silence lent qui s\'étendit sur le Gué des Aurores et assombrit les Clairières d\'Ambre.',
    'À l\'orée du Cloître du Zénith, un Pèlerin s\'avance, une lueur pâle au creux de la main...'
  ],

  equipment: {
    weapons: {
      lame_rosee: {
        id: 'lame_rosee',
        name: 'Lame de Rosée',
        atk: 4,
        mag: 0,
        desc: ['Éclat du matin.', 'Fend l\'ombre.']
      },
      epee_aurore: {
        id: 'epee_aurore',
        name: 'Épée d\'Aurore',
        atk: 7,
        mag: 2,
        desc: ['Rayon forgé.', 'Brise l\'ombre.']
      }
    },
    armors: {
      tunique_astre: {
        id: 'tunique_astre',
        name: 'Tunique d\'Astre',
        def: 3,
        desc: ['Fil d\'argent.', 'Garde le jour.']
      },
      mantelet_nacre: {
        id: 'mantelet_nacre',
        name: 'Mantelet Nacré',
        def: 6,
        desc: ['Tissage d\'aube.', 'Pare la nuit.']
      }
    },
    accessories: {
      anneau_ambre: {
        id: 'anneau_ambre',
        type: 'Anneau',
        name: 'Anneau d\'Ambre',
        atk: 2,
        def: 1,
        mag: 0,
        hp: 0,
        mp: 0,
        desc: ['Bague dorée.', 'Affûte l\'élan.']
      },
      gants_aube: {
        id: 'gants_aube',
        type: 'Gants',
        name: 'Gants d\'Aube',
        atk: 3,
        def: 1,
        mag: 0,
        hp: 0,
        mp: 0,
        desc: ['Cuir céleste.', 'Frappe plus fort.']
      },
      collier_zenith: {
        id: 'collier_zenith',
        type: 'Collier',
        name: 'Collier du Zénith',
        atk: 0,
        def: 0,
        mag: 4,
        hp: 0,
        mp: 6,
        desc: ['Pendentif clair.', 'Exalte la magie.']
      },
      bague_nacre: {
        id: 'bague_nacre',
        type: 'Anneau',
        name: 'Bague de Nacre',
        atk: 0,
        def: 3,
        mag: 0,
        hp: 10,
        mp: 0,
        desc: ['Anneau d\'opale.', 'Protège le corps.']
      },
      broche_etoile: {
        id: 'broche_etoile',
        type: 'Broche',
        name: 'Broche d\'Étoile',
        atk: 2,
        def: 2,
        mag: 3,
        hp: 0,
        mp: 0,
        desc: ['Astre discret.', 'Équilibre l\'âme.']
      }
    }
  },

  spells: [
    {
      id: 'eclat',
      name: 'Éclat d\'Astre',
      cost: 5,
      desc: ['Trait solaire.', 'Perce la nuit.']
    },
    {
      id: 'rosee',
      name: 'Rosée d\'Aube',
      cost: 6,
      desc: ['Brume douce.', 'Soigne le corps.']
    },
    {
      id: 'manteau',
      name: 'Manteau d\'Aurore',
      cost: 4,
      desc: ['Voile nacré.', 'Freine les coups.']
    }
  ],

  items: {
    fiole: {
      id: 'fiole',
      name: 'Fiole d\'Aurore',
      healHp: 35,
      healMp: 0,
      desc: ['Clarté tiède.', 'Apaise le mal.']
    },
    larme: {
      id: 'larme',
      name: 'Larme d\'Éther',
      healHp: 0,
      healMp: 18,
      desc: ['Goutte de ciel.', 'Rend l\'élan.']
    },
    elixir: {
      id: 'elixir',
      name: 'Élixir Solaire',
      healHp: 999,
      healMp: 999,
      desc: ['Aube pure.', 'Rend PV et PM.']
    }
  },

  enemies: {
    luciole: {
      id: 'luciole',
      name: 'Luciole d\'Écorce',
      sprite: 'enemy_luciole',
      maxHp: 34,
      atk: 11,
      def: 3,
      xp: 16,
      isBoss: false
    },
    sentinelle: {
      id: 'sentinelle',
      name: 'Sentinelle de Basalte',
      sprite: 'enemy_sentinelle',
      maxHp: 52,
      atk: 15,
      def: 7,
      xp: 26,
      isBoss: false
    },
    selenea: {
      id: 'selenea',
      name: 'Sélénéa, Soupir d\'Éclipse',
      sprite: 'enemy_selenea',
      maxHp: 145,
      atk: 19,
      def: 7,
      xp: 100,
      isBoss: true
    }
  }
};

// ============================================================================
// 6. JOUEUR (Statistiques, Inventaire, Équipement, Déplacement grille 16x16)
// ============================================================================
class Player {
  constructor() {
    this.reset();
  }

  reset() {
    this.name = 'Pèlerin de Solaria';
    this.level = 1;
    this.xp = 0;
    this.nextXp = 30;
    this.baseMaxHp = 55;
    this.baseMaxMp = 22;
    this.baseAtk = 8;
    this.baseDef = 3;
    this.mag = 14;

    this.ownedWeapons = ['lame_rosee'];
    this.ownedArmors = ['tunique_astre'];
    this.ownedAccessories = ['anneau_ambre', 'gants_aube'];
    this.equipment = {
      weapon: DATA.equipment.weapons.lame_rosee,
      armor: DATA.equipment.armors.tunique_astre,
      accessory1: DATA.equipment.accessories.anneau_ambre,
      accessory2: null
    };

    this.hp = this.maxHp;
    this.mp = this.maxMp;

    this.inventory = {
      fiole: 3,
      larme: 1,
      elixir: 0
    };

    this.playTimeSec = 0;

    // Position initiale sur la carte du monde (devant l'entrée du Cloître du Zénith)
    this.mapId = 'overworld';
    this.tx = 6;
    this.ty = 17;
    this.px = this.tx * TILE_SIZE;
    this.py = this.ty * TILE_SIZE;
    this.dir = 'down';
    this.moving = false;
    this.moveFromX = this.px;
    this.moveFromY = this.py;
    this.moveToX = this.px;
    this.moveToY = this.py;
    this.moveProgress = 0;
    this.walkFrame = 0;
    this.stepCounter = 0;
  }

  get maxHp() {
    return this.baseMaxHp
      + (this.equipment.accessory1?.hp || 0)
      + (this.equipment.accessory2?.hp || 0);
  }

  get maxMp() {
    return this.baseMaxMp
      + (this.equipment.accessory1?.mp || 0)
      + (this.equipment.accessory2?.mp || 0);
  }

  get totalAtk() {
    return this.baseAtk
      + (this.equipment.weapon ? this.equipment.weapon.atk : 0)
      + (this.equipment.accessory1?.atk || 0)
      + (this.equipment.accessory2?.atk || 0);
  }

  get totalDef() {
    return this.baseDef
      + (this.equipment.armor ? this.equipment.armor.def : 0)
      + (this.equipment.accessory1?.def || 0)
      + (this.equipment.accessory2?.def || 0);
  }

  get totalMag() {
    return this.mag
      + (this.equipment.weapon ? (this.equipment.weapon.mag || 0) : 0)
      + (this.equipment.accessory1?.mag || 0)
      + (this.equipment.accessory2?.mag || 0);
  }

  unlockWeapon(id) {
    if (DATA.equipment.weapons[id] && !this.ownedWeapons.includes(id)) {
      this.ownedWeapons.push(id);
    }
  }

  unlockArmor(id) {
    if (DATA.equipment.armors[id] && !this.ownedArmors.includes(id)) {
      this.ownedArmors.push(id);
    }
  }

  unlockAccessory(id) {
    if (DATA.equipment.accessories[id] && !this.ownedAccessories.includes(id)) {
      this.ownedAccessories.push(id);
    }
  }

  equipWeapon(id) {
    const w = DATA.equipment.weapons[id];
    if (!w || !this.ownedWeapons.includes(id)) return false;
    this.equipment.weapon = w;
    return true;
  }

  equipArmor(id) {
    const a = DATA.equipment.armors[id];
    if (!a || !this.ownedArmors.includes(id)) return false;
    this.equipment.armor = a;
    return true;
  }

  equipAccessory(slotNum, id) {
    const slotKey = slotNum === 2 ? 'accessory2' : 'accessory1';
    const otherKey = slotNum === 2 ? 'accessory1' : 'accessory2';
    if (id === null) {
      this.equipment[slotKey] = null;
    } else {
      const acc = DATA.equipment.accessories[id];
      if (!acc || !this.ownedAccessories.includes(id)) return false;
      // Échange propre si l'accessoire est déjà équipé dans l'autre emplacement
      if (this.equipment[otherKey] && this.equipment[otherKey].id === id) {
        this.equipment[otherKey] = this.equipment[slotKey];
      }
      this.equipment[slotKey] = acc;
    }
    this.hp = Math.min(this.hp, this.maxHp);
    this.mp = Math.min(this.mp, this.maxMp);
    return true;
  }

  fullRestore() {
    this.hp = this.maxHp;
    this.mp = this.maxMp;
  }

  gainXp(amount) {
    this.xp += amount;
    let leveledUp = false;
    while (this.xp >= this.nextXp) {
      this.xp -= this.nextXp;
      this.level += 1;
      this.nextXp = Math.round(this.nextXp * 1.65);
      this.baseMaxHp += 13;
      this.baseMaxMp += 6;
      this.baseAtk += 3;
      this.baseDef += 2;
      this.mag += 3;
      this.fullRestore();
      leveledUp = true;
    }
    return leveledUp;
  }

  useItem(itemId) {
    const count = this.inventory[itemId] || 0;
    if (count <= 0) return null;
    const item = DATA.items[itemId];
    if (!item) return null;
    this.inventory[itemId] = count - 1;
    let healedHp = 0;
    let healedMp = 0;
    if (item.healHp > 0) {
      const before = this.hp;
      this.hp = Math.min(this.maxHp, this.hp + item.healHp);
      healedHp = this.hp - before;
    }
    if (item.healMp > 0) {
      const before = this.mp;
      this.mp = Math.min(this.maxMp, this.mp + item.healMp);
      healedMp = this.mp - before;
    }
    return { item, healedHp, healedMp };
  }

  toJSON() {
    return {
      level: this.level,
      xp: this.xp,
      nextXp: this.nextXp,
      baseMaxHp: this.baseMaxHp,
      baseMaxMp: this.baseMaxMp,
      maxHp: this.maxHp,
      hp: this.hp,
      maxMp: this.maxMp,
      mp: this.mp,
      baseAtk: this.baseAtk,
      baseDef: this.baseDef,
      mag: this.mag,
      inventory: { ...this.inventory },
      ownedWeapons: [...this.ownedWeapons],
      ownedArmors: [...this.ownedArmors],
      ownedAccessories: [...this.ownedAccessories],
      weaponId: this.equipment.weapon ? this.equipment.weapon.id : 'lame_rosee',
      armorId: this.equipment.armor ? this.equipment.armor.id : 'tunique_astre',
      accessory1Id: this.equipment.accessory1 ? this.equipment.accessory1.id : null,
      accessory2Id: this.equipment.accessory2 ? this.equipment.accessory2.id : null,
      playTimeSec: Math.floor(this.playTimeSec),
      mapId: this.mapId,
      tx: this.tx,
      ty: this.ty,
      dir: this.dir
    };
  }

  fromJSON(data) {
    if (!data) return;
    this.level = data.level ?? 1;
    this.xp = data.xp ?? 0;
    this.nextXp = data.nextXp ?? 30;
    this.baseMaxHp = data.baseMaxHp ?? data.maxHp ?? 55;
    this.baseMaxMp = data.baseMaxMp ?? data.maxMp ?? 22;
    this.baseAtk = data.baseAtk ?? 8;
    this.baseDef = data.baseDef ?? 3;
    this.mag = data.mag ?? 14;
    this.inventory = {
      fiole: data.inventory?.fiole ?? 3,
      larme: data.inventory?.larme ?? 1,
      elixir: data.inventory?.elixir ?? 0
    };
    this.ownedWeapons = Array.isArray(data.ownedWeapons) && data.ownedWeapons.length
      ? data.ownedWeapons.filter((id) => Boolean(DATA.equipment.weapons[id]))
      : ['lame_rosee'];
    this.ownedArmors = Array.isArray(data.ownedArmors) && data.ownedArmors.length
      ? data.ownedArmors.filter((id) => Boolean(DATA.equipment.armors[id]))
      : ['tunique_astre'];
    this.ownedAccessories = Array.isArray(data.ownedAccessories)
      ? data.ownedAccessories.filter((id) => Boolean(DATA.equipment.accessories[id]))
      : ['anneau_ambre', 'gants_aube'];
    for (const starter of ['anneau_ambre', 'gants_aube']) {
      if (!this.ownedAccessories.includes(starter)) this.ownedAccessories.push(starter);
    }

    const wId = DATA.equipment.weapons[data.weaponId] ? data.weaponId : 'lame_rosee';
    const aId = DATA.equipment.armors[data.armorId] ? data.armorId : 'tunique_astre';
    if (!this.ownedWeapons.includes(wId)) this.ownedWeapons.push(wId);
    if (!this.ownedArmors.includes(aId)) this.ownedArmors.push(aId);

    const acc1 = 'accessory1Id' in data
      ? (data.accessory1Id ? DATA.equipment.accessories[data.accessory1Id] || null : null)
      : DATA.equipment.accessories.anneau_ambre;
    const acc2 = data.accessory2Id ? DATA.equipment.accessories[data.accessory2Id] || null : null;
    if (acc1 && !this.ownedAccessories.includes(acc1.id)) this.ownedAccessories.push(acc1.id);
    if (acc2 && !this.ownedAccessories.includes(acc2.id)) this.ownedAccessories.push(acc2.id);

    this.equipment = {
      weapon: DATA.equipment.weapons[wId],
      armor: DATA.equipment.armors[aId],
      accessory1: acc1,
      accessory2: acc2
    };

    this.hp = Math.min(this.maxHp, Math.max(1, data.hp ?? this.maxHp));
    this.mp = Math.min(this.maxMp, Math.max(0, data.mp ?? this.maxMp));
    this.playTimeSec = data.playTimeSec ?? 0;

    // Migration propre des sauvegardes antérieures sans mapId (v1-v3)
    const validMap = typeof data.mapId === 'string' && Boolean(MAPS[data.mapId]);
    this.mapId = validMap ? data.mapId : 'overworld';
    this.tx = validMap && typeof data.tx === 'number' ? data.tx : 6;
    this.ty = validMap && typeof data.ty === 'number' ? data.ty : 17;
    this.px = this.tx * TILE_SIZE;
    this.py = this.ty * TILE_SIZE;
    this.dir = data.dir || 'down';
    this.moving = false;
  }
}

// ============================================================================
// 7. CARTES DE SOLARIA (Mappemonde extérieure + Intérieurs séparés par portes)
// ============================================================================
/**
 * Légende des tuiles :
 * '#' : Falaise (bloquant)
 * '.' : Les Clairières d'Ambre (herbe dorée/verte)
 * ',' : Clairières fleuries
 * 'p' : Chemin de pierre
 * 'w' : Le Gué des Aurores (eau nacrée infranchissable)
 * 'b' : Pont du Gué des Aurores (franchissable)
 * 'f' : La Sylve des Murmures (combats aléatoires)
 * 'T' : Arbre murmurant (bloquant)
 * 'r'/'h'/'d' : Façade du Refuge d'Ambre (toit, mur, porte)
 * 'k'/'C'/'D' : Façade extérieure / murs du Cloître du Zénith (toit, mur, porte)
 * 'm'/'S'/'E' : Façade extérieure / murs du Sanctuaire du Crépuscule (toit, mur, portail)
 * 'c'/'a' : Dalles & arches intérieures du Cloître
 * 'u'/'W'/'B'/'J' : Parquet, mur bois, lit, table avec chronique (intérieur Refuge)
 * 's'/'e' : Dalles sûres & ailes ombragées (combats Sentinelle) du Sanctuaire intérieur
 * 'M' : Tapis / seuil de sortie vers la carte du monde
 * 'L' : Stèle d'orientation (interaction)
 */
const MAPS = {
  overworld: {
    id: 'overworld',
    name: 'Mappemonde de Solaria',
    theme: 'sylve',
    isInterior: false,
    layout: [
      '####################ww##############',
      '#,,,,.......T,,,,,,.ww.,,.....,,,,.#',
      '#...,,,..T.....T,,,,ww.....TT,,,,..#',
      '#..,..T.....T..,...Tww...T,,,,...T.#',
      '#...rrrrr.......,,,.ww..T..mmmmm...#',
      '#...hhhhh..ppppp....ww..T.mmmmmmm..#',
      '#...hhdhh..p........ww....SSSSSSS..#',
      '#.....p....p...,,,..ww....SSSESSS..#',
      '#..,,,pppppp........ww.......p.....#',
      '#..........p.......Tww.......p..T..#',
      '#..,,,,,...p......,,ww.....,,p,,...#',
      '#..........pppppppppbbpppppppp.....#',
      '#..,,,,....p.......pbbp.p..........#',
      '#..........p..L.T...ww..ppffffT..T.#',
      '#..kkkkkkk.p...TT...ww..p.ffffffffT#',
      '#..CCCCCCC.p........ww..TffffTTfffT#',
      '#..CCCDCCC.p........ww..TfffffffffT#',
      '#.....pppppp........ww..TTfffTTfffT#',
      '#..,,,p....,,,...T..ww...TffffffffT#',
      '#.....p......,,,....ww...TffTTffffT#',
      '#..,,,,...T.........ww....Tffffff..#',
      '#....,,,,,....,,,...ww....TTffffTT.#',
      '#..,,,,......,,,,...ww.....TTTTTTT.#',
      '####################ww##############'
    ],
    doors: [
      {
        tx: 6,
        ty: 16,
        targetMap: 'cloister_interior',
        targetTx: 7,
        targetTy: 10,
        targetDir: 'up',
        loadLabel: 'Entrée : Le Cloître du Zénith'
      },
      {
        tx: 6,
        ty: 6,
        targetMap: 'refuge_house',
        targetTx: 6,
        targetTy: 8,
        targetDir: 'up',
        loadLabel: 'Entrée : Refuge d\'Ambre'
      },
      {
        tx: 29,
        ty: 7,
        targetMap: 'sanctuary_dungeon',
        targetTx: 8,
        targetTy: 15,
        targetDir: 'up',
        loadLabel: 'Entrée : Sanctuaire du Crépuscule'
      }
    ]
  },

  cloister_interior: {
    id: 'cloister_interior',
    name: 'Le Cloître du Zénith',
    theme: 'cloister',
    isInterior: true,
    layout: [
      'CCCCCCCCCCCCCCC',
      'CcccaaaaaaacccC',
      'CccCcccccccCccC',
      'CcccccccccccccC',
      'CcccccccccccccC',
      'CccCcccccccCccC',
      'CcccccccccccccC',
      'CcccccccccccccC',
      'CccCcccccccCccC',
      'CcccccccccccccC',
      'CcccccccccccccC',
      'CCCCCCCMCCCCCCC',
      'CCCCCCCCCCCCCCC'
    ],
    doors: [
      {
        tx: 7,
        ty: 11,
        targetMap: 'overworld',
        targetTx: 6,
        targetTy: 17,
        targetDir: 'down',
        loadLabel: 'Sortie vers Solaria...'
      }
    ]
  },

  refuge_house: {
    id: 'refuge_house',
    name: 'Refuge d\'Ambre',
    theme: 'house',
    isInterior: true,
    layout: [
      'WWWWWWWWWWWWW',
      'WWWWWWWWWWWWW',
      'WuBuuuJuuuuuW',
      'WuuuuuuuuuuuW',
      'WuuuuuuuuuuuW',
      'WuuWWuuuWWuuW',
      'WuuuuuuuuuuuW',
      'WuuuuuuuuuuuW',
      'WuuuuuuuuuuuW',
      'WWWWWWMWWWWWW',
      'WWWWWWWWWWWWW'
    ],
    doors: [
      {
        tx: 6,
        ty: 9,
        targetMap: 'overworld',
        targetTx: 6,
        targetTy: 7,
        targetDir: 'down',
        loadLabel: 'Sortie vers les Clairières...'
      }
    ]
  },

  sanctuary_dungeon: {
    id: 'sanctuary_dungeon',
    name: 'Le Sanctuaire du Crépuscule',
    theme: 'sanctuary',
    isInterior: true,
    layout: [
      'SSSSSSSSSSSSSSSSS',
      'SsssssssssssssssS',
      'SssSSsssssssSSssS',
      'SsssssssssssssssS',
      'SssSSsssssssSSssS',
      'SeeessssssssseeeS',
      'SeeeSSsssssSSeeeS',
      'SeeeeesssssseeeeS',
      'SeeeSSsssssSSeeeS',
      'SeeeessssssseeeeS',
      'SssSSSsssssSSSssS',
      'SsssssssssssssssS',
      'SssSSsssssssSSssS',
      'SsssssssssssssssS',
      'SssSSsssssssSSssS',
      'SsssssssssssssssS',
      'SSSSSSSSMSSSSSSSS',
      'SSSSSSSSSSSSSSSSS'
    ],
    doors: [
      {
        tx: 8,
        ty: 16,
        targetMap: 'overworld',
        targetTx: 29,
        targetTy: 8,
        targetDir: 'down',
        loadLabel: 'Sortie vers le Parvis...'
      }
    ]
  }
};

class WorldMap {
  constructor() {
    this.mapId = 'overworld';
    this.currentMap = MAPS.overworld;
    this.cols = this.currentMap.layout[0].length;
    this.rows = this.currentMap.layout.length;
    this.grid = this.currentMap.layout.map((row) => row.split(''));
    this.doors = this.currentMap.doors;

    // PNJ répartis dans les intérieurs dédiés
    this.npcs = [
      {
        id: 'vigile',
        mapId: 'cloister_interior',
        name: 'Vigile d\'Aube',
        tx: 7,
        ty: 4,
        spritePrefix: 'npc_vigile'
      },
      {
        id: 'selenea',
        mapId: 'sanctuary_dungeon',
        name: 'Sélénéa, Soupir d\'Éclipse',
        tx: 8,
        ty: 3,
        spritePrefix: 'npc_selenea'
      }
    ];

    // 5 coffres persistants répartis sur la mappemonde et dans les intérieurs
    this.chests = [
      {
        id: 'cloister_ether',
        mapId: 'cloister_interior',
        tx: 2,
        ty: 4,
        itemId: 'larme',
        qty: 1,
        opened: false
      },
      {
        id: 'sylve_fiole',
        mapId: 'overworld',
        tx: 33,
        ty: 20,
        itemId: 'fiole',
        qty: 1,
        weaponId: 'epee_aurore',
        opened: false
      },
      {
        id: 'clairiere_mantelet',
        mapId: 'refuge_house',
        tx: 10,
        ty: 2,
        itemId: 'elixir',
        qty: 1,
        armorId: 'mantelet_nacre',
        opened: false
      },
      {
        id: 'clairiere_collier',
        mapId: 'overworld',
        tx: 15,
        ty: 3,
        accessoryId: 'collier_zenith',
        opened: false
      },
      {
        id: 'sanctuaire_bague',
        mapId: 'sanctuary_dungeon',
        tx: 2,
        ty: 5,
        accessoryId: 'bague_nacre',
        opened: false
      }
    ];

    this.motes = [];
    this.rebuildMotes();
  }

  setMap(mapId) {
    const def = MAPS[mapId] || MAPS.overworld;
    this.mapId = def.id;
    this.currentMap = def;
    this.cols = def.layout[0].length;
    this.rows = def.layout.length;
    this.grid = def.layout.map((row) => row.split(''));
    this.doors = def.doors;
    this.rebuildMotes();
  }

  rebuildMotes() {
    const count = this.currentMap.isInterior ? 16 : 36;
    this.motes = [];
    for (let i = 0; i < count; i++) {
      this.motes.push({
        x: Math.random() * this.cols * TILE_SIZE,
        y: Math.random() * this.rows * TILE_SIZE,
        speed: 4 + Math.random() * 6,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  getTile(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.cols || ty >= this.rows) return '#';
    return this.grid[ty][tx];
  }

  isSolidTile(ch) {
    return (
      ch === '#' || ch === 'w' || ch === 'T' || ch === 'C' || ch === 'S'
      || ch === 'L' || ch === 'r' || ch === 'h' || ch === 'k' || ch === 'm'
      || ch === 'W' || ch === 'B' || ch === 'J'
    );
  }

  getDoorAt(tx, ty) {
    return this.doors.find((d) => d.tx === tx && d.ty === ty) || null;
  }

  getEntityAt(tx, ty, state) {
    for (const npc of this.npcs) {
      if (npc.mapId !== this.mapId) continue;
      if (npc.id === 'selenea' && state.bossDefeated) continue;
      if (npc.tx === tx && npc.ty === ty) return { type: 'npc', data: npc };
    }
    for (const chest of this.chests) {
      if (chest.mapId !== this.mapId) continue;
      if (chest.tx === tx && chest.ty === ty) return { type: 'chest', data: chest };
    }
    const ch = this.getTile(tx, ty);
    if (ch === 'L') return { type: 'stele' };
    if (ch === 'B') return { type: 'bed' };
    if (ch === 'J') return { type: 'journal' };
    if (this.mapId === 'sanctuary_dungeon' && state.bossDefeated && tx === 8 && ty === 3) {
      return { type: 'echo_crystal' };
    }
    const door = this.getDoorAt(tx, ty);
    if (door) return { type: 'door', data: door };
    return null;
  }

  isWalkable(tx, ty, state) {
    const tile = this.getTile(tx, ty);
    if (this.isSolidTile(tile)) return false;
    const ent = this.getEntityAt(tx, ty, state);
    if (ent && ent.type !== 'door') return false;
    return true;
  }

  getZoneName(tx, ty) {
    if (this.mapId !== 'overworld') {
      return this.currentMap.name;
    }
    const ch = this.getTile(tx, ty);
    if (ch === 'b' || (tx >= 19 && tx <= 22 && ty >= 10 && ty <= 13)) return 'Le Gué des Aurores';
    if (tx >= 22 && ty <= 10) return 'Parvis du Sanctuaire';
    if (ch === 'f' || (tx >= 22 && ty >= 12)) return 'La Sylve des Murmures';
    if (tx <= 11 && ty >= 13 && ty <= 19) return 'Abords du Cloître';
    return 'Les Clairières d\'Ambre';
  }

  isEncounterTile(tx, ty) {
    const ch = this.getTile(tx, ty);
    if (this.mapId === 'overworld') return ch === 'f';
    if (this.mapId === 'sanctuary_dungeon') return ch === 'e';
    return false;
  }

  draw(ctx, camX, camY, timeSec, state) {
    if (this.currentMap.isInterior) {
      ctx.fillStyle = '#070a1c';
      ctx.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);
    }

    const startCol = Math.max(0, Math.floor(camX / TILE_SIZE));
    const endCol = Math.min(this.cols - 1, Math.ceil((camX + NATIVE_WIDTH) / TILE_SIZE));
    const startRow = Math.max(0, Math.floor(camY / TILE_SIZE));
    const endRow = Math.min(this.rows - 1, Math.ceil((camY + NATIVE_HEIGHT) / TILE_SIZE) + 1);

    const waterFrame = Math.floor(timeSec * 2) % 2;
    const treePositions = [];

    // Passe 1 : sols, murs, façades de bâtiments et portes
    for (let ty = startRow; ty <= endRow; ty++) {
      for (let tx = startCol; tx <= endCol; tx++) {
        const ch = this.grid[ty][tx];
        const dx = tx * TILE_SIZE - camX;
        const dy = ty * TILE_SIZE - camY;

        if (ch === 'T') {
          const isForestAdj = (tx >= 22 && ty >= 12);
          SpriteBank.draw(ctx, isForestAdj ? 'forest_floor' : 'grass_amber', dx, dy);
          treePositions.push([dx, dy]);
          continue;
        }
        if (ch === 'b') {
          SpriteBank.draw(ctx, waterFrame === 0 ? 'water_0' : 'water_1', dx, dy);
          continue;
        }

        let key = 'grass_amber';
        if (ch === ',') key = 'grass_flower';
        else if (ch === 'p') key = 'path_stone';
        else if (ch === 'w') key = waterFrame === 0 ? 'water_0' : 'water_1';
        else if (ch === 'f') key = 'forest_floor';
        else if (ch === 'r') key = 'house_roof';
        else if (ch === 'h') key = 'house_wall';
        else if (ch === 'd' || ch === 'D') key = 'door_closed';
        else if (ch === 'k') key = 'cloister_roof';
        else if (ch === 'm') key = 'temple_roof';
        else if (ch === 'E') key = 'sanctuary_door';
        else if (ch === 'M') key = 'door_mat';
        else if (ch === 'u') key = 'wood_floor';
        else if (ch === 'W') key = 'wood_wall';
        else if (ch === 'B') key = 'bed';
        else if (ch === 'J') key = 'table';
        else if (ch === 'c') key = 'cloister_floor';
        else if (ch === 'C') key = 'cloister_wall';
        else if (ch === 'a') key = 'cloister_arch';
        else if (ch === 's' || ch === 'e') key = 'sanctuary_floor';
        else if (ch === 'S') key = 'sanctuary_wall';
        else if (ch === '#') key = 'cliff';
        else if (ch === 'L') {
          SpriteBank.draw(ctx, 'grass_amber', dx, dy);
          key = 'stele';
        }
        SpriteBank.draw(ctx, key, dx, dy);
      }
    }

    // Pont du Gué des Aurores (bridge_h 48x32 centré sur le fleuve cols 20..21, lignes 11..12)
    if (this.mapId === 'overworld') {
      const bx = 20 * TILE_SIZE - 8 - camX;
      const by = 11 * TILE_SIZE - camY;
      if (ASSETS.useExternalSheet && ASSETS.loaded) {
        SpriteBank.draw(ctx, 'bridge_h', bx, by, 48, 32);
      } else {
        for (const ty of [11, 12]) {
          for (const tx of [20, 21]) {
            SpriteBank.draw(ctx, 'bridge', tx * TILE_SIZE - camX, ty * TILE_SIZE - camY);
          }
        }
      }
    }

    // Passe 2 : arbres murmurants 24x24 (ou 16x16 en repli)
    const useLargeTrees = ASSETS.useExternalSheet && ASSETS.loaded;
    for (const [dx, dy] of treePositions) {
      if (useLargeTrees) {
        SpriteBank.draw(ctx, 'tree_whisper', dx - 4, dy - 8, 24, 24);
      } else {
        SpriteBank.draw(ctx, 'tree_whisper', dx, dy, 16, 16);
      }
    }

    // Coffres de la carte active
    for (const chest of this.chests) {
      if (chest.mapId !== this.mapId) continue;
      const dx = chest.tx * TILE_SIZE - camX;
      const dy = chest.ty * TILE_SIZE - camY;
      SpriteBank.draw(ctx, chest.opened ? 'chest_open' : 'chest_closed', dx, dy);
    }

    // Cristal d'écho après victoire sur Sélénéa dans son sanctuaire
    if (this.mapId === 'sanctuary_dungeon' && state.bossDefeated) {
      const dx = 8 * TILE_SIZE - camX;
      const dy = 3 * TILE_SIZE - camY + Math.round(Math.sin(timeSec * 3) * 1);
      SpriteBank.draw(ctx, 'echo_crystal', dx, dy);
    }

    // PNJ de la carte active (20x24 ancrés en bas de tuile avec spritesheet)
    const npcFrame = Math.floor(timeSec * 1.8) % 2;
    const useLargeChars = ASSETS.useExternalSheet && ASSETS.loaded;
    for (const npc of this.npcs) {
      if (npc.mapId !== this.mapId) continue;
      if (npc.id === 'selenea' && state.bossDefeated) continue;
      const dx = npc.tx * TILE_SIZE - camX;
      const dy = npc.ty * TILE_SIZE - camY;
      const sprKey = `${npc.spritePrefix}_down_${npcFrame}`;
      if (useLargeChars) {
        SpriteBank.draw(ctx, sprKey, dx - 2, dy - 8, 20, 24);
      } else {
        SpriteBank.draw(ctx, sprKey, dx, dy, 16, 16);
      }
    }
  }

  drawAtmosphere(ctx, camX, camY, timeSec, state, player) {
    // Lucioles / rayons d'aube doux
    for (const m of this.motes) {
      const mx = Math.round(((m.x + Math.sin(timeSec * 0.7 + m.phase) * 10) - camX));
      const my = Math.round(((m.y - timeSec * m.speed + this.rows * TILE_SIZE * 10) % (this.rows * TILE_SIZE)) - camY);
      if (mx < -4 || my < -4 || mx > NATIVE_WIDTH + 4 || my > NATIVE_HEIGHT + 4) continue;
      const alpha = 0.35 + 0.35 * Math.sin(timeSec * 3 + m.phase);
      ctx.fillStyle = state.bossDefeated
        ? `rgba(255, 240, 175, ${alpha.toFixed(2)})`
        : `rgba(242, 214, 130, ${(alpha * 0.75).toFixed(2)})`;
      ctx.fillRect(mx, my, 1, 1);
    }

    // Voile crépusculaire dans le donjon du Sanctuaire avant victoire, ou clarté d'aube après victoire
    const inSanctuary = this.mapId === 'sanctuary_dungeon';
    if (state.bossDefeated) {
      const grad = ctx.createLinearGradient(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);
      grad.addColorStop(0, 'rgba(255, 232, 165, 0.14)');
      grad.addColorStop(1, 'rgba(255, 195, 120, 0.04)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);
    } else if (inSanctuary) {
      ctx.fillStyle = 'rgba(18, 12, 42, 0.22)';
      ctx.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);
    }
  }
}

// ============================================================================
// 8. INTERFACE RÉTRO FF (Fenêtres bleu nuit #000080 -> #000020 & bordure double)
// ============================================================================
class UI {
  static drawWindow(ctx, x, y, w, h) {
    const rx = Math.round(x);
    const ry = Math.round(y);
    const rw = Math.round(w);
    const rh = Math.round(h);

    const grad = ctx.createLinearGradient(rx, ry, rx, ry + rh);
    grad.addColorStop(0, '#000080');
    grad.addColorStop(1, '#000020');

    ctx.fillStyle = grad;
    ctx.fillRect(rx + 2, ry + 2, rw - 4, rh - 4);

    // Bordure blanche double style FF 16-bit
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);

    ctx.strokeStyle = '#c8d6ff';
    ctx.strokeRect(rx + 2.5, ry + 2.5, rw - 5, rh - 5);
  }

  static drawBar(ctx, x, y, w, h, ratio, fillColor, backColor = '#161b48') {
    const rx = Math.round(x);
    const ry = Math.round(y);
    const clamped = Math.max(0, Math.min(1, ratio));
    ctx.fillStyle = '#070a24';
    ctx.fillRect(rx - 1, ry - 1, w + 2, h + 2);
    ctx.fillStyle = backColor;
    ctx.fillRect(rx, ry, w, h);
    const fillW = Math.round(w * clamped);
    if (fillW > 0) {
      ctx.fillStyle = fillColor;
      ctx.fillRect(rx, ry, fillW, h);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(rx, ry, fillW, 1);
    }
  }

  static drawDialogueBox(ctx, lines, showCursor, timeSec) {
    const bx = 8;
    const by = 168;
    const bw = 304;
    const bh = 64;
    UI.drawWindow(ctx, bx, by, bw, bh);

    for (let i = 0; i < lines.length && i < 4; i++) {
      PixelFont.drawText(ctx, lines[i], bx + 9, by + 9 + i * 12, '#ffffff');
    }

    if (showCursor && Math.floor(timeSec * 3) % 2 === 0) {
      PixelFont.drawText(ctx, '▼', bx + bw - 16, by + bh - 15, '#f5d88a');
    }
  }

  static drawZoneBanner(ctx, zoneName, alpha) {
    if (alpha <= 0.02 || !zoneName) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha);
    const bw = Math.min(260, PixelFont.measure(zoneName) + 24);
    const bx = Math.round((NATIVE_WIDTH - bw) / 2);
    UI.drawWindow(ctx, bx, 8, bw, 22);
    PixelFont.drawCentered(ctx, zoneName, NATIVE_WIDTH / 2, 14, '#f5d88a');
    ctx.restore();
  }
}

// ============================================================================
// 9. SYSTÈME DE COMBAT AU TOUR PAR TOUR (Vue latérale classique FF)
// ============================================================================
class BattleSystem {
  constructor(player, audio, onComplete) {
    this.player = player;
    this.audio = audio;
    this.onComplete = onComplete;

    this.enemy = null;
    this.sceneTheme = 'sylve';
    this.phase = 'intro'; // intro | command | submenu | player_anim | enemy_anim | victory | defeat
    this.submenuType = 'magic'; // magic | bag

    this.cmdIndex = 0;
    this.subIndex = 0;
    this.commands = ['Attaque', 'Magie', 'Sac'];

    this.logLines = ['', ''];
    this.shieldTurns = 0;
    this.enemyTurnCount = 0;

    this.heroPose = 'idle';
    this.enemyPose = 'idle';
    this.heroOffsetX = 0;
    this.enemyOffsetX = 0;
    this.enemyFlash = 0;
    this.heroFlash = 0;

    this.effect = null; // { type, timer, duration }
    this.floatingNums = []; // { text, x, y, color, timer }
    this.timer = 0;
    this.nextAction = null;
  }

  start(enemyId, theme = 'sylve') {
    const tpl = DATA.enemies[enemyId] || DATA.enemies.luciole;
    this.enemy = {
      ...tpl,
      hp: tpl.maxHp
    };
    this.sceneTheme = theme;
    this.phase = 'intro';
    this.cmdIndex = 0;
    this.subIndex = 0;
    this.shieldTurns = 0;
    this.enemyTurnCount = 0;
    this.heroPose = 'idle';
    this.enemyPose = 'idle';
    this.heroOffsetX = 0;
    this.enemyOffsetX = 0;
    this.enemyFlash = 0;
    this.heroFlash = 0;
    this.effect = null;
    this.floatingNums = [];
    this.timer = 0.85;
    this.setLog(`${this.enemy.name} surgit !`);
  }

  setLog(text) {
    const wrapped = PixelFont.wrapText(text, 290);
    this.logLines = [wrapped[0] || '', wrapped[1] || ''];
  }

  addFloating(text, x, y, color = '#ffffff') {
    this.floatingNums.push({ text, x, y, color, timer: 0.9 });
  }

  getEnemySpriteKey(timeSec) {
    const id = this.enemy.id;
    const pose = this.enemyPose || 'idle';
    if (id === 'selenea') {
      if (pose === 'idle') {
        return Math.floor(timeSec * 2.2) % 2 === 0 ? 'enemy_selenea_idle_0' : 'enemy_selenea_idle_1';
      }
      return `enemy_selenea_${pose}`;
    }
    if (id === 'luciole' && pose === 'ko') {
      return 'enemy_luciole_hurt';
    }
    const candidate = `enemy_${id}_${pose}`;
    return (ASSETS.map[candidate] || ASSETS.sprites[candidate]) ? candidate : this.enemy.sprite;
  }

  getSubmenuEntries() {
    if (this.submenuType === 'magic') {
      return DATA.spells.map((sp) => ({
        kind: 'spell',
        id: sp.id,
        name: sp.name,
        rightLabel: `${sp.cost}PM`,
        enabled: this.player.mp >= sp.cost,
        desc: sp.desc,
        spell: sp
      }));
    }
    return ['fiole', 'larme', 'elixir'].map((id) => ({
      kind: 'item',
      id,
      name: DATA.items[id].name,
      rightLabel: `x${this.player.inventory[id] || 0}`,
      enabled: (this.player.inventory[id] || 0) > 0,
      desc: DATA.items[id].desc
    }));
  }

  update(dt, input, nowMs) {
    // Mise à jour des effets et chiffres flottants
    if (this.enemyFlash > 0) this.enemyFlash = Math.max(0, this.enemyFlash - dt);
    if (this.heroFlash > 0) this.heroFlash = Math.max(0, this.heroFlash - dt);
    if (this.effect) {
      this.effect.timer -= dt;
      if (this.effect.timer <= 0) this.effect = null;
    }
    for (let i = this.floatingNums.length - 1; i >= 0; i--) {
      this.floatingNums[i].timer -= dt;
      this.floatingNums[i].y -= dt * 16;
      if (this.floatingNums[i].timer <= 0) this.floatingNums.splice(i, 1);
    }

    if (this.phase === 'intro') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.phase = 'command';
        this.setLog('Que va faire le Pèlerin ?');
      }
      return;
    }

    if (this.phase === 'command' || this.phase === 'submenu') {
      if (input.justPressed('select')) {
        this.audio.playCursor();
        const tip = this.enemy.isBoss
          ? 'Manteau conseillé !'
          : (this.enemy.def >= 6 ? 'Faible à la magie !' : 'Lame efficace.');
        this.setLog(`${this.enemy.name}: ${this.enemy.hp}/${this.enemy.maxHp}PV ATQ${this.enemy.atk} DEF${this.enemy.def}. ${tip}`);
        return;
      }
    }

    if (this.phase === 'command') {
      const dir = input.getMenuDirection(nowMs);
      if (dir === 'up') {
        this.cmdIndex = (this.cmdIndex + this.commands.length - 1) % this.commands.length;
        this.audio.playCursor();
      } else if (dir === 'down') {
        this.cmdIndex = (this.cmdIndex + 1) % this.commands.length;
        this.audio.playCursor();
      }

      if (input.justPressed('confirm')) {
        this.audio.playConfirm();
        if (this.cmdIndex === 0) {
          this.executeAttack();
        } else if (this.cmdIndex === 1) {
          this.submenuType = 'magic';
          this.subIndex = 0;
          this.phase = 'submenu';
        } else {
          this.submenuType = 'bag';
          this.subIndex = 0;
          this.phase = 'submenu';
        }
      }
      return;
    }

    if (this.phase === 'submenu') {
      const entries = this.getSubmenuEntries();
      const dir = input.getMenuDirection(nowMs);
      if (dir === 'up') {
        this.subIndex = (this.subIndex + entries.length - 1) % entries.length;
        this.audio.playCursor();
      } else if (dir === 'down') {
        this.subIndex = (this.subIndex + 1) % entries.length;
        this.audio.playCursor();
      }

      if (input.justPressed('cancel')) {
        this.audio.playCancel();
        this.phase = 'command';
        return;
      }

      if (input.justPressed('confirm')) {
        const chosen = entries[this.subIndex];
        if (!chosen || !chosen.enabled) {
          this.audio.playCancel();
          this.setLog(this.submenuType === 'magic' ? 'Pas assez de PM !' : 'Objet épuisé !');
          return;
        }
        this.audio.playConfirm();
        if (chosen.kind === 'spell') {
          this.executeSpell(chosen.spell);
        } else {
          this.executeItem(chosen.id);
        }
      }
      return;
    }

    if (this.phase === 'player_anim' || this.phase === 'enemy_anim') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.heroPose = this.player.hp <= 0 ? 'ko' : 'idle';
        this.enemyPose = this.enemy.hp <= 0 ? (this.enemy.id === 'luciole' ? 'hurt' : 'ko') : 'idle';
        this.heroOffsetX = 0;
        this.enemyOffsetX = 0;
        if (this.nextAction) {
          const fn = this.nextAction;
          this.nextAction = null;
          fn();
        }
      }
      return;
    }

    if (this.phase === 'victory' || this.phase === 'defeat') {
      this.timer -= dt;
      if (this.timer <= 0 && input.justPressed('confirm')) {
        this.audio.playConfirm();
        this.onComplete({
          victory: this.phase === 'victory',
          isBoss: this.enemy.isBoss
        });
      }
    }
  }

  executeAttack() {
    const variance = 0.92 + Math.random() * 0.2;
    const crit = Math.random() < 0.14;
    let dmg = Math.max(4, Math.round((this.player.totalAtk * 1.15 - this.enemy.def * 0.5) * variance));
    if (crit) dmg = Math.round(dmg * 1.45);

    this.enemy.hp = Math.max(0, this.enemy.hp - dmg);
    this.heroPose = 'attack';
    this.enemyPose = this.enemy.hp <= 0 ? (this.enemy.id === 'luciole' ? 'hurt' : 'ko') : 'hurt';
    this.heroOffsetX = -16;
    this.enemyFlash = 0.35;
    this.effect = { type: 'slash', timer: 0.35, duration: 0.35 };
    this.audio.playSword();
    this.addFloating(`${dmg}`, 74, 86, crit ? '#fff29c' : '#ffffff');
    const wName = this.player.equipment.weapon ? this.player.equipment.weapon.name : 'Le Pèlerin';
    this.setLog(crit
      ? `Coup lumineux ! ${this.enemy.name} perd ${dmg} PV.`
      : `${wName} frappe : ${dmg} dégâts !`);

    this.phase = 'player_anim';
    this.timer = 0.78;
    this.nextAction = () => this.afterPlayerTurn();
  }

  executeSpell(spell) {
    this.player.mp -= spell.cost;
    this.heroPose = 'cast';
    this.heroOffsetX = -8;
    this.phase = 'player_anim';
    this.timer = 0.85;

    if (spell.id === 'eclat') {
      const dmg = Math.max(12, Math.round(this.player.totalMag * 1.68 + Math.random() * 5));
      this.enemy.hp = Math.max(0, this.enemy.hp - dmg);
      this.enemyPose = this.enemy.hp <= 0 ? (this.enemy.id === 'luciole' ? 'hurt' : 'ko') : 'hurt';
      this.enemyFlash = 0.4;
      this.effect = { type: 'solar', timer: 0.45, duration: 0.45 };
      this.audio.playSpellLight();
      this.addFloating(`${dmg}`, 74, 84, '#ffe98a');
      this.setLog(`Éclat d'Astre ! ${dmg} dégâts lumineux.`);
    } else if (spell.id === 'rosee') {
      const heal = Math.round(this.player.totalMag * 1.85 + 10);
      const before = this.player.hp;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      const gained = this.player.hp - before;
      this.effect = { type: 'heal', timer: 0.45, duration: 0.45 };
      this.audio.playSpellHeal();
      this.addFloating(`+${gained}`, 246, 98, '#9cffb4');
      this.setLog(`Rosée d'Aube restaure ${gained} PV.`);
    } else if (spell.id === 'manteau') {
      this.shieldTurns = 3;
      this.effect = { type: 'shield', timer: 0.45, duration: 0.45 };
      this.audio.playSpellShield();
      this.addFloating('VOILE', 240, 98, '#9be8ff');
      this.setLog('Manteau d\'Aurore : dégâts réduits !');
    }

    this.nextAction = () => this.afterPlayerTurn();
  }

  executeItem(itemId) {
    const res = this.player.useItem(itemId);
    this.heroPose = 'cast';
    this.phase = 'player_anim';
    this.timer = 0.8;

    if (res && res.item.id === 'fiole') {
      this.effect = { type: 'heal', timer: 0.4, duration: 0.4 };
      this.audio.playSpellHeal();
      this.addFloating(`+${res.healedHp}`, 246, 98, '#9cffb4');
      this.setLog(`Fiole d'Aurore : +${res.healedHp} PV.`);
    } else if (res && res.item.id === 'elixir') {
      this.effect = { type: 'heal', timer: 0.45, duration: 0.45 };
      this.audio.playDawnChime();
      this.addFloating('MAX', 244, 98, '#fff29c');
      this.setLog('Élixir Solaire : PV et PM restaurés !');
    } else if (res) {
      this.effect = { type: 'ether', timer: 0.4, duration: 0.4 };
      this.audio.playSpellEther();
      this.addFloating(`+${res.healedMp}PM`, 242, 98, '#9be8ff');
      this.setLog(`Larme d'Éther : +${res.healedMp} PM.`);
    }

    this.nextAction = () => this.afterPlayerTurn();
  }

  afterPlayerTurn() {
    if (this.enemy.hp <= 0) {
      this.handleVictory();
      return;
    }
    this.executeEnemyTurn();
  }

  executeEnemyTurn() {
    this.enemyTurnCount += 1;
    this.enemyPose = 'attack';
    this.enemyOffsetX = 14;
    this.phase = 'enemy_anim';
    this.timer = 0.85;

    let rawDmg;
    let msg;
    const isBossSpecial = this.enemy.isBoss && this.enemyTurnCount % 3 === 0;

    if (isBossSpecial) {
      rawDmg = Math.round(this.enemy.atk * 1.48 - this.player.totalDef * 0.35);
      this.audio.playEnemyCast();
      this.effect = { type: 'eclipse', timer: 0.45, duration: 0.45 };
      msg = 'Sélénéa déchaîne Crépuscule Silencieux !';
    } else {
      const variance = 0.9 + Math.random() * 0.2;
      rawDmg = Math.round((this.enemy.atk - this.player.totalDef * 0.5) * variance);
      this.audio.playHit();
      msg = `${this.enemy.name} attaque !`;
    }

    if (this.shieldTurns > 0) {
      rawDmg = Math.round(rawDmg * 0.55);
      this.shieldTurns -= 1;
    }

    const dmg = Math.max(2, rawDmg);
    this.player.hp = Math.max(0, this.player.hp - dmg);
    this.heroPose = this.player.hp <= 0 ? 'ko' : 'hurt';
    this.heroFlash = 0.35;
    this.addFloating(`${dmg}`, 248, 102, '#ff9c9c');
    this.setLog(`${msg} -${dmg} PV.`);

    this.nextAction = () => {
      if (this.player.hp <= 0) {
        this.phase = 'defeat';
        this.heroPose = 'ko';
        this.timer = 0.4;
        this.audio.playDefeat();
        this.setLog('Tes forces cèdent... Appuie sur A.');
      } else {
        this.phase = 'command';
        this.setLog('Que va faire le Pèlerin ?');
      }
    };
  }

  handleVictory() {
    this.phase = 'victory';
    this.enemyPose = this.enemy.id === 'luciole' ? 'hurt' : 'ko';
    this.timer = 0.45;
    this.audio.playVictory();
    const leveled = this.player.gainXp(this.enemy.xp);
    let dropMsg = '';
    if (!this.enemy.isBoss && !this.player.ownedAccessories.includes('broche_etoile') && Math.random() < 0.25) {
      this.player.unlockAccessory('broche_etoile');
      dropMsg = ' Butin : Broche d\'Étoile !';
    }
    if (leveled) {
      setTimeout(() => this.audio.playLevelUp(), 420);
      this.setLog(`Victoire ! +${this.enemy.xp} XP. Nv.${this.player.level} !${dropMsg}`);
    } else {
      this.setLog(`Victoire ! +${this.enemy.xp} XP gagnés.${dropMsg}`);
    }
  }

  draw(ctx, timeSec) {
    // 1. Arrière-plan de combat (Sylve ou Sanctuaire du Crépuscule)
    const sky = ctx.createLinearGradient(0, 32, 0, 164);
    if (this.sceneTheme === 'sanctuary') {
      sky.addColorStop(0, '#0b0a24');
      sky.addColorStop(0.65, '#251e54');
      sky.addColorStop(1, '#302c52');
    } else {
      sky.addColorStop(0, '#0f1b38');
      sky.addColorStop(0.6, '#234046');
      sky.addColorStop(1, '#314c3b');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, NATIVE_WIDTH, 164);

    // Étoiles et éclipse/lune lointaine
    ctx.fillStyle = '#e8e4c8';
    const stars = [[26, 44], [62, 52], [118, 42], [168, 56], [212, 46], [278, 50], [298, 66]];
    for (const [sx, sy] of stars) {
      ctx.fillRect(sx, sy, 1, 1);
    }
    if (this.sceneTheme === 'sanctuary') {
      // Disque d'éclipse dorée dans le ciel du Sanctuaire
      ctx.fillStyle = '#f2cf78';
      ctx.beginPath();
      ctx.arc(160, 68, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#12102c';
      ctx.beginPath();
      ctx.arc(163, 66, 13, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sol du champ de bataille
    ctx.fillStyle = this.sceneTheme === 'sanctuary' ? '#252646' : '#334d39';
    ctx.fillRect(0, 118, NATIVE_WIDTH, 48);
    ctx.fillStyle = this.sceneTheme === 'sanctuary' ? '#3d4172' : '#4a6b48';
    ctx.fillRect(0, 118, NATIVE_WIDTH, 2);

    const useExt = ASSETS.useExternalSheet && ASSETS.loaded;

    // 2. Ennemi à gauche (disparaît si luciole vaincue, reste KO pour sentinelle/sélénéa)
    const showDefeatedSprite = this.phase === 'victory' && (this.enemy.id === 'sentinelle' || this.enemy.id === 'selenea');
    if (this.phase !== 'victory' || showDefeatedSprite) {
      const sprKey = this.getEnemySpriteKey(timeSec);
      const r = useExt ? ASSETS.map[sprKey] : ASSETS.sprites[sprKey];
      const ew = r ? (r.w ?? r.width ?? 40) : 40;
      const eh = r ? (r.h ?? r.height ?? 40) : 40;
      const ex = Math.round(74 - ew / 2 + this.enemyOffsetX);
      const floatOff = (this.enemy.isBoss && this.phase !== 'victory') ? Math.sin(timeSec * 2.5) * 2 : 0;
      const ey = Math.round(140 - eh + floatOff);

      const blink = this.enemyFlash > 0 && Math.floor(this.enemyFlash * 24) % 2 === 0;
      if (!blink) {
        SpriteBank.draw(ctx, sprKey, ex, ey, ew, eh);
      }

      if (this.phase !== 'victory') {
        // Nom & jauge de PV ennemie discrète au-dessus du sprite
        const nameW = PixelFont.measure(this.enemy.name);
        const nameX = Math.max(8, Math.round(74 - nameW / 2));
        const barW = Math.max(48, Math.min(92, Math.round(nameW * 0.55)));
        PixelFont.drawText(ctx, this.enemy.name, nameX, Math.max(38, ey - 17), '#f5e2a8');
        UI.drawBar(ctx, 74 - Math.round(barW / 2), Math.max(48, ey - 6), barW, 3, this.enemy.hp / this.enemy.maxHp, '#e86868');
      }
    }

    // 3. Pèlerin de Solaria à droite
    const heroBlink = this.heroFlash > 0 && Math.floor(this.heroFlash * 24) % 2 === 0;
    const hw = useExt ? 48 : 28;
    const hh = useExt ? 48 : 28;
    const hx = (useExt ? 224 : 236) + this.heroOffsetX;
    const hy = useExt ? 92 : 110;
    if (!heroBlink) {
      const spriteKey = `battle_hero_${this.heroPose}`;
      SpriteBank.draw(ctx, spriteKey, hx, hy, hw, hh);
    }

    // Aura du Manteau d'Aurore si actif
    if (this.shieldTurns > 0 && this.phase !== 'defeat') {
      ctx.strokeStyle = `rgba(155, 232, 255, ${(0.45 + 0.25 * Math.sin(timeSec * 6)).toFixed(2)})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(hx - 2, hy - 2, hw + 4, hh + 4);
    }

    // 4. Effets visuels d'attaque / sortilèges
    this.drawBattleEffect(ctx);

    // Nombres flottants
    for (const f of this.floatingNums) {
      PixelFont.drawCentered(ctx, f.text, f.x, f.y, f.color);
    }

    // 5. Fenêtre de journal de combat en haut
    UI.drawWindow(ctx, 6, 4, 308, 30);
    PixelFont.drawText(ctx, this.logLines[0], 14, 9, '#ffffff');
    if (this.logLines[1]) {
      PixelFont.drawText(ctx, this.logLines[1], 14, 20, '#d8e4ff');
    }

    // 6. Fenêtres de commandes / statut en bas (y = 162..236)
    this.drawBottomPanels(ctx, timeSec);
  }

  drawBattleEffect(ctx) {
    if (!this.effect) return;
    const t = 1 - this.effect.timer / this.effect.duration;
    if (this.effect.type === 'slash') {
      ctx.strokeStyle = '#fff5bd';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(54 + t * 34, 92 + t * 28);
      ctx.lineTo(88 - t * 18, 128 - t * 24);
      ctx.stroke();
    } else if (this.effect.type === 'solar') {
      ctx.fillStyle = `rgba(255, 232, 130, ${(1 - t).toFixed(2)})`;
      ctx.fillRect(66, 36, 12, 92);
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(72, 112, 8 + t * 22, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.effect.type === 'heal' || this.effect.type === 'shield' || this.effect.type === 'ether') {
      const col = this.effect.type === 'heal' ? '#9cffb4' : '#9be8ff';
      ctx.fillStyle = col;
      for (let i = 0; i < 6; i++) {
        const px = 236 + ((i * 7 + Math.round(t * 16)) % 28);
        const py = 132 - t * 28 - (i % 3) * 6;
        ctx.fillRect(px, py, 2, 2);
      }
    } else if (this.effect.type === 'eclipse') {
      ctx.fillStyle = `rgba(120, 80, 210, ${(0.65 * (1 - t)).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(250, 124, 6 + t * 24, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawBottomPanels(ctx, timeSec) {
    if (this.phase === 'submenu') {
      // Liste Magie / Sac à gauche (w=166) + description 2 lignes à droite (w=138)
      UI.drawWindow(ctx, 6, 162, 166, 74);
      const entries = this.getSubmenuEntries();
      for (let i = 0; i < entries.length; i++) {
        const item = entries[i];
        const y = 171 + i * 16;
        const selected = i === this.subIndex;
        const col = !item.enabled ? '#7078a8' : (selected ? '#f5d88a' : '#ffffff');
        if (selected) {
          PixelFont.drawText(ctx, '▸', 13, y, '#f5d88a');
        }
        PixelFont.drawText(ctx, item.name, 22, y, col);
        const rw = PixelFont.measure(item.rightLabel);
        PixelFont.drawText(ctx, item.rightLabel, 164 - rw, y, item.enabled ? '#9be8ff' : '#656c96');
      }

      // Boîte droite : PV/PM + description ultra-courte 2 lignes (<= 20 chars/ligne)
      UI.drawWindow(ctx, 176, 162, 138, 74);
      PixelFont.drawText(ctx, `PV ${this.player.hp}/${this.player.maxHp}`, 184, 170, '#b5f8c8');
      PixelFont.drawText(ctx, `PM ${this.player.mp}/${this.player.maxMp}`, 254, 170, '#9be8ff');
      ctx.fillStyle = '#6f84d6';
      ctx.fillRect(184, 183, 122, 1);

      const active = entries[this.subIndex];
      if (active) {
        PixelFont.drawText(ctx, active.desc[0], 184, 191, '#f5e6ba');
        PixelFont.drawText(ctx, active.desc[1], 184, 205, '#ffffff');
      }
      PixelFont.drawText(ctx, 'A:Ok  B:Retour', 184, 222, '#99a8db');
      return;
    }

    // Fenêtre des 3 commandes à gauche
    UI.drawWindow(ctx, 6, 162, 104, 74);
    const activeCmdPhase = this.phase === 'command';
    for (let i = 0; i < this.commands.length; i++) {
      const y = 173 + i * 18;
      const isSel = activeCmdPhase && i === this.cmdIndex;
      if (isSel) {
        PixelFont.drawText(ctx, '▸', 15, y, '#f5d88a');
      }
      PixelFont.drawText(ctx, this.commands[i], 25, y, isSel ? '#f5d88a' : '#ffffff');
    }

    // Fenêtre statut du Pèlerin à droite
    UI.drawWindow(ctx, 114, 162, 200, 74);
    PixelFont.drawText(ctx, this.player.name, 124, 171, '#f5d88a');
    PixelFont.drawText(ctx, `Nv.${this.player.level}`, 276, 171, '#ffffff');

    PixelFont.drawText(ctx, 'PV', 124, 189, '#b5f8c8');
    PixelFont.drawText(ctx, `${String(this.player.hp).padStart(2, ' ')}/${this.player.maxHp}`, 144, 189, '#ffffff');
    UI.drawBar(ctx, 196, 191, 106, 5, this.player.hp / this.player.maxHp, '#5ce082');

    PixelFont.drawText(ctx, 'PM', 124, 205, '#9be8ff');
    PixelFont.drawText(ctx, `${String(this.player.mp).padStart(2, ' ')}/${this.player.maxMp}`, 144, 205, '#ffffff');
    UI.drawBar(ctx, 196, 207, 106, 5, this.player.mp / this.player.maxMp, '#5cc8ff');

    if (this.shieldTurns > 0) {
      PixelFont.drawText(ctx, `Voile d'Aurore (${this.shieldTurns})`, 124, 221, '#9be8ff');
    } else if (this.phase === 'victory' || this.phase === 'defeat') {
      if (Math.floor(timeSec * 3) % 2 === 0) {
        PixelFont.drawText(ctx, 'Appuyez sur A / Entrée', 124, 221, '#f5d88a');
      }
    } else {
      PixelFont.drawText(ctx, `ATQ ${this.player.totalAtk}  DEF ${this.player.totalDef}`, 124, 221, '#b8c4f0');
    }
  }
}

// ============================================================================
// 10. MOTEUR PRINCIPAL DU JEU (Game)
// ============================================================================
class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;

    SpriteBank.init();

    this.audio = new AudioSynth();
    this.input = new InputManager(() => this.audio.unlock());
    this.world = new WorldMap();
    this.player = new Player();
    this.battle = new BattleSystem(this.player, this.audio, (res) => this.onBattleComplete(res));

    this.mode = 'loading'; // loading | title | prologue | explore | dialogue | pause | transition | battle | ending
    this.prevTime = performance.now();
    this.elapsed = 0;

    // Paramètres persistants (transparence manette, affichage tactile, audio, vibrations, vitesse chargement)
    this.settings = {
      touchMode: 'auto',
      touchOpacity: 0.65,
      haptics: true,
      loadingSpeed: 'normal',
      muted: false
    };
    this.loadSettings();

    // État persistant de progression
    this.state = {
      vigileMet: false,
      bossDefeated: false,
      battlesWon: 0
    };

    // Écran-titre
    this.hasSave = Boolean(this.peekSave());
    this.titleIndex = 0;
    this.titleStars = Array.from({ length: 48 }, () => ({
      x: Math.floor(Math.random() * NATIVE_WIDTH),
      y: Math.floor(Math.random() * NATIVE_HEIGHT),
      phase: Math.random() * Math.PI * 2,
      bright: Math.random() > 0.5
    }));

    // Faux temps de chargement rétro
    this.loadingState = {
      label: 'Éveil des Échos de Solaria...',
      tip: 'Les astres gardent chaque souvenir.',
      elapsed: 0,
      duration: 0.9,
      progress: 0,
      onDone: null
    };

    // Prologue & dialogues
    this.dialogueQueue = [];
    this.dialogueIndex = 0;
    this.dialogueChars = 0;
    this.dialogueOnFinish = null;

    // Transition combat
    this.transitionTimer = 0;
    this.pendingEncounter = null;

    // Zone banner & exploration
    this.currentZone = '';
    this.zoneBannerTimer = 0;
    this.stepsInForest = 0;

    // Menu complet style Final Fantasy (Paramètres tout en bas)
    this.pauseCmds = ['Objets', 'Magie', 'Équipement', 'Statut', 'Sauver', 'Paramètres'];
    this.pauseTab = 0;
    this.pauseSub = null; // null | 'items' | 'magic' | 'equip' | 'status' | 'settings'
    this.pauseItemIndex = 0;
    this.pauseMagicIndex = 0;
    this.equipSlotIndex = 0; // 0: Arme, 1: Armure, 2: Accessoire 1, 3: Accessoire 2
    this.equipPickMode = false;
    this.equipPickIndex = 0;
    this.settingsIndex = 0;
    this.settingsReturnMode = 'pause';
    this.pauseNotice = '';
    this.pauseNoticeTimer = 0;

    // Caméra
    this.camX = 0;
    this.camY = 0;
  }

  startBoot() {
    this.startLoading({
      label: 'Éveil des Échos de Solaria...',
      tip: 'Mobile : contrôles Game Boy réglables dans Paramètres.',
      duration: 0.95,
      onDone: () => {
        this.mode = 'title';
      }
    });
  }

  start() {
    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - this.prevTime) / 1000));
      this.prevTime = now;
      this.elapsed += dt;
      this.update(dt, now);
      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // --- Paramètres persistants (localStorage) ---
  loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (['auto', 'on', 'off'].includes(parsed.touchMode)) this.settings.touchMode = parsed.touchMode;
        if (typeof parsed.touchOpacity === 'number') {
          this.settings.touchOpacity = Math.max(0.1, Math.min(1.0, Math.round(parsed.touchOpacity * 10) / 10));
        }
        if (typeof parsed.haptics === 'boolean') this.settings.haptics = parsed.haptics;
        if (['normal', 'fast'].includes(parsed.loadingSpeed)) this.settings.loadingSpeed = parsed.loadingSpeed;
        if (typeof parsed.muted === 'boolean') this.settings.muted = parsed.muted;
      }
    } catch (_) {
      // Paramètres par défaut conservés
    }
    this.applySettings();
  }

  saveSettings() {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
    } catch (_) {}
  }

  applySettings() {
    this.audio.muted = Boolean(this.settings.muted);
    if (this.audio.master && this.audio.ctx) {
      this.audio.master.gain.setTargetAtTime(this.audio.muted ? 0 : 0.22, this.audio.ctx.currentTime, 0.01);
    }
    this.input.applyTouchSettings(this.settings.touchMode, this.settings.touchOpacity, this.settings.haptics);
  }

  // --- Faux temps de chargement rétro ---
  startLoading({ label, tip, duration = 0.7, onDone }) {
    const mult = this.settings.loadingSpeed === 'fast' ? 0.55 : 1.0;
    const tips = [
      'Astuce : SELECT ouvre vite les Paramètres.',
      'Astuce : Manteau d\'Aurore réduit les coups de Sélénéa.',
      'Astuce : Explorez la Sylve et les Clairières pour vous équiper.',
      'Astuce : Les dalles du Cloître abritent la Vigile d\'Aube.'
    ];
    this.loadingState = {
      label: label || 'Chargement...',
      tip: tip || tips[Math.floor(Math.random() * tips.length)],
      elapsed: 0,
      duration: Math.max(0.32, duration * mult),
      progress: 0,
      onDone: onDone || null
    };
    this.mode = 'loading';
  }

  updateLoading(dt) {
    this.input.consumePointerQueue();
    const st = this.loadingState;
    st.elapsed += dt;
    const raw = Math.min(1, st.elapsed / st.duration);
    // Courbe par paliers réalistes (micro-paliers autour de 35% et 78%)
    let eased;
    if (raw < 0.35) {
      eased = (raw / 0.35) * 0.42;
    } else if (raw < 0.52) {
      eased = 0.42 + ((raw - 0.35) / 0.17) * 0.06;
    } else if (raw < 0.82) {
      eased = 0.48 + ((raw - 0.52) / 0.30) * 0.34;
    } else {
      eased = 0.82 + ((raw - 0.82) / 0.18) * 0.18;
    }
    st.progress = Math.min(1, eased);
    if (raw >= 1) {
      st.progress = 1;
      const cb = st.onDone;
      st.onDone = null;
      if (cb) cb();
    }
  }

  // --- Sauvegarde locale automatique (localStorage) ---
  peekSave() {
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  saveGame() {
    try {
      const payload = {
        version: 4,
        player: this.player.toJSON(),
        state: { ...this.state },
        chests: this.world.chests.map((c) => ({ id: c.id, opened: c.opened })),
        muted: this.audio.muted
      };
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
      this.hasSave = true;
      return true;
    } catch (_) {
      return false;
    }
  }

  loadGame() {
    const data = this.peekSave();
    if (!data) return false;
    this.player.fromJSON(data.player);
    this.world.setMap(this.player.mapId);
    this.state = {
      vigileMet: Boolean(data.state?.vigileMet),
      bossDefeated: Boolean(data.state?.bossDefeated),
      battlesWon: data.state?.battlesWon ?? 0
    };
    if (!this.world.isWalkable(this.player.tx, this.player.ty, this.state) && !this.world.getDoorAt(this.player.tx, this.player.ty)) {
      this.world.setMap('overworld');
      this.player.mapId = 'overworld';
      this.player.tx = 6;
      this.player.ty = 17;
      this.player.px = this.player.tx * TILE_SIZE;
      this.player.py = this.player.ty * TILE_SIZE;
    }
    if (Array.isArray(data.chests)) {
      for (const saved of data.chests) {
        const chest = this.world.chests.find((c) => c.id === saved.id);
        if (chest) chest.opened = Boolean(saved.opened);
      }
    }
    this.currentZone = this.world.getZoneName(this.player.tx, this.player.ty);
    this.zoneBannerTimer = 2.4;
    this.snapCamera();
    return true;
  }

  startNewQuest() {
    this.player.reset();
    this.world.setMap(this.player.mapId);
    this.state = {
      vigileMet: false,
      bossDefeated: false,
      battlesWon: 0
    };
    for (const c of this.world.chests) c.opened = false;
    this.stepsInForest = 0;
    this.currentZone = this.world.getZoneName(this.player.tx, this.player.ty);
    this.snapCamera();
    this.startLoading({
      label: 'Ouverture des annales de Solaria...',
      duration: 0.72,
      onDone: () => {
        this.openDialogue(DATA.prologue, () => {
          this.mode = 'explore';
          this.zoneBannerTimer = 2.8;
          this.audio.playDawnChime();
          this.saveGame();
        }, 'prologue');
      }
    });
  }

  openDialogue(pages, onFinish = null, mode = 'dialogue') {
    this.dialogueQueue = Array.isArray(pages) ? pages : [pages];
    this.dialogueIndex = 0;
    this.dialogueChars = 0;
    this.dialogueOnFinish = onFinish;
    this.mode = mode;
  }

  openPauseMenu(initialTab = 0, initialSub = null, returnMode = 'explore') {
    this.pauseTab = initialTab;
    this.pauseSub = initialSub;
    this.pauseItemIndex = 0;
    this.pauseMagicIndex = 0;
    this.equipSlotIndex = 0;
    this.equipPickMode = false;
    this.equipPickIndex = 0;
    this.settingsIndex = 0;
    this.settingsReturnMode = returnMode;
    this.pauseNotice = '';
    this.pauseNoticeTimer = 0;
    this.mode = 'pause';
  }

  getCameraTarget() {
    const worldW = this.world.cols * TILE_SIZE;
    const worldH = this.world.rows * TILE_SIZE;
    const targetX = this.player.px + TILE_SIZE / 2 - NATIVE_WIDTH / 2;
    const targetY = this.player.py + TILE_SIZE / 2 - NATIVE_HEIGHT / 2;
    const cx = worldW <= NATIVE_WIDTH
      ? Math.round((worldW - NATIVE_WIDTH) / 2)
      : Math.max(0, Math.min(worldW - NATIVE_WIDTH, targetX));
    const cy = worldH <= NATIVE_HEIGHT
      ? Math.round((worldH - NATIVE_HEIGHT) / 2)
      : Math.max(0, Math.min(worldH - NATIVE_HEIGHT, targetY));
    return { cx, cy };
  }

  snapCamera() {
    const { cx, cy } = this.getCameraTarget();
    this.camX = cx;
    this.camY = cy;
  }

  updateCamera(dt) {
    const { cx, cy } = this.getCameraTarget();
    const factor = Math.min(1, dt * 12);
    this.camX += (cx - this.camX) * factor;
    this.camY += (cy - this.camY) * factor;
  }

  // --- Boucle de mise à jour ---
  update(dt, nowMs) {
    this.input.update();

    if (this.pauseNoticeTimer > 0) {
      this.pauseNoticeTimer = Math.max(0, this.pauseNoticeTimer - dt);
    }

    // Incrémenter le temps de jeu pendant l'aventure active
    if (this.mode === 'explore' || this.mode === 'battle' || this.mode === 'dialogue') {
      this.player.playTimeSec += dt;
    }

    // Éviter qu'un tap sur le canvas hors écran-titre/dialogue ne déclenche A
    if (!['title', 'prologue', 'dialogue', 'ending'].includes(this.mode)) {
      this.input.consumePointerQueue();
    }

    switch (this.mode) {
      case 'loading':
        this.updateLoading(dt);
        break;
      case 'title':
        this.updateTitle(nowMs);
        break;
      case 'prologue':
      case 'dialogue':
        this.updateDialogue(dt);
        break;
      case 'explore':
        this.updateExplore(dt);
        break;
      case 'pause':
        this.updatePause(nowMs);
        break;
      case 'transition':
        this.transitionTimer -= dt;
        if (this.transitionTimer <= 0) {
          const enc = this.pendingEncounter;
          this.pendingEncounter = null;
          this.mode = 'battle';
          this.battle.start(enc.enemyId, enc.theme);
        }
        break;
      case 'battle':
        this.battle.update(dt, this.input, nowMs);
        break;
      case 'ending':
        if (this.input.justPressed('confirm') || this.input.justPressed('cancel')) {
          this.audio.playConfirm();
          this.mode = 'explore';
          this.zoneBannerTimer = 2.4;
          this.saveGame();
        }
        break;
    }
  }

  getTitleOptions() {
    return this.hasSave
      ? ['Continuer', 'Nouvelle quête', 'Paramètres']
      : ['Nouvelle quête', 'Paramètres'];
  }

  updateTitle(nowMs) {
    const opts = this.getTitleOptions();
    if (this.titleIndex >= opts.length) this.titleIndex = 0;

    if (this.input.justPressed('select')) {
      this.audio.playConfirm();
      this.openPauseMenu(5, 'settings', 'title');
      return;
    }

    const dir = this.input.getMenuDirection(nowMs);
    if (dir === 'up') {
      this.titleIndex = (this.titleIndex + opts.length - 1) % opts.length;
      this.audio.playCursor();
    } else if (dir === 'down') {
      this.titleIndex = (this.titleIndex + 1) % opts.length;
      this.audio.playCursor();
    }

    if (this.input.justPressed('confirm')) {
      const choice = opts[this.titleIndex];
      if (choice === 'Paramètres') {
        this.audio.playConfirm();
        this.openPauseMenu(5, 'settings', 'title');
        return;
      }
      this.audio.playDawnChime();
      if (choice === 'Continuer') {
        this.startLoading({
          label: 'Reprise de la quête...',
          duration: 0.72,
          onDone: () => {
            this.loadGame();
            this.mode = 'explore';
          }
        });
      } else {
        this.startNewQuest();
      }
    }
  }

  updateDialogue(dt) {
    const currentText = this.dialogueQueue[this.dialogueIndex] || '';
    const totalChars = currentText.length;
    this.dialogueChars = Math.min(totalChars, this.dialogueChars + dt * 52);

    if (this.input.justPressed('confirm') || this.input.justPressed('cancel')) {
      if (this.dialogueChars < totalChars) {
        this.dialogueChars = totalChars;
      } else {
        this.audio.playConfirm();
        this.dialogueIndex += 1;
        this.dialogueChars = 0;
        if (this.dialogueIndex >= this.dialogueQueue.length) {
          const cb = this.dialogueOnFinish;
          this.dialogueOnFinish = null;
          if (cb) {
            cb();
          } else {
            this.mode = 'explore';
          }
        }
      }
    }
  }

  updateExplore(dt) {
    if (this.zoneBannerTimer > 0) {
      this.zoneBannerTimer = Math.max(0, this.zoneBannerTimer - dt);
    }

    if (this.input.justPressed('select')) {
      this.audio.playConfirm();
      this.openPauseMenu(5, 'settings', 'explore');
      return;
    }

    if (this.input.justPressed('pause')) {
      this.audio.playConfirm();
      this.openPauseMenu(0, null, 'explore');
      return;
    }

    if (this.player.moving) {
      this.player.moveProgress += dt * 4.8; // ~208 ms par case 16x16
      if (this.player.moveProgress >= 1) {
        this.player.moving = false;
        this.player.moveProgress = 0;
        this.player.px = this.player.moveToX;
        this.player.py = this.player.moveToY;
        this.player.tx = Math.round(this.player.px / TILE_SIZE);
        this.player.ty = Math.round(this.player.py / TILE_SIZE);
        this.onStepCompleted();
      } else {
        this.player.px = this.player.moveFromX + (this.player.moveToX - this.player.moveFromX) * this.player.moveProgress;
        this.player.py = this.player.moveFromY + (this.player.moveToY - this.player.moveFromY) * this.player.moveProgress;
      }
      this.updateCamera(dt);
      return;
    }

    // Interaction avec PNJ, coffre ou stèle devant le joueur
    if (this.input.justPressed('confirm')) {
      this.tryInteract();
      return;
    }

    // Déplacement case par case
    const move = this.input.getMoveVector();
    if (move) {
      this.player.dir = move.dir;
      const ntx = this.player.tx + move.dx;
      const nty = this.player.ty + move.dy;
      if (this.world.isWalkable(ntx, nty, this.state)) {
        this.player.moving = true;
        this.player.moveFromX = this.player.px;
        this.player.moveFromY = this.player.py;
        this.player.moveToX = ntx * TILE_SIZE;
        this.player.moveToY = nty * TILE_SIZE;
        this.player.moveProgress = 0;
        this.player.walkFrame = 1 - this.player.walkFrame;
        this.player.stepCounter = (this.player.stepCounter + 1) % 4;
        this.audio.playStep(this.world.isEncounterTile(ntx, nty));
      }
    }
    this.updateCamera(dt);
  }

  onStepCompleted() {
    const door = this.world.getDoorAt(this.player.tx, this.player.ty);
    if (door) {
      this.enterDoor(door);
      return;
    }

    const zone = this.world.getZoneName(this.player.tx, this.player.ty);
    if (zone !== this.currentZone) {
      this.currentZone = zone;
      this.zoneBannerTimer = 2.6;
      this.saveGame();
    }

    if (this.world.isEncounterTile(this.player.tx, this.player.ty)) {
      this.stepsInForest += 1;
      if (this.stepsInForest >= 4 && Math.random() < 0.16) {
        this.stepsInForest = 0;
        const inSanctuary = this.world.mapId === 'sanctuary_dungeon';
        const enemyId = inSanctuary
          ? 'sentinelle'
          : (Math.random() < 0.6 ? 'luciole' : 'sentinelle');
        const theme = inSanctuary ? 'sanctuary' : 'sylve';
        this.startBattleTransition(enemyId, theme);
      }
    } else {
      this.stepsInForest = 0;
    }
  }

  enterDoor(door) {
    if (!door) return;
    this.audio.playDawnChime();
    this.player.moving = false;
    this.stepsInForest = 0;
    this.startLoading({
      label: door.loadLabel || 'Chargement...',
      duration: 0.55,
      onDone: () => {
        this.world.setMap(door.targetMap);
        this.player.mapId = this.world.mapId;
        this.player.tx = door.targetTx;
        this.player.ty = door.targetTy;
        this.player.px = this.player.tx * TILE_SIZE;
        this.player.py = this.player.ty * TILE_SIZE;
        this.player.dir = door.targetDir || 'down';
        this.currentZone = this.world.getZoneName(this.player.tx, this.player.ty);
        this.zoneBannerTimer = 2.4;
        this.snapCamera();
        this.saveGame();
        this.mode = 'explore';
      }
    });
  }

  tryInteract() {
    const offsets = {
      up: [0, -1],
      down: [0, 1],
      left: [-1, 0],
      right: [1, 0]
    };
    const [dx, dy] = offsets[this.player.dir] || [0, 1];
    const target = this.world.getEntityAt(this.player.tx + dx, this.player.ty + dy, this.state);
    if (!target) return;

    if (target.type === 'door') {
      this.enterDoor(target.data);
      return;
    }

    if (target.type === 'npc' && target.data.id === 'vigile') {
      this.player.fullRestore();
      this.audio.playDawnChime();
      if (!this.state.vigileMet) {
        this.state.vigileMet = true;
        this.openDialogue([
          'Tu foules encore les dalles du Zénith, Pèlerin... Si ton souffle vacille dans la Sylve, reviens sous ces arches.',
          '[La clarté du Cloître apaise tes blessures.]'
        ], () => {
          this.saveGame();
          this.mode = 'explore';
        });
      } else {
        this.openDialogue([
          'Au-delà du Gué, le Sanctuaire du Crépuscule attend. Une éclipse n\'efface jamais l\'astre.',
          '[La clarté du Cloître apaise tes blessures.]'
        ], () => {
          this.saveGame();
          this.mode = 'explore';
        });
      }
      return;
    }

    if (target.type === 'npc' && target.data.id === 'selenea') {
      this.audio.playEnemyCast();
      this.openDialogue([
        'Tu viens chercher une flamme où même le temps dort... Montre-moi que ton pas est plus léger que le silence de l\'Éclipse.'
      ], () => {
        this.startBattleTransition('selenea', 'sanctuary');
      });
      return;
    }

    if (target.type === 'chest') {
      const chest = target.data;
      if (chest.opened) {
        this.audio.playCancel();
        this.openDialogue(['Ce coffre de pierre est désormais vide.']);
      } else {
        chest.opened = true;
        this.audio.playDawnChime();
        const pages = [];
        if (chest.weaponId) {
          this.player.unlockWeapon(chest.weaponId);
          const w = DATA.equipment.weapons[chest.weaponId];
          pages.push(`Tu découvres l'arme : ${w.name} ! (ATQ +${w.atk}, MAG +${w.mag || 0})`);
        }
        if (chest.armorId) {
          this.player.unlockArmor(chest.armorId);
          const a = DATA.equipment.armors[chest.armorId];
          pages.push(`Tu découvres l'armure : ${a.name} ! (DEF +${a.def})`);
        }
        if (chest.accessoryId) {
          this.player.unlockAccessory(chest.accessoryId);
          const acc = DATA.equipment.accessories[chest.accessoryId];
          pages.push(`Tu découvres un accessoire (${acc.type}) : ${acc.name} !`);
        }
        if (chest.itemId) {
          this.player.inventory[chest.itemId] = (this.player.inventory[chest.itemId] || 0) + (chest.qty || 1);
          const item = DATA.items[chest.itemId];
          pages.push(`Tu trouves : ${item.name} ! ${item.desc[0]} ${item.desc[1]}`);
        }
        if (chest.weaponId || chest.armorId || chest.accessoryId) {
          pages.push('[Équipe-le dans le menu FF -> Équipement !]');
        }
        this.openDialogue(pages, () => {
          this.saveGame();
          this.mode = 'explore';
        });
      }
      return;
    }

    if (target.type === 'bed') {
      this.player.fullRestore();
      this.audio.playDawnChime();
      this.openDialogue([
        '[Tu te reposes un instant dans la tiédeur du Refuge. PV et PM restaurés.]'
      ], () => {
        this.saveGame();
        this.mode = 'explore';
      });
      return;
    }

    if (target.type === 'journal') {
      this.audio.playConfirm();
      this.openDialogue([
        '« Chronique du Refuge : le Gué des Aurores mène à l\'Est vers la Sylve des Murmures et le Sanctuaire du Crépuscule. »'
      ]);
      return;
    }

    if (target.type === 'stele') {
      this.audio.playConfirm();
      this.openDialogue([
        '« Au Nord se dresse le Refuge d\'Ambre. À l\'Est, franchis le Gué des Aurores vers le Sanctuaire du Crépuscule. »'
      ]);
      return;
    }

    if (target.type === 'echo_crystal') {
      this.audio.playDawnChime();
      this.openDialogue([
        'L\'Écho de Solaria scintille doucement. Les Clairières d\'Ambre baignent à nouveau dans l\'aube.'
      ]);
    }
  }

  startBattleTransition(enemyId, theme) {
    this.audio.playEncounter();
    this.pendingEncounter = { enemyId, theme };
    this.transitionTimer = 0.55;
    this.mode = 'transition';
  }

  onBattleComplete(result) {
    if (result.victory) {
      this.state.battlesWon += 1;
      if (result.isBoss) {
        this.state.bossDefeated = true;
        this.audio.playDawnChime();
        this.openDialogue([
          '...Ainsi la clarté savait encore frayer son chemin. Prends ces échos, Pèlerin, et rends-leur leur chant.',
          '[Un premier rayon d\'aube effleure les Clairières d\'Ambre.]'
        ], () => {
          this.saveGame();
          this.mode = 'ending';
        });
        return;
      }
      this.saveGame();
      this.mode = 'explore';
      return;
    }

    // Défaite : retour en lieu sûr dans le Cloître du Zénith sans perdre l'XP
    this.world.setMap('cloister_interior');
    this.player.mapId = 'cloister_interior';
    this.player.tx = 7;
    this.player.ty = 8;
    this.player.px = this.player.tx * TILE_SIZE;
    this.player.py = this.player.ty * TILE_SIZE;
    this.player.dir = 'up';
    this.player.fullRestore();
    this.currentZone = this.world.getZoneName(this.player.tx, this.player.ty);
    this.snapCamera();
    this.saveGame();
    this.openDialogue([
      'La lueur de la Vigile te ramène au Cloître du Zénith...',
      '[La clarté du Cloître apaise tes blessures.]'
    ]);
  }

  // --- Menu complet style Final Fantasy ---
  closePauseToPrevious() {
    if (this.settingsReturnMode === 'title') {
      this.mode = 'title';
    } else {
      this.saveGame();
      this.mode = 'explore';
    }
  }

  updatePause(nowMs) {
    if (this.input.justPressed('pause') || (this.pauseSub === 'settings' && this.input.justPressed('select'))) {
      this.audio.playCancel();
      this.closePauseToPrevious();
      return;
    }

    const dir = this.input.getMenuDirection(nowMs);

    if (this.pauseSub === 'items') {
      this.updatePauseItems(dir);
      return;
    }
    if (this.pauseSub === 'magic') {
      this.updatePauseMagic(dir);
      return;
    }
    if (this.pauseSub === 'equip') {
      this.updatePauseEquip(dir);
      return;
    }
    if (this.pauseSub === 'status') {
      if (this.input.justPressed('cancel') || this.input.justPressed('confirm')) {
        this.audio.playCancel();
        this.pauseSub = null;
      }
      return;
    }
    if (this.pauseSub === 'settings') {
      this.updatePauseSettings(dir);
      return;
    }

    // Vue racine du menu FF (Paramètres tout en bas à l'index 5)
    if (dir === 'up') {
      this.pauseTab = (this.pauseTab + this.pauseCmds.length - 1) % this.pauseCmds.length;
      this.audio.playCursor();
    } else if (dir === 'down') {
      this.pauseTab = (this.pauseTab + 1) % this.pauseCmds.length;
      this.audio.playCursor();
    }

    if (this.input.justPressed('cancel')) {
      this.audio.playCancel();
      this.closePauseToPrevious();
      return;
    }

    if (this.input.justPressed('confirm')) {
      if (this.pauseTab === 0) {
        this.audio.playConfirm();
        this.pauseSub = 'items';
        this.pauseItemIndex = 0;
      } else if (this.pauseTab === 1) {
        this.audio.playConfirm();
        this.pauseSub = 'magic';
        this.pauseMagicIndex = 0;
      } else if (this.pauseTab === 2) {
        this.audio.playConfirm();
        this.pauseSub = 'equip';
        this.equipSlotIndex = 0;
        this.equipPickMode = false;
        this.equipPickIndex = 0;
      } else if (this.pauseTab === 3) {
        this.audio.playConfirm();
        this.pauseSub = 'status';
      } else if (this.pauseTab === 4) {
        this.audio.playDawnChime();
        this.startLoading({
          label: 'Gravure des Échos...',
          duration: 0.52,
          onDone: () => {
            this.saveGame();
            this.mode = 'pause';
            this.pauseNotice = 'Quête sauvegardée !';
            this.pauseNoticeTimer = 1.9;
          }
        });
      } else if (this.pauseTab === 5) {
        this.audio.playConfirm();
        this.pauseSub = 'settings';
        this.settingsIndex = 0;
      }
    }
  }

  updatePauseItems(dir) {
    const ids = ['fiole', 'larme', 'elixir'];
    if (dir === 'up') {
      this.pauseItemIndex = (this.pauseItemIndex + ids.length - 1) % ids.length;
      this.audio.playCursor();
    } else if (dir === 'down') {
      this.pauseItemIndex = (this.pauseItemIndex + 1) % ids.length;
      this.audio.playCursor();
    } else if (this.input.justPressed('cancel')) {
      this.audio.playCancel();
      this.pauseSub = null;
    } else if (this.input.justPressed('confirm')) {
      const id = ids[this.pauseItemIndex];
      const res = this.player.useItem(id);
      if (!res) {
        this.audio.playCancel();
        this.pauseNotice = 'Aucun exemplaire restant.';
        this.pauseNoticeTimer = 1.6;
      } else {
        this.audio.playSpellHeal();
        if (res.item.id === 'elixir') {
          this.pauseNotice = 'PV et PM restaurés !';
        } else if (res.item.id === 'fiole') {
          this.pauseNotice = `+${res.healedHp} PV restaurés.`;
        } else {
          this.pauseNotice = `+${res.healedMp} PM restaurés.`;
        }
        this.pauseNoticeTimer = 1.8;
        this.saveGame();
      }
    }
  }

  updatePauseMagic(dir) {
    const spells = DATA.spells;
    if (dir === 'up') {
      this.pauseMagicIndex = (this.pauseMagicIndex + spells.length - 1) % spells.length;
      this.audio.playCursor();
    } else if (dir === 'down') {
      this.pauseMagicIndex = (this.pauseMagicIndex + 1) % spells.length;
      this.audio.playCursor();
    } else if (this.input.justPressed('cancel')) {
      this.audio.playCancel();
      this.pauseSub = null;
    } else if (this.input.justPressed('confirm')) {
      const sp = spells[this.pauseMagicIndex];
      if (sp.id !== 'rosee') {
        this.audio.playCancel();
        this.pauseNotice = 'Sort réservé au combat.';
        this.pauseNoticeTimer = 1.6;
        return;
      }
      if (this.player.mp < sp.cost) {
        this.audio.playCancel();
        this.pauseNotice = 'Pas assez de PM !';
        this.pauseNoticeTimer = 1.6;
        return;
      }
      if (this.player.hp >= this.player.maxHp) {
        this.audio.playCancel();
        this.pauseNotice = 'PV déjà au maximum.';
        this.pauseNoticeTimer = 1.6;
        return;
      }
      this.player.mp -= sp.cost;
      const heal = Math.round(this.player.totalMag * 1.85 + 10);
      const before = this.player.hp;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      const gained = this.player.hp - before;
      this.audio.playSpellHeal();
      this.pauseNotice = `Rosée d'Aube : +${gained} PV.`;
      this.pauseNoticeTimer = 1.8;
      this.saveGame();
    }
  }

  getEquipListForSlot(slotIdx) {
    if (slotIdx === 0) return [...this.player.ownedWeapons];
    if (slotIdx === 1) return [...this.player.ownedArmors];
    return [...this.player.ownedAccessories, null];
  }

  updatePauseEquip(dir) {
    const list = this.getEquipListForSlot(this.equipSlotIndex);

    if (this.equipPickMode) {
      if (dir === 'up') {
        this.equipPickIndex = (this.equipPickIndex + list.length - 1) % list.length;
        this.audio.playCursor();
      } else if (dir === 'down') {
        this.equipPickIndex = (this.equipPickIndex + 1) % list.length;
        this.audio.playCursor();
      } else if (this.input.justPressed('cancel')) {
        this.audio.playCancel();
        this.equipPickMode = false;
      } else if (this.input.justPressed('confirm')) {
        const chosenId = list[this.equipPickIndex];
        if (this.equipSlotIndex === 0) {
          this.player.equipWeapon(chosenId);
          this.pauseNotice = `${this.player.equipment.weapon.name} équipée !`;
        } else if (this.equipSlotIndex === 1) {
          this.player.equipArmor(chosenId);
          this.pauseNotice = `${this.player.equipment.armor.name} équipée !`;
        } else {
          const slotNum = this.equipSlotIndex === 2 ? 1 : 2;
          this.player.equipAccessory(slotNum, chosenId);
          const eqAcc = slotNum === 1 ? this.player.equipment.accessory1 : this.player.equipment.accessory2;
          this.pauseNotice = eqAcc
            ? `${eqAcc.name} (Acc.${slotNum}) !`
            : `Accessoire ${slotNum} retiré.`;
        }
        this.audio.playDawnChime();
        this.pauseNoticeTimer = 1.8;
        this.equipPickMode = false;
        this.saveGame();
      }
      return;
    }

    if (dir === 'up') {
      this.equipSlotIndex = (this.equipSlotIndex + 3) % 4;
      this.audio.playCursor();
    } else if (dir === 'down') {
      this.equipSlotIndex = (this.equipSlotIndex + 1) % 4;
      this.audio.playCursor();
    } else if (this.input.justPressed('cancel')) {
      this.audio.playCancel();
      this.pauseSub = null;
    } else if (this.input.justPressed('confirm')) {
      this.audio.playConfirm();
      this.equipPickMode = true;
      let curId = null;
      if (this.equipSlotIndex === 0) curId = this.player.equipment.weapon.id;
      else if (this.equipSlotIndex === 1) curId = this.player.equipment.armor.id;
      else if (this.equipSlotIndex === 2) curId = this.player.equipment.accessory1 ? this.player.equipment.accessory1.id : null;
      else curId = this.player.equipment.accessory2 ? this.player.equipment.accessory2.id : null;
      const idx = list.indexOf(curId);
      this.equipPickIndex = idx >= 0 ? idx : 0;
    }
  }

  updatePauseSettings(dir) {
    const hasTitleBtn = this.settingsReturnMode !== 'title';
    const rows = hasTitleBtn ? 7 : 6;
    if (dir === 'up') {
      this.settingsIndex = (this.settingsIndex + rows - 1) % rows;
      this.audio.playCursor();
      return;
    }
    if (dir === 'down') {
      this.settingsIndex = (this.settingsIndex + 1) % rows;
      this.audio.playCursor();
      return;
    }
    if (this.input.justPressed('cancel')) {
      this.audio.playCancel();
      if (this.settingsReturnMode === 'title') {
        this.mode = 'title';
      } else {
        this.pauseSub = null;
      }
      return;
    }

    // Actions exclusives sur confirmation A/Entrée (Retour à l'écran titre & Retour)
    if (hasTitleBtn && this.settingsIndex === 5) {
      if (this.input.justPressed('confirm')) {
        this.audio.playCancel();
        this.saveGame();
        this.startLoading({
          label: 'Retour vers les astres...',
          duration: 0.48,
          onDone: () => {
            this.titleIndex = 0;
            this.mode = 'title';
          }
        });
      }
      return;
    }
    if (this.settingsIndex === (hasTitleBtn ? 6 : 5)) {
      if (this.input.justPressed('confirm')) {
        this.audio.playConfirm();
        if (this.settingsReturnMode === 'title') {
          this.mode = 'title';
        } else {
          this.pauseSub = null;
        }
      }
      return;
    }

    const step = dir === 'left' ? -1 : (dir === 'right' || this.input.justPressed('confirm') ? 1 : 0);
    if (!step) return;

    if (this.settingsIndex === 0) {
      const modes = ['auto', 'on', 'off'];
      const cur = modes.indexOf(this.settings.touchMode);
      this.settings.touchMode = modes[(cur + step + modes.length) % modes.length];
      this.input.usingGamepad = false;
      this.applySettings();
      this.saveSettings();
      this.audio.playCursor();
    } else if (this.settingsIndex === 1) {
      let pct = Math.round(this.settings.touchOpacity * 100);
      if (dir === 'left') pct = Math.max(10, pct - 10);
      else if (dir === 'right') pct = Math.min(100, pct + 10);
      else pct = pct >= 100 ? 10 : pct + 10;
      this.settings.touchOpacity = pct / 100;
      this.applySettings();
      this.saveSettings();
      this.audio.playCursor();
    } else if (this.settingsIndex === 2) {
      this.settings.muted = !this.settings.muted;
      this.applySettings();
      this.saveSettings();
      if (!this.settings.muted) this.audio.playConfirm();
    } else if (this.settingsIndex === 3) {
      this.settings.haptics = !this.settings.haptics;
      this.applySettings();
      this.saveSettings();
      this.audio.playCursor();
      if (this.settings.haptics) this.input._vibrate(14);
    } else if (this.settingsIndex === 4) {
      this.settings.loadingSpeed = this.settings.loadingSpeed === 'normal' ? 'fast' : 'normal';
      this.saveSettings();
      this.audio.playCursor();
    }
  }

  // ============================================================================
  // RENDU GLOBAL 320x240
  // ============================================================================
  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);

    if (this.mode === 'loading') {
      this.renderLoading(ctx);
      return;
    }

    if (this.mode === 'title') {
      this.renderTitle(ctx);
      return;
    }

    if (this.mode === 'battle') {
      this.battle.draw(ctx, this.elapsed);
      return;
    }

    if (this.mode === 'ending') {
      this.renderEnding(ctx);
      return;
    }

    // Exploration (et prologue / dialogue / pause / transition par-dessus la carte)
    this.renderExplore(ctx);

    if (this.mode === 'prologue' || this.mode === 'dialogue') {
      const full = this.dialogueQueue[this.dialogueIndex] || '';
      const visible = full.slice(0, Math.floor(this.dialogueChars));
      const lines = PixelFont.wrapText(visible, 286);
      UI.drawDialogueBox(ctx, lines, Math.floor(this.dialogueChars) >= full.length, this.elapsed);
    } else if (this.mode === 'pause') {
      this.renderPause(ctx);
    } else if (this.mode === 'transition') {
      const p = 1 - Math.max(0, this.transitionTimer / 0.55);
      const flash = Math.abs(Math.sin(p * Math.PI * 3));
      ctx.fillStyle = `rgba(255, 240, 175, ${(0.25 + flash * 0.7).toFixed(2)})`;
      ctx.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);
    }
  }

  renderLoading(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, NATIVE_HEIGHT);
    sky.addColorStop(0, '#040718');
    sky.addColorStop(0.6, '#0a1236');
    sky.addColorStop(1, '#18143a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);

    for (const s of this.titleStars) {
      const pulse = 0.35 + 0.65 * Math.abs(Math.sin(this.elapsed * 2 + s.phase));
      ctx.fillStyle = `rgba(220, 232, 255, ${pulse.toFixed(2)})`;
      ctx.fillRect(s.x, s.y, 1, 1);
    }

    // Pèlerin qui marche pendant le faux chargement
    const useExt = ASSETS.useExternalSheet && ASSETS.loaded;
    const walkFrame = Math.floor(this.elapsed * (useExt ? 7 : 5)) % (useExt ? 4 : 2);
    const walkX = Math.round(52 + this.loadingState.progress * 200);
    if (useExt) {
      SpriteBank.draw(ctx, `hero_right_${walkFrame}`, walkX, 64, 20, 24);
    } else {
      SpriteBank.draw(ctx, `hero_right_${walkFrame}`, walkX, 72, 16, 16);
    }

    UI.drawWindow(ctx, 22, 92, 276, 62);
    PixelFont.drawCentered(ctx, this.loadingState.label, 160, 102, '#f5d88a');
    UI.drawBar(ctx, 42, 121, 236, 7, this.loadingState.progress, '#f2cf78', '#151c48');
    const pct = Math.round(this.loadingState.progress * 100);
    PixelFont.drawCentered(ctx, `Chargement... ${pct}%`, 160, 136, '#d8e4ff');

    const tipLines = PixelFont.wrapText(this.loadingState.tip, 286);
    for (let i = 0; i < tipLines.length && i < 2; i++) {
      PixelFont.drawCentered(ctx, tipLines[i], 160, 184 + i * 12, '#99a8db');
    }
  }

  renderTitle(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, NATIVE_HEIGHT);
    sky.addColorStop(0, '#040718');
    sky.addColorStop(0.55, '#0b143b');
    sky.addColorStop(1, '#1c1840');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);

    for (const s of this.titleStars) {
      const pulse = 0.4 + 0.6 * Math.abs(Math.sin(this.elapsed * 1.6 + s.phase));
      ctx.fillStyle = s.bright
        ? `rgba(255, 244, 195, ${pulse.toFixed(2)})`
        : `rgba(190, 212, 255, ${(pulse * 0.75).toFixed(2)})`;
      ctx.fillRect(s.x, s.y, 1, 1);
    }

    const cx = 160;
    const cy = 42;
    const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46);
    halo.addColorStop(0, 'rgba(255, 232, 150, 0.48)');
    halo.addColorStop(0.5, 'rgba(220, 170, 85, 0.18)');
    halo.addColorStop(1, 'rgba(10, 15, 45, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx - 50, cy - 50, 100, 100);

    ctx.fillStyle = '#f5d88a';
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#070c26';
    ctx.beginPath();
    ctx.arc(cx + 4, cy - 2, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#070a1c';
    ctx.fillRect(0, 210, NATIVE_WIDTH, 30);
    ctx.fillRect(18, 186, 12, 26);
    ctx.fillRect(54, 192, 10, 20);
    ctx.fillRect(256, 190, 10, 22);
    ctx.fillRect(288, 184, 14, 28);

    PixelFont.drawTitleGold(ctx, 'Echoes of Solaria', 160, 68, 2);
    PixelFont.drawCentered(ctx, 'Les astres s\'effacent sous l\'Éclipse', 160, 96, '#cfd8ff');

    const opts = this.getTitleOptions();
    const boxH = 18 + opts.length * 16;
    UI.drawWindow(ctx, 84, 118, 152, boxH);
    for (let i = 0; i < opts.length; i++) {
      const y = 128 + i * 16;
      const sel = i === this.titleIndex;
      if (sel) PixelFont.drawText(ctx, '▸', 98, y, '#f5d88a');
      PixelFont.drawText(ctx, opts[i], 110, y, sel ? '#f5d88a' : '#ffffff');
    }

    if (Math.floor(this.elapsed * 2.4) % 2 === 0) {
      PixelFont.drawCentered(ctx, 'Appuyez sur A ou Entrée', 160, 126 + boxH, '#f5d88a');
    }

    PixelFont.drawCentered(ctx, 'Mobile & RG 406V  •  SELECT: Paramètres', 160, 224, '#8d9bd6');
  }

  renderExplore(ctx) {
    const cx = Math.round(this.camX);
    const cy = Math.round(this.camY);

    if (this.mode === 'prologue') {
      this.world.draw(ctx, cx, cy, this.elapsed, this.state);
      ctx.fillStyle = 'rgba(6, 8, 28, 0.56)';
      ctx.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);
      return;
    }

    this.world.draw(ctx, cx, cy, this.elapsed, this.state);

    const useExt = ASSETS.useExternalSheet && ASSETS.loaded;
    let pFrame = 0;
    if (this.player.moving) {
      if (useExt) {
        pFrame = (this.player.stepCounter % 2 === 0)
          ? (this.player.moveProgress < 0.5 ? 1 : 0)
          : (this.player.moveProgress < 0.5 ? 3 : 2);
      } else {
        pFrame = Math.floor(this.player.moveProgress * 4) % 2;
      }
    }
    const heroKey = `hero_${this.player.dir}_${pFrame}`;
    const hx = Math.round(this.player.px) - cx;
    const hy = Math.round(this.player.py) - cy;
    if (useExt) {
      SpriteBank.draw(ctx, heroKey, hx - 2, hy - 8, 20, 24);
    } else {
      SpriteBank.draw(ctx, heroKey, hx, hy, 16, 16);
    }

    this.world.drawAtmosphere(ctx, cx, cy, this.elapsed, this.state, this.player);

    if (this.mode === 'explore' && this.zoneBannerTimer > 0) {
      UI.drawZoneBanner(ctx, this.currentZone, Math.min(1, this.zoneBannerTimer));
    }

    if (this.mode === 'explore') {
      UI.drawWindow(ctx, 208, 212, 106, 22);
      PixelFont.drawText(ctx, `PV ${String(this.player.hp).padStart(2, ' ')}  PM ${String(this.player.mp).padStart(2, ' ')}`, 216, 218, '#e8eeff');
    }
  }

  formatTime(sec) {
    const total = Math.max(0, Math.floor(sec));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  formatAccessoryBonus(acc) {
    if (!acc) return '';
    const parts = [];
    if (acc.atk) parts.push(`A+${acc.atk}`);
    if (acc.def) parts.push(`D+${acc.def}`);
    if (acc.mag) parts.push(`M+${acc.mag}`);
    if (acc.hp) parts.push(`PV+${acc.hp}`);
    if (acc.mp) parts.push(`PM+${acc.mp}`);
    return parts.join(' ');
  }

  renderPause(ctx) {
    if (this.settingsReturnMode === 'title') {
      this.renderTitle(ctx);
    }
    ctx.fillStyle = 'rgba(0, 0, 14, 0.72)';
    ctx.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);

    if (this.pauseSub === 'items') {
      this.renderPauseItems(ctx);
    } else if (this.pauseSub === 'magic') {
      this.renderPauseMagic(ctx);
    } else if (this.pauseSub === 'equip') {
      this.renderPauseEquip(ctx);
    } else if (this.pauseSub === 'status') {
      this.renderPauseStatus(ctx);
    } else if (this.pauseSub === 'settings') {
      this.renderPauseSettings(ctx);
    } else {
      this.renderPauseRoot(ctx);
    }

    if (this.pauseNoticeTimer > 0 && this.pauseNotice) {
      UI.drawWindow(ctx, 44, 206, 232, 24);
      PixelFont.drawCentered(ctx, this.pauseNotice, 160, 213, '#f5d88a');
    }
  }

  renderPauseRoot(ctx) {
    // Fiche héros FF en haut à gauche
    UI.drawWindow(ctx, 6, 6, 204, 154);
    if (ASSETS.useExternalSheet && ASSETS.loaded) {
      SpriteBank.draw(ctx, 'hero_down_0', 18, 17, 20, 24);
    } else {
      SpriteBank.draw(ctx, 'battle_hero_idle', 14, 16, 28, 28);
    }
    PixelFont.drawText(ctx, this.player.name, 48, 17, '#f5d88a');
    PixelFont.drawText(ctx, `Nv.${this.player.level}`, 172, 17, '#ffffff');
    PixelFont.drawText(ctx, `XP ${this.player.xp}/${this.player.nextXp}`, 48, 30, '#d8e4ff');

    PixelFont.drawText(ctx, `PV ${String(this.player.hp).padStart(2, ' ')}/${this.player.maxHp}`, 16, 52, '#b5f8c8');
    UI.drawBar(ctx, 84, 54, 114, 5, this.player.hp / this.player.maxHp, '#5ce082');

    PixelFont.drawText(ctx, `PM ${String(this.player.mp).padStart(2, ' ')}/${this.player.maxMp}`, 16, 67, '#9be8ff');
    UI.drawBar(ctx, 84, 69, 114, 5, this.player.mp / this.player.maxMp, '#5cc8ff');

    PixelFont.drawText(ctx, `ATQ ${this.player.totalAtk}  DEF ${this.player.totalDef}  MAG ${this.player.totalMag}`, 16, 86, '#ffffff');
    ctx.fillStyle = '#5f74c8';
    ctx.fillRect(14, 100, 188, 1);
    PixelFont.drawText(ctx, `Arme : ${this.player.equipment.weapon.name}`, 16, 107, '#f5e6ba');
    PixelFont.drawText(ctx, `Arm. : ${this.player.equipment.armor.name}`, 16, 120, '#cfd8ff');
    const a1 = this.player.equipment.accessory1 ? this.player.equipment.accessory1.name : '(Vide)';
    const a2 = this.player.equipment.accessory2 ? this.player.equipment.accessory2.name : '(Vide)';
    PixelFont.drawText(ctx, `Acc1 : ${a1}`, 16, 133, '#d8e4ff');
    PixelFont.drawText(ctx, `Acc2 : ${a2}`, 16, 146, '#d8e4ff');

    // Résumé monde en bas à gauche
    UI.drawWindow(ctx, 6, 164, 204, 70);
    PixelFont.drawText(ctx, this.currentZone, 14, 173, '#9be8ff');
    PixelFont.drawText(ctx, `Temps : ${this.formatTime(this.player.playTimeSec)}  Combats : ${this.state.battlesWon}`, 14, 190, '#ffffff');
    const openedCount = this.world.chests.filter((c) => c.opened).length;
    PixelFont.drawText(ctx, `Coffres : ${openedCount}/${this.world.chests.length}`, 14, 207, '#f5d88a');
    PixelFont.drawText(ctx, this.state.bossDefeated ? 'Aube : Éveillée' : 'Éclipse active', 112, 207, this.state.bossDefeated ? '#9cffb4' : '#b7a8e8');

    // Colonne de commandes FF à droite (Paramètres tout en bas)
    UI.drawWindow(ctx, 214, 6, 100, 228);
    for (let i = 0; i < this.pauseCmds.length; i++) {
      const y = 20 + i * 30;
      const sel = i === this.pauseTab;
      if (sel) PixelFont.drawText(ctx, '▸', 222, y, '#f5d88a');
      PixelFont.drawText(ctx, this.pauseCmds[i], 232, y, sel ? '#f5d88a' : '#ffffff');
    }
    PixelFont.drawText(ctx, 'A:Ok B:Ret', 224, 216, '#8d9bd6');
  }

  renderPauseItems(ctx) {
    UI.drawWindow(ctx, 6, 6, 308, 26);
    PixelFont.drawText(ctx, 'Objets', 16, 14, '#f5d88a');
    PixelFont.drawText(ctx, `PV ${this.player.hp}/${this.player.maxHp}  PM ${this.player.mp}/${this.player.maxMp}`, 172, 14, '#b5f8c8');

    UI.drawWindow(ctx, 6, 36, 308, 126);
    const ids = ['fiole', 'larme', 'elixir'];
    const iconKeys = { fiole: 'icon_fiole', larme: 'icon_larme', elixir: 'icon_sun' };
    for (let i = 0; i < ids.length; i++) {
      const item = DATA.items[ids[i]];
      const qty = this.player.inventory[ids[i]] || 0;
      const y = 50 + i * 28;
      const sel = i === this.pauseItemIndex;
      if (sel) PixelFont.drawText(ctx, '▸', 18, y, '#f5d88a');
      SpriteBank.draw(ctx, iconKeys[ids[i]], 28, y - 4, 16, 16);
      PixelFont.drawText(ctx, item.name, 48, y, qty > 0 ? (sel ? '#f5d88a' : '#ffffff') : '#656c96');
      PixelFont.drawText(ctx, `x${qty}`, 278, y, qty > 0 ? '#9be8ff' : '#656c96');
    }

    const active = DATA.items[ids[this.pauseItemIndex]];
    UI.drawWindow(ctx, 6, 166, 308, 68);
    PixelFont.drawText(ctx, active.desc[0], 18, 177, '#f5e6ba');
    PixelFont.drawText(ctx, active.desc[1], 18, 191, '#ffffff');
    PixelFont.drawText(ctx, 'A : Utiliser   B : Retour', 18, 212, '#8d9bd6');
  }

  renderPauseMagic(ctx) {
    UI.drawWindow(ctx, 6, 6, 308, 26);
    PixelFont.drawText(ctx, 'Magie du Pèlerin', 16, 14, '#f5d88a');
    PixelFont.drawText(ctx, `PM ${this.player.mp}/${this.player.maxMp}`, 236, 14, '#9be8ff');

    UI.drawWindow(ctx, 6, 36, 308, 126);
    for (let i = 0; i < DATA.spells.length; i++) {
      const sp = DATA.spells[i];
      const y = 50 + i * 28;
      const sel = i === this.pauseMagicIndex;
      const usableHere = sp.id === 'rosee' && this.player.mp >= sp.cost;
      if (sel) PixelFont.drawText(ctx, '▸', 18, y, '#f5d88a');
      SpriteBank.draw(ctx, 'icon_sun', 28, y - 4, 16, 16);
      PixelFont.drawText(ctx, sp.name, 48, y, sel ? '#f5d88a' : (usableHere ? '#ffffff' : '#aeb9e6'));
      PixelFont.drawText(ctx, `${sp.cost} PM`, 262, y, this.player.mp >= sp.cost ? '#9be8ff' : '#656c96');
    }

    const active = DATA.spells[this.pauseMagicIndex];
    UI.drawWindow(ctx, 6, 166, 308, 68);
    PixelFont.drawText(ctx, active.desc[0], 18, 177, '#f5e6ba');
    PixelFont.drawText(ctx, active.desc[1], 18, 191, '#ffffff');
    PixelFont.drawText(ctx, active.id === 'rosee' ? 'A : Lancer Rosée d\'Aube   B : Retour' : 'Utilisable en combat   B : Retour', 18, 212, '#8d9bd6');
  }

  renderPauseEquip(ctx) {
    // 4 emplacements : Arme, Armure, Accessoire 1, Accessoire 2
    UI.drawWindow(ctx, 6, 6, 308, 64);
    const w = this.player.equipment.weapon;
    const a = this.player.equipment.armor;
    const acc1 = this.player.equipment.accessory1;
    const acc2 = this.player.equipment.accessory2;

    const slots = [
      { label: 'Arme        :', val: w.name, bonus: `ATQ+${w.atk}${w.mag ? ' MAG+' + w.mag : ''}` },
      { label: 'Armure      :', val: a.name, bonus: `DEF+${a.def}` },
      { label: 'Accessoire 1:', val: acc1 ? acc1.name : '(Vide)', bonus: this.formatAccessoryBonus(acc1) },
      { label: 'Accessoire 2:', val: acc2 ? acc2.name : '(Vide)', bonus: this.formatAccessoryBonus(acc2) }
    ];

    for (let i = 0; i < slots.length; i++) {
      const y = 13 + i * 13;
      const sel = this.equipSlotIndex === i;
      if (!this.equipPickMode && sel) PixelFont.drawText(ctx, '▸', 13, y, '#f5d88a');
      PixelFont.drawText(ctx, `${slots[i].label} ${slots[i].val}`, 22, y, sel ? '#f5d88a' : (slots[i].val === '(Vide)' ? '#7f8ab8' : '#ffffff'));
      if (slots[i].bonus) {
        const bw = PixelFont.measure(slots[i].bonus);
        PixelFont.drawText(ctx, slots[i].bonus, 306 - bw, y, '#9be8ff');
      }
    }

    // Liste d'équipement possédé à gauche (fenêtre glissante de 5 lignes)
    UI.drawWindow(ctx, 6, 73, 178, 102);
    const list = this.getEquipListForSlot(this.equipSlotIndex);
    const dict = this.equipSlotIndex === 0
      ? DATA.equipment.weapons
      : (this.equipSlotIndex === 1 ? DATA.equipment.armors : DATA.equipment.accessories);

    let equippedId = null;
    if (this.equipSlotIndex === 0) equippedId = w.id;
    else if (this.equipSlotIndex === 1) equippedId = a.id;
    else if (this.equipSlotIndex === 2) equippedId = acc1 ? acc1.id : null;
    else equippedId = acc2 ? acc2.id : null;

    const activeIdx = this.equipPickMode ? this.equipPickIndex : Math.max(0, list.indexOf(equippedId));
    const maxVis = 5;
    const scroll = Math.max(0, Math.min(Math.max(0, list.length - maxVis), activeIdx - 2));

    for (let row = 0; row < maxVis && scroll + row < list.length; row++) {
      const idx = scroll + row;
      const itemId = list[idx];
      const y = 82 + row * 17;
      const sel = this.equipPickMode && idx === this.equipPickIndex;
      if (sel) PixelFont.drawText(ctx, '▸', 13, y, '#f5d88a');

      if (itemId === null) {
        PixelFont.drawText(ctx, '— Retirer —', 22, y, sel ? '#f5d88a' : '#b8c4f0');
      } else {
        const item = dict[itemId];
        let tag = '';
        if (this.equipSlotIndex >= 2) {
          if (acc1 && acc1.id === item.id) tag = this.equipSlotIndex === 2 ? '• ' : '[1] ';
          else if (acc2 && acc2.id === item.id) tag = this.equipSlotIndex === 3 ? '• ' : '[2] ';
        } else if (item.id === equippedId) {
          tag = '• ';
        }
        PixelFont.drawText(ctx, `${tag}${item.name}`, 22, y, sel ? '#f5d88a' : '#ffffff');
      }
    }

    // Prévisualisation des stats à droite (avec simulation d'échange Acc1 <-> Acc2)
    UI.drawWindow(ctx, 188, 73, 126, 102);
    const candId = list[activeIdx];
    const cand = candId ? dict[candId] : null;

    let simW = w;
    let simA = a;
    let simAcc1 = acc1;
    let simAcc2 = acc2;
    if (this.equipSlotIndex === 0 && cand) simW = cand;
    else if (this.equipSlotIndex === 1 && cand) simA = cand;
    else if (this.equipSlotIndex === 2) {
      if (cand && simAcc2 && simAcc2.id === cand.id) simAcc2 = simAcc1;
      simAcc1 = cand;
    } else if (this.equipSlotIndex === 3) {
      if (cand && simAcc1 && simAcc1.id === cand.id) simAcc1 = simAcc2;
      simAcc2 = cand;
    }

    const nextAtk = this.player.baseAtk + (simW ? simW.atk : 0) + (simAcc1?.atk || 0) + (simAcc2?.atk || 0);
    const nextDef = this.player.baseDef + (simA ? simA.def : 0) + (simAcc1?.def || 0) + (simAcc2?.def || 0);
    const nextMag = this.player.mag + (simW?.mag || 0) + (simAcc1?.mag || 0) + (simAcc2?.mag || 0);
    const nextHp = this.player.baseMaxHp + (simAcc1?.hp || 0) + (simAcc2?.hp || 0);
    const nextMp = this.player.baseMaxMp + (simAcc1?.mp || 0) + (simAcc2?.mp || 0);

    const drawStatDiff = (label, cur, nxt, y) => {
      const col = nxt > cur ? '#7effa0' : (nxt < cur ? '#ff8c8c' : '#ffffff');
      PixelFont.drawText(ctx, `${label} ${String(cur).padStart(2, ' ')} → ${String(nxt).padStart(2, ' ')}`, 196, y, col);
    };
    PixelFont.drawText(ctx, 'Aperçu stats', 196, 81, '#9be8ff');
    drawStatDiff('ATQ', this.player.totalAtk, nextAtk, 97);
    drawStatDiff('DEF', this.player.totalDef, nextDef, 111);
    drawStatDiff('MAG', this.player.totalMag, nextMag, 125);
    drawStatDiff('PV ', this.player.maxHp, nextHp, 139);
    drawStatDiff('PM ', this.player.maxMp, nextMp, 153);

    // Description en bas
    UI.drawWindow(ctx, 6, 178, 308, 56);
    if (cand) {
      const typeLabel = cand.type ? `[${cand.type}] ` : '';
      PixelFont.drawText(ctx, `${typeLabel}${cand.desc[0]}`, 18, 186, '#f5e6ba');
      PixelFont.drawText(ctx, cand.desc[1], 18, 199, '#ffffff');
    } else {
      PixelFont.drawText(ctx, 'Libère cet emplacement d\'accessoire.', 18, 191, '#f5e6ba');
    }
    PixelFont.drawText(ctx, this.equipPickMode ? 'A : Équiper   B : Annuler' : 'A : Changer   B : Retour', 18, 216, '#8d9bd6');
  }

  renderPauseStatus(ctx) {
    UI.drawWindow(ctx, 6, 6, 308, 228);
    if (ASSETS.useExternalSheet && ASSETS.loaded) {
      SpriteBank.draw(ctx, 'hero_down_0', 22, 18, 20, 24);
    } else {
      SpriteBank.draw(ctx, 'battle_hero_idle', 18, 18, 28, 28);
    }
    PixelFont.drawText(ctx, this.player.name, 54, 18, '#f5d88a');
    PixelFont.drawText(ctx, `Niveau ${this.player.level}`, 54, 32, '#ffffff');
    PixelFont.drawText(ctx, `Temps ${this.formatTime(this.player.playTimeSec)}`, 216, 18, '#9be8ff');

    PixelFont.drawText(ctx, `PV : ${this.player.hp} / ${this.player.maxHp}`, 18, 56, '#b5f8c8');
    UI.drawBar(ctx, 136, 58, 162, 5, this.player.hp / this.player.maxHp, '#5ce082');

    PixelFont.drawText(ctx, `PM : ${this.player.mp} / ${this.player.maxMp}`, 18, 72, '#9be8ff');
    UI.drawBar(ctx, 136, 74, 162, 5, this.player.mp / this.player.maxMp, '#5cc8ff');

    PixelFont.drawText(ctx, `XP : ${this.player.xp} / ${this.player.nextXp}`, 18, 88, '#f5d88a');
    UI.drawBar(ctx, 136, 90, 162, 5, this.player.xp / this.player.nextXp, '#f2cf78');

    ctx.fillStyle = '#5f74c8';
    ctx.fillRect(16, 106, 288, 1);

    const w = this.player.equipment.weapon;
    const a = this.player.equipment.armor;
    const acc1 = this.player.equipment.accessory1;
    const acc2 = this.player.equipment.accessory2;
    const atkBonus = w.atk + (acc1?.atk || 0) + (acc2?.atk || 0);
    const defBonus = a.def + (acc1?.def || 0) + (acc2?.def || 0);

    PixelFont.drawText(ctx, `ATQ : ${this.player.totalAtk} (${this.player.baseAtk}+${atkBonus})`, 18, 114, '#ffffff');
    PixelFont.drawText(ctx, `DEF : ${this.player.totalDef} (${this.player.baseDef}+${defBonus})`, 164, 114, '#ffffff');
    PixelFont.drawText(ctx, `MAG : ${this.player.totalMag}`, 18, 129, '#ffffff');
    PixelFont.drawText(ctx, `Combats : ${this.state.battlesWon}`, 164, 129, '#cfd8ff');

    ctx.fillStyle = '#5f74c8';
    ctx.fillRect(16, 146, 288, 1);
    PixelFont.drawText(ctx, `Acc1 : ${acc1 ? acc1.name : '(Vide)'}`, 18, 154, '#f5e6ba');
    PixelFont.drawText(ctx, `Acc2 : ${acc2 ? acc2.name : '(Vide)'}`, 164, 154, '#f5e6ba');
    PixelFont.drawText(ctx, '• Éclat d\'Astre (5 PM)  • Rosée d\'Aube (6 PM)', 18, 174, '#ffffff');
    PixelFont.drawText(ctx, '• Manteau d\'Aurore (4 PM)', 18, 188, '#ffffff');
    PixelFont.drawText(ctx, 'A ou B : Retour', 18, 212, '#8d9bd6');
  }

  renderPauseSettings(ctx) {
    UI.drawWindow(ctx, 6, 6, 308, 228);
    PixelFont.drawText(ctx, 'Paramètres & Contrôles Mobile', 18, 16, '#f5d88a');
    ctx.fillStyle = '#5f74c8';
    ctx.fillRect(16, 29, 288, 1);

    const modeLabels = { auto: 'Auto', on: 'Actif', off: 'Masqué' };
    const pct = Math.round(this.settings.touchOpacity * 100);
    const hasTitleBtn = this.settingsReturnMode !== 'title';
    const items = [
      { label: 'Pad Tactile', val: `< ${modeLabels[this.settings.touchMode]} >` },
      { label: 'Opacité Pad', val: `< ${pct}% >`, bar: this.settings.touchOpacity },
      { label: 'Audio Chiptune', val: `< ${this.settings.muted ? 'Muet' : 'Actif'} >` },
      { label: 'Vibrations', val: `< ${this.settings.haptics ? 'Oui' : 'Non'} >` },
      { label: 'Chargements', val: `< ${this.settings.loadingSpeed === 'normal' ? 'Normal' : 'Rapide'} >` }
    ];
    if (hasTitleBtn) {
      items.push({ label: 'Retour à l\'écran titre', val: '', accent: true });
    }
    items.push({ label: 'Retour', val: '' });

    const stepY = hasTitleBtn ? 21 : 24;
    const startY = hasTitleBtn ? 37 : 44;

    for (let i = 0; i < items.length; i++) {
      const y = startY + i * stepY;
      const sel = i === this.settingsIndex;
      if (sel) PixelFont.drawText(ctx, '▸', 18, y, '#f5d88a');
      const col = sel ? '#f5d88a' : (items[i].accent ? '#ffd2a8' : '#ffffff');
      PixelFont.drawText(ctx, items[i].label, 30, y, col);
      if (items[i].val) {
        const vw = PixelFont.measure(items[i].val);
        PixelFont.drawText(ctx, items[i].val, 298 - vw, y, sel ? '#9be8ff' : '#d8e4ff');
      }
      if (typeof items[i].bar === 'number') {
        UI.drawBar(ctx, 146, y + 3, 76, 4, items[i].bar, '#f2cf78', '#151c48');
      }
    }

    ctx.fillStyle = '#5f74c8';
    ctx.fillRect(16, 190, 288, 1);
    PixelFont.drawText(ctx, 'Gauche/Droite : Régler l\'opacité en direct', 18, 198, '#b8c4f0');
    PixelFont.drawText(ctx, 'A : Valider   B / SELECT : Fermer', 18, 213, '#8d9bd6');
  }

  renderEnding(ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, NATIVE_HEIGHT);
    grad.addColorStop(0, '#182452');
    grad.addColorStop(0.55, '#594868');
    grad.addColorStop(1, '#d8a662');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);

    ctx.fillStyle = '#fff3bf';
    ctx.beginPath();
    ctx.arc(160, 58, 20, 0, Math.PI * 2);
    ctx.fill();

    UI.drawWindow(ctx, 24, 92, 272, 114);
    PixelFont.drawCentered(ctx, 'Les Échos de Solaria chantent à nouveau', 160, 104, '#f5d88a');
    PixelFont.drawCentered(ctx, 'L\'Éclipse s\'efface devant l\'Aube.', 160, 120, '#ffffff');
    PixelFont.drawCentered(ctx, `Niveau : ${this.player.level}  •  Combats : ${this.state.battlesWon}`, 160, 144, '#9be8ff');
    PixelFont.drawCentered(ctx, 'Merci d\'avoir veillé sur Solaria.', 160, 164, '#f5e6ba');
    if (Math.floor(this.elapsed * 2.5) % 2 === 0) {
      PixelFont.drawCentered(ctx, 'A / Entrée : Poursuivre sous l\'aube', 160, 186, '#f5d88a');
    }
  }
}

// ============================================================================
// 11. DÉMARRAGE
// ============================================================================
window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game');
  if (!canvas) return;
  const game = new Game(canvas);
  window.__ECHOES_OF_SOLARIA__ = game;
  game.startBoot();
  game.start();
});
