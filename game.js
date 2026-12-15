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
  useExternalSheet: false,
  spritesheetSrc: './spritesheet.png',
  tileSize: TILE_SIZE,
  sheetImage: null,
  loaded: false,

  // Coordonnées de découpe (x, y, w, h) dans spritesheet.png
  map: {
    // Tuiles d'environnement 16x16
    grass_amber:      { x: 0,   y: 0,  w: 16, h: 16 },
    grass_flower:     { x: 16,  y: 0,  w: 16, h: 16 },
    path_stone:       { x: 32,  y: 0,  w: 16, h: 16 },
    water_0:          { x: 48,  y: 0,  w: 16, h: 16 },
    water_1:          { x: 64,  y: 0,  w: 16, h: 16 },
    bridge:           { x: 80,  y: 0,  w: 16, h: 16 },
    forest_floor:     { x: 96,  y: 0,  w: 16, h: 16 },
    tree_whisper:     { x: 112, y: 0,  w: 16, h: 16 },
    cloister_floor:   { x: 128, y: 0,  w: 16, h: 16 },
    cloister_wall:    { x: 144, y: 0,  w: 16, h: 16 },
    cloister_arch:    { x: 160, y: 0,  w: 16, h: 16 },
    sanctuary_floor:  { x: 176, y: 0,  w: 16, h: 16 },
    sanctuary_wall:   { x: 192, y: 0,  w: 16, h: 16 },
    cliff:            { x: 208, y: 0,  w: 16, h: 16 },
    chest_closed:     { x: 224, y: 0,  w: 16, h: 16 },
    chest_open:       { x: 240, y: 0,  w: 16, h: 16 },
    stele:            { x: 256, y: 0,  w: 16, h: 16 },
    echo_crystal:     { x: 272, y: 0,  w: 16, h: 16 },

    // Sprites exploration 16x16 (Pèlerin & PNJ)
    hero_down_0:      { x: 0,   y: 16, w: 16, h: 16 },
    hero_down_1:      { x: 16,  y: 16, w: 16, h: 16 },
    hero_up_0:        { x: 32,  y: 16, w: 16, h: 16 },
    hero_up_1:        { x: 48,  y: 16, w: 16, h: 16 },
    hero_left_0:      { x: 64,  y: 16, w: 16, h: 16 },
    hero_left_1:      { x: 80,  y: 16, w: 16, h: 16 },
    hero_right_0:     { x: 96,  y: 16, w: 16, h: 16 },
    hero_right_1:     { x: 112, y: 16, w: 16, h: 16 },
    npc_vigile_0:     { x: 128, y: 16, w: 16, h: 16 },
    npc_vigile_1:     { x: 144, y: 16, w: 16, h: 16 },
    npc_selenea_0:    { x: 160, y: 16, w: 16, h: 16 },
    npc_selenea_1:    { x: 176, y: 16, w: 16, h: 16 },

    // Sprites combat vue latérale
    battle_hero_idle:   { x: 0,   y: 32, w: 28, h: 28 },
    battle_hero_attack: { x: 28,  y: 32, w: 28, h: 28 },
    battle_hero_cast:   { x: 56,  y: 32, w: 28, h: 28 },
    battle_hero_hurt:   { x: 84,  y: 32, w: 28, h: 28 },
    enemy_luciole:      { x: 112, y: 32, w: 28, h: 28 },
    enemy_sentinelle:   { x: 140, y: 32, w: 32, h: 32 },
    enemy_selenea:      { x: 172, y: 32, w: 40, h: 40 }
  },

  // Canvas hors-écran générés en repli (Fallback)
  sprites: {}
};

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

    // --- EXPLORATION : PÈLERIN DE SOLARIA (16x16, 4 directions x 2 frames) ---
    ASSETS.sprites.hero_down_0 = SpriteBank.buildHeroDown(0);
    ASSETS.sprites.hero_down_1 = SpriteBank.buildHeroDown(1);
    ASSETS.sprites.hero_up_0 = SpriteBank.buildHeroUp(0);
    ASSETS.sprites.hero_up_1 = SpriteBank.buildHeroUp(1);
    ASSETS.sprites.hero_left_0 = SpriteBank.buildHeroSide(0);
    ASSETS.sprites.hero_left_1 = SpriteBank.buildHeroSide(1);
    ASSETS.sprites.hero_right_0 = SpriteBank.flipHorizontal(ASSETS.sprites.hero_left_0);
    ASSETS.sprites.hero_right_1 = SpriteBank.flipHorizontal(ASSETS.sprites.hero_left_1);

    // --- EXPLORATION : PNJ ---
    ASSETS.sprites.npc_vigile_0 = SpriteBank.buildVigile(0);
    ASSETS.sprites.npc_vigile_1 = SpriteBank.buildVigile(1);
    ASSETS.sprites.npc_selenea_0 = SpriteBank.buildSeleneaMap(0);
    ASSETS.sprites.npc_selenea_1 = SpriteBank.buildSeleneaMap(1);

    // --- COMBAT VUE LATÉRALE ---
    ASSETS.sprites.battle_hero_idle = SpriteBank.buildBattleHero('idle');
    ASSETS.sprites.battle_hero_attack = SpriteBank.buildBattleHero('attack');
    ASSETS.sprites.battle_hero_cast = SpriteBank.buildBattleHero('cast');
    ASSETS.sprites.battle_hero_hurt = SpriteBank.buildBattleHero('hurt');
    ASSETS.sprites.enemy_luciole = SpriteBank.buildEnemyLuciole();
    ASSETS.sprites.enemy_sentinelle = SpriteBank.buildEnemySentinelle();
    ASSETS.sprites.enemy_selenea = SpriteBank.buildEnemySelenea();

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
  '&': ['.....','.##..','#..#.','.#...','.#.#.','#..#.','#..#.','.##.#','.....']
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
// 4. GESTIONNAIRE D'ENTRÉES UNIFIÉ (RG 406V Gamepad API + Clavier + Anti-rebond)
// ============================================================================
class InputManager {
  constructor(onFirstInput) {
    this.onFirstInput = onFirstInput || (() => {});
    this.keys = new Set();

    // État logique courant et précédent pour détection de front (justPressed)
    this.held = {
      up: false, down: false, left: false, right: false,
      confirm: false, cancel: false, pause: false
    };
    this.prevHeld = { ...this.held };

    // Anti-rebond directionnel de 160 ms dans les menus
    this.menuCooldownMs = 160;
    this.lastMenuDirTime = { up: 0, down: 0, left: 0, right: 0 };
    this.stickDeadzone = 0.35;

    // Clic / tap léger (utile sur écran tactile Android ou aperçu souris pour titre/dialogue)
    this.pointerConfirmQueued = false;

    this._bindEvents();
  }

  _triggerUnlock() {
    this.onFirstInput();
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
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
    });

    window.addEventListener('gamepadconnected', () => {
      this._triggerUnlock();
    });

    window.addEventListener('pointerdown', () => {
      this._triggerUnlock();
      this.pointerConfirmQueued = true;
    }, { passive: true });
  }

  _readGamepad() {
    const state = {
      up: false, down: false, left: false, right: false,
      confirm: false, cancel: false, pause: false
    };
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return state;
    }
    const pads = navigator.getGamepads();
    if (!pads) return state;

    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (!gp || !gp.connected) continue;

      const btns = gp.buttons || [];
      const axes = gp.axes || [];
      const pressed = (idx) => Boolean(btns[idx] && (btns[idx].pressed || btns[idx].value > 0.5));

      // D-Pad standard HTML5 (12: Haut, 13: Bas, 14: Gauche, 15: Droite)
      if (pressed(12)) state.up = true;
      if (pressed(13)) state.down = true;
      if (pressed(14)) state.left = true;
      if (pressed(15)) state.right = true;

      // Stick analogique gauche (axes 0 et 1, zone morte 0.35)
      if (axes.length >= 2) {
        if (axes[1] < -this.stickDeadzone) state.up = true;
        if (axes[1] > this.stickDeadzone) state.down = true;
        if (axes[0] < -this.stickDeadzone) state.left = true;
        if (axes[0] > this.stickDeadzone) state.right = true;
      }

      // Boutons RG 406V / standard :
      // 0 = Sud (A/B selon layout -> Valider), 1 = Est (Annuler), 3 = Nord, 9 = Start
      if (pressed(0)) state.confirm = true;
      if (pressed(1)) state.cancel = true;
      if (pressed(3) || pressed(9)) state.pause = true;

      // Déblocage AudioContext si n'importe quel bouton manette est pressé
      for (let b = 0; b < btns.length; b++) {
        if (pressed(b)) {
          this._triggerUnlock();
          break;
        }
      }
    }
    return state;
  }

  update() {
    this.prevHeld = { ...this.held };
    const gp = this._readGamepad();

    const hasKey = (...list) => list.some((k) => this.keys.has(k));

    this.held.up = hasKey('arrowup', 'z', 'w') || gp.up;
    this.held.down = hasKey('arrowdown', 's') || gp.down;
    this.held.left = hasKey('arrowleft', 'q', 'a') || gp.left;
    this.held.right = hasKey('arrowright', 'd') || gp.right;

    this.held.confirm = hasKey('enter', ' ') || gp.confirm;
    this.held.cancel = hasKey('escape', 'backspace', 'x') || gp.cancel;
    this.held.pause = hasKey('escape', 'm') || gp.pause;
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
    weapon: {
      name: 'Lame de Rosée',
      atk: 4,
      desc: ['Éclat du matin.', 'Fend l\'ombre.']
    },
    armor: {
      name: 'Tunique d\'Astre',
      def: 3,
      desc: ['Fil d\'argent.', 'Garde le jour.']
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
    this.maxHp = 55;
    this.hp = 55;
    this.maxMp = 22;
    this.mp = 22;
    this.baseAtk = 8;
    this.baseDef = 3;
    this.mag = 14;

    this.equipment = {
      weapon: DATA.equipment.weapon,
      armor: DATA.equipment.armor
    };

    this.inventory = {
      fiole: 3,
      larme: 1
    };

    // Position sur la carte (à l'orée du Cloître du Zénith)
    this.tx = 8;
    this.ty = 21;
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

  get totalAtk() {
    return this.baseAtk + this.equipment.weapon.atk;
  }

  get totalDef() {
    return this.baseDef + this.equipment.armor.def;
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
      this.maxHp += 13;
      this.maxMp += 6;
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
      maxHp: this.maxHp,
      hp: this.hp,
      maxMp: this.maxMp,
      mp: this.mp,
      baseAtk: this.baseAtk,
      baseDef: this.baseDef,
      mag: this.mag,
      inventory: { ...this.inventory },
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
    this.maxHp = data.maxHp ?? 55;
    this.hp = Math.min(this.maxHp, Math.max(1, data.hp ?? this.maxHp));
    this.maxMp = data.maxMp ?? 22;
    this.mp = Math.min(this.maxMp, Math.max(0, data.mp ?? this.maxMp));
    this.baseAtk = data.baseAtk ?? 8;
    this.baseDef = data.baseDef ?? 3;
    this.mag = data.mag ?? 14;
    this.inventory = {
      fiole: data.inventory?.fiole ?? 3,
      larme: data.inventory?.larme ?? 1
    };
    this.tx = data.tx ?? 8;
    this.ty = data.ty ?? 21;
    this.px = this.tx * TILE_SIZE;
    this.py = this.ty * TILE_SIZE;
    this.dir = data.dir || 'down';
    this.moving = false;
  }
}

// ============================================================================
// 7. CARTE DU MONDE DE SOLARIA (Grille 16x16px, 36x28 tuiles)
// ============================================================================
/**
 * Légende de la grille :
 * '#' : Falaise (bloquant)
 * '.' : Les Clairières d'Ambre (herbe dorée/verte)
 * ',' : Clairières fleuries
 * 'p' : Chemin de pierre
 * 'w' : Le Gué des Aurores (eau nacrée infranchissable)
 * 'b' : Pont de pierre du Gué des Aurores
 * 'f' : La Sylve des Murmures (sol forestier, combats aléatoires)
 * 'T' : Arbre murmurant (bloquant)
 * 'c' : Dalles du Cloître du Zénith (zone sûre)
 * 'C' : Mur du Cloître (bloquant)
 * 'a' : Arche du Cloître (passage)
 * 's' : Dalles du Sanctuaire du Crépuscule
 * 'S' : Mur du Sanctuaire (bloquant)
 * 'L' : Stèle d'orientation (interaction)
 */
const WORLD_LAYOUT = [
  '####################wSSSSSSSSSSSSSS#',
  '#,,,,....pp..,,,,,,wwSssssssssssssS#',
  '#...,,,..pp....,,,,wwSssSssssssSssS#',
  '#..,.....pp..,,,,..wwSssssssssssssS#',
  '#.....,,,pppppp....wwSssSssssssSssS#',
  '#..,,,,......pp....wwSssssssssssssS#',
  '#.....,,,....pp....wwSsssSssssSsssS#',
  '#..,,,.......pp....wwSssssssssssssS#',
  '#.....,,,,,..pp...wwwSssSSssssSSssS#',
  '#..,,,,,.....pp..wwwwSsssssSSsssssS#',
  '#.....,,,....pp..wwwwwwwwbbwwwwwwww#',
  '#..,,,.......pp..wwwwwwwwbbwwwwwwww#',
  '#.....,,,,...ppppppppp...pp..TTTTTT#',
  '#..,,,,,.........pp......pp.TTffffT#',
  '#.....,,,,,..L...pp..TT..pp.TfffffT#',
  '#..,,,,,.........pp..TffffpppfffffT#',
  '#....CCCCCCCCaCCCCC..TffffffffffffT#',
  '#....CccccccccccccC..TTfffffTTffffT#',
  '#....CccccccccccccC...TfffffffffffT#',
  '#....CccccccccccccC..TTffffTTTffffT#',
  '#..,.CccccccccccccppppfffffTffffffT#',
  '#....CccccccccccccppppfffffTffffffT#',
  '#....CccccccccccccC..TffffffffffffT#',
  '#....CccccccccccccC..TTffffTTfffffT#',
  '#....CCCCCCCCCCCCCC...TffffffTffffT#',
  '#..,,,,........,,,....TTfffffffffTT#',
  '#....,,,,,..,,,,,......TTTTTTTTTTTT#',
  '####################################'
];

class WorldMap {
  constructor() {
    this.cols = WORLD_LAYOUT[0].length;
    this.rows = WORLD_LAYOUT.length;
    this.grid = WORLD_LAYOUT.map((row) => row.split(''));

    // Objets interactifs sur la carte
    this.npcs = [
      {
        id: 'vigile',
        name: 'Vigile d\'Aube',
        tx: 7,
        ty: 18,
        spritePrefix: 'npc_vigile'
      },
      {
        id: 'selenea',
        name: 'Sélénéa, Soupir d\'Éclipse',
        tx: 28,
        ty: 4,
        spritePrefix: 'npc_selenea'
      }
    ];

    this.chests = [
      {
        id: 'cloister_ether',
        tx: 5,
        ty: 22,
        itemId: 'larme',
        qty: 1,
        opened: false
      },
      {
        id: 'sylve_fiole',
        tx: 32,
        ty: 23,
        itemId: 'fiole',
        qty: 1,
        opened: false
      }
    ];

    // Particules poétiques flottantes
    this.motes = [];
    for (let i = 0; i < 36; i++) {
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
    return ch === '#' || ch === 'w' || ch === 'T' || ch === 'C' || ch === 'S' || ch === 'L';
  }

  getEntityAt(tx, ty, state) {
    for (const npc of this.npcs) {
      if (npc.id === 'selenea' && state.bossDefeated) continue;
      if (npc.tx === tx && npc.ty === ty) return { type: 'npc', data: npc };
    }
    for (const chest of this.chests) {
      if (chest.tx === tx && chest.ty === ty) return { type: 'chest', data: chest };
    }
    if (this.getTile(tx, ty) === 'L') {
      return { type: 'stele' };
    }
    if (state.bossDefeated && tx === 28 && ty === 4) {
      return { type: 'echo_crystal' };
    }
    return null;
  }

  isWalkable(tx, ty, state) {
    const tile = this.getTile(tx, ty);
    if (this.isSolidTile(tile)) return false;
    if (this.getEntityAt(tx, ty, state)) return false;
    return true;
  }

  getZoneName(tx, ty) {
    const ch = this.getTile(tx, ty);
    if (ch === 'c' || ch === 'a') return 'Le Cloître du Zénith';
    if (ch === 'b' || (tx >= 23 && tx <= 28 && ty >= 9 && ty <= 12)) return 'Le Gué des Aurores';
    if (ch === 's') return 'Le Sanctuaire du Crépuscule';
    if (ch === 'f' || (tx >= 20 && ty >= 13)) return 'La Sylve des Murmures';
    return 'Les Clairières d\'Ambre';
  }

  isEncounterTile(tx, ty) {
    return this.getTile(tx, ty) === 'f';
  }

  draw(ctx, camX, camY, timeSec, state) {
    const startCol = Math.max(0, Math.floor(camX / TILE_SIZE));
    const endCol = Math.min(this.cols - 1, Math.ceil((camX + NATIVE_WIDTH) / TILE_SIZE));
    const startRow = Math.max(0, Math.floor(camY / TILE_SIZE));
    const endRow = Math.min(this.rows - 1, Math.ceil((camY + NATIVE_HEIGHT) / TILE_SIZE));

    const waterFrame = Math.floor(timeSec * 2) % 2;

    for (let ty = startRow; ty <= endRow; ty++) {
      for (let tx = startCol; tx <= endCol; tx++) {
        const ch = this.grid[ty][tx];
        const dx = tx * TILE_SIZE - camX;
        const dy = ty * TILE_SIZE - camY;
        let key = 'grass_amber';
        if (ch === ',') key = 'grass_flower';
        else if (ch === 'p') key = 'path_stone';
        else if (ch === 'w') key = waterFrame === 0 ? 'water_0' : 'water_1';
        else if (ch === 'b') key = 'bridge';
        else if (ch === 'f') key = 'forest_floor';
        else if (ch === 'T') {
          SpriteBank.draw(ctx, 'forest_floor', dx, dy);
          key = 'tree_whisper';
        }
        else if (ch === 'c') key = 'cloister_floor';
        else if (ch === 'C') key = 'cloister_wall';
        else if (ch === 'a') key = 'cloister_arch';
        else if (ch === 's') key = 'sanctuary_floor';
        else if (ch === 'S') key = 'sanctuary_wall';
        else if (ch === '#') key = 'cliff';
        else if (ch === 'L') {
          SpriteBank.draw(ctx, 'grass_amber', dx, dy);
          key = 'stele';
        }
        SpriteBank.draw(ctx, key, dx, dy);
      }
    }

    // Coffres
    for (const chest of this.chests) {
      const dx = chest.tx * TILE_SIZE - camX;
      const dy = chest.ty * TILE_SIZE - camY;
      SpriteBank.draw(ctx, chest.opened ? 'chest_open' : 'chest_closed', dx, dy);
    }

    // Cristal d'écho après victoire sur Sélénéa
    if (state.bossDefeated) {
      const dx = 28 * TILE_SIZE - camX;
      const dy = 4 * TILE_SIZE - camY + Math.round(Math.sin(timeSec * 3) * 1);
      SpriteBank.draw(ctx, 'echo_crystal', dx, dy);
    }

    // PNJ
    const npcFrame = Math.floor(timeSec * 1.8) % 2;
    for (const npc of this.npcs) {
      if (npc.id === 'selenea' && state.bossDefeated) continue;
      const dx = npc.tx * TILE_SIZE - camX;
      const dy = npc.ty * TILE_SIZE - camY;
      SpriteBank.draw(ctx, `${npc.spritePrefix}_${npcFrame}`, dx, dy);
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

    // Voile crépusculaire avant victoire, ou clarté dorée d'aube après victoire
    const inSanctuary = this.getTile(player.tx, player.ty) === 's';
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
    return [
      {
        kind: 'item',
        id: 'fiole',
        name: DATA.items.fiole.name,
        rightLabel: `x${this.player.inventory.fiole || 0}`,
        enabled: (this.player.inventory.fiole || 0) > 0,
        desc: DATA.items.fiole.desc
      },
      {
        kind: 'item',
        id: 'larme',
        name: DATA.items.larme.name,
        rightLabel: `x${this.player.inventory.larme || 0}`,
        enabled: (this.player.inventory.larme || 0) > 0,
        desc: DATA.items.larme.desc
      }
    ];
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
        this.heroPose = 'idle';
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
    this.heroOffsetX = -16;
    this.enemyFlash = 0.35;
    this.effect = { type: 'slash', timer: 0.35, duration: 0.35 };
    this.audio.playSword();
    this.addFloating(`${dmg}`, 74, 86, crit ? '#fff29c' : '#ffffff');
    this.setLog(crit
      ? `Coup lumineux ! ${this.enemy.name} perd ${dmg} PV.`
      : `Lame de Rosée frappe : ${dmg} dégâts !`);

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
      const dmg = Math.max(12, Math.round(this.player.mag * 1.68 + Math.random() * 5));
      this.enemy.hp = Math.max(0, this.enemy.hp - dmg);
      this.enemyFlash = 0.4;
      this.effect = { type: 'solar', timer: 0.45, duration: 0.45 };
      this.audio.playSpellLight();
      this.addFloating(`${dmg}`, 74, 84, '#ffe98a');
      this.setLog(`Éclat d'Astre ! ${dmg} dégâts lumineux.`);
    } else if (spell.id === 'rosee') {
      const heal = Math.round(this.player.mag * 1.85 + 10);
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
    this.heroPose = 'hurt';
    this.heroFlash = 0.35;
    this.addFloating(`${dmg}`, 248, 102, '#ff9c9c');
    this.setLog(`${msg} -${dmg} PV.`);

    this.nextAction = () => {
      if (this.player.hp <= 0) {
        this.phase = 'defeat';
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
    this.timer = 0.45;
    this.audio.playVictory();
    const leveled = this.player.gainXp(this.enemy.xp);
    if (leveled) {
      setTimeout(() => this.audio.playLevelUp(), 420);
      this.setLog(`Victoire ! +${this.enemy.xp} XP. Niveau ${this.player.level} !`);
    } else {
      this.setLog(`Victoire ! +${this.enemy.xp} XP gagnés.`);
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

    // 2. Ennemi à gauche (disparaît si vaincu)
    if (this.phase !== 'victory') {
      const r = ASSETS.map[this.enemy.sprite];
      const ew = r ? r.w : 32;
      const eh = r ? r.h : 32;
      const ex = Math.round(72 - ew / 2 + this.enemyOffsetX);
      const ey = Math.round(136 - eh + (this.enemy.isBoss ? Math.sin(timeSec * 2.5) * 2 : 0));

      const blink = this.enemyFlash > 0 && Math.floor(this.enemyFlash * 24) % 2 === 0;
      if (!blink) {
        SpriteBank.draw(ctx, this.enemy.sprite, ex, ey, ew, eh);
      }

      // Nom & jauge de PV ennemie discrète au-dessus du sprite
      const nameW = PixelFont.measure(this.enemy.name);
      const nameX = Math.max(8, Math.round(72 - nameW / 2));
      const barW = Math.max(48, Math.min(92, Math.round(nameW * 0.55)));
      PixelFont.drawText(ctx, this.enemy.name, nameX, Math.max(38, ey - 17), '#f5e2a8');
      UI.drawBar(ctx, 72 - Math.round(barW / 2), Math.max(48, ey - 6), barW, 3, this.enemy.hp / this.enemy.maxHp, '#e86868');
    }

    // 3. Pèlerin de Solaria à droite
    const heroBlink = this.heroFlash > 0 && Math.floor(this.heroFlash * 24) % 2 === 0;
    if (!heroBlink) {
      const spriteKey = `battle_hero_${this.heroPose}`;
      SpriteBank.draw(ctx, spriteKey, 236 + this.heroOffsetX, 110, 28, 28);
    }

    // Aura du Manteau d'Aurore si actif
    if (this.shieldTurns > 0) {
      ctx.strokeStyle = `rgba(155, 232, 255, ${(0.45 + 0.25 * Math.sin(timeSec * 6)).toFixed(2)})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(234 + this.heroOffsetX, 108, 32, 32);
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

    this.mode = 'title'; // title | prologue | explore | dialogue | pause | transition | battle | ending
    this.prevTime = performance.now();
    this.elapsed = 0;

    // État persistant de progression
    this.state = {
      vigileMet: false,
      bossDefeated: false,
      battlesWon: 0
    };

    // Écran-titre
    this.hasSave = Boolean(this.peekSave());
    this.titleIndex = 0; // 0: Continuer (si save) ou Commencer
    this.titleStars = Array.from({ length: 48 }, () => ({
      x: Math.floor(Math.random() * NATIVE_WIDTH),
      y: Math.floor(Math.random() * NATIVE_HEIGHT),
      phase: Math.random() * Math.PI * 2,
      bright: Math.random() > 0.5
    }));

    // Prologue & dialogues
    this.dialogueQueue = [];
    this.dialogueIndex = 0;
    this.dialogueChars = 0;
    this.dialogueOnFinish = null;

    // Transition combat
    this.transitionTimer = 0;
    this.pendingEncounter = null;

    // Zone banner & toast d'exploration
    this.currentZone = '';
    this.zoneBannerTimer = 0;
    this.stepsInForest = 0;

    // Menu Pause
    this.pauseTab = 0; // 0: Statut, 1: Équipement, 2: Sac, 3: Son, 4: Sauver, 5: Titre
    this.pauseBagIndex = 0;
    this.pauseInSubBag = false;
    this.pauseNotice = '';
    this.pauseNoticeTimer = 0;

    // Caméra
    this.camX = 0;
    this.camY = 0;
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
        version: 1,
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
    this.state = {
      vigileMet: Boolean(data.state?.vigileMet),
      bossDefeated: Boolean(data.state?.bossDefeated),
      battlesWon: data.state?.battlesWon ?? 0
    };
    if (Array.isArray(data.chests)) {
      for (const saved of data.chests) {
        const chest = this.world.chests.find((c) => c.id === saved.id);
        if (chest) chest.opened = Boolean(saved.opened);
      }
    }
    this.audio.muted = Boolean(data.muted);
    this.currentZone = this.world.getZoneName(this.player.tx, this.player.ty);
    this.zoneBannerTimer = 2.4;
    this.snapCamera();
    return true;
  }

  startNewQuest() {
    this.player.reset();
    this.state = {
      vigileMet: false,
      bossDefeated: false,
      battlesWon: 0
    };
    for (const c of this.world.chests) c.opened = false;
    this.stepsInForest = 0;
    this.currentZone = this.world.getZoneName(this.player.tx, this.player.ty);
    this.snapCamera();
    this.openDialogue(DATA.prologue, () => {
      this.mode = 'explore';
      this.zoneBannerTimer = 2.8;
      this.audio.playDawnChime();
      this.saveGame();
    }, 'prologue');
  }

  openDialogue(pages, onFinish = null, mode = 'dialogue') {
    this.dialogueQueue = Array.isArray(pages) ? pages : [pages];
    this.dialogueIndex = 0;
    this.dialogueChars = 0;
    this.dialogueOnFinish = onFinish;
    this.mode = mode;
  }

  snapCamera() {
    const targetX = this.player.px + TILE_SIZE / 2 - NATIVE_WIDTH / 2;
    const targetY = this.player.py + TILE_SIZE / 2 - NATIVE_HEIGHT / 2;
    this.camX = Math.max(0, Math.min(this.world.cols * TILE_SIZE - NATIVE_WIDTH, targetX));
    this.camY = Math.max(0, Math.min(this.world.rows * TILE_SIZE - NATIVE_HEIGHT, targetY));
  }

  updateCamera(dt) {
    const targetX = this.player.px + TILE_SIZE / 2 - NATIVE_WIDTH / 2;
    const targetY = this.player.py + TILE_SIZE / 2 - NATIVE_HEIGHT / 2;
    const maxX = this.world.cols * TILE_SIZE - NATIVE_WIDTH;
    const maxY = this.world.rows * TILE_SIZE - NATIVE_HEIGHT;
    const cx = Math.max(0, Math.min(maxX, targetX));
    const cy = Math.max(0, Math.min(maxY, targetY));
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

    switch (this.mode) {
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
          this.mode = 'battle';
          this.battle.start(this.pendingEncounter.enemyId, this.pendingEncounter.theme);
          this.pendingEncounter = null;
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

  updateTitle(nowMs) {
    if (this.hasSave) {
      const dir = this.input.getMenuDirection(nowMs);
      if (dir === 'up' || dir === 'down') {
        this.titleIndex = 1 - this.titleIndex;
        this.audio.playCursor();
      }
    }
    if (this.input.justPressed('confirm')) {
      this.audio.playDawnChime();
      if (this.hasSave && this.titleIndex === 0) {
        this.loadGame();
        this.mode = 'explore';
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

    if (this.input.justPressed('pause')) {
      this.input.consumePointerQueue();
      this.audio.playConfirm();
      this.pauseTab = 0;
      this.pauseInSubBag = false;
      this.pauseNotice = '';
      this.mode = 'pause';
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
        this.audio.playStep(this.world.isEncounterTile(ntx, nty));
      }
    }
    this.updateCamera(dt);
  }

  onStepCompleted() {
    const zone = this.world.getZoneName(this.player.tx, this.player.ty);
    if (zone !== this.currentZone) {
      this.currentZone = zone;
      this.zoneBannerTimer = 2.6;
      this.saveGame();
    }

    if (this.world.isEncounterTile(this.player.tx, this.player.ty)) {
      this.stepsInForest += 1;
      // Combat aléatoire dans la Sylve des Murmures (à partir du 4e pas)
      if (this.stepsInForest >= 4 && Math.random() < 0.16) {
        this.stepsInForest = 0;
        const enemyId = Math.random() < 0.6 ? 'luciole' : 'sentinelle';
        this.startBattleTransition(enemyId, 'sylve');
      }
    } else {
      this.stepsInForest = 0;
    }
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
        this.player.inventory[chest.itemId] = (this.player.inventory[chest.itemId] || 0) + chest.qty;
        this.audio.playDawnChime();
        const item = DATA.items[chest.itemId];
        this.openDialogue([
          `Tu découvres une ${item.name} !`,
          `${item.desc[0]} ${item.desc[1]}`
        ], () => {
          this.saveGame();
          this.mode = 'explore';
        });
      }
      return;
    }

    if (target.type === 'stele') {
      this.audio.playConfirm();
      this.openDialogue([
        '« Vers l\'Est s\'étend la Sylve des Murmures. Au Nord-Est, franchis le Gué des Aurores vers le Sanctuaire du Crépuscule. »'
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
    this.transitionTimer = 0.65;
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

    // Défaite : retour en lieu sûr au Cloître du Zénith sans perdre l'XP
    this.player.tx = 8;
    this.player.ty = 21;
    this.player.px = this.player.tx * TILE_SIZE;
    this.player.py = this.player.ty * TILE_SIZE;
    this.player.dir = 'down';
    this.player.fullRestore();
    this.currentZone = this.world.getZoneName(this.player.tx, this.player.ty);
    this.snapCamera();
    this.saveGame();
    this.openDialogue([
      'La lueur de la Vigile te ramène au Cloître du Zénith...',
      '[La clarté du Cloître apaise tes blessures.]'
    ]);
  }

  // --- Menu Pause ---
  updatePause(nowMs) {
    if (this.input.justPressed('pause')) {
      this.audio.playCancel();
      this.saveGame();
      this.mode = 'explore';
      return;
    }

    const dir = this.input.getMenuDirection(nowMs);

    if (this.pauseInSubBag) {
      if (dir === 'up' || dir === 'down') {
        this.pauseBagIndex = 1 - this.pauseBagIndex;
        this.audio.playCursor();
      } else if (this.input.justPressed('cancel')) {
        this.audio.playCancel();
        this.pauseInSubBag = false;
      } else if (this.input.justPressed('confirm')) {
        const itemId = this.pauseBagIndex === 0 ? 'fiole' : 'larme';
        const res = this.player.useItem(itemId);
        if (!res) {
          this.audio.playCancel();
          this.pauseNotice = 'Aucun exemplaire restant.';
          this.pauseNoticeTimer = 1.6;
        } else {
          this.audio.playSpellHeal();
          this.pauseNotice = res.item.id === 'fiole'
            ? `+${res.healedHp} PV restaurés.`
            : `+${res.healedMp} PM restaurés.`;
          this.pauseNoticeTimer = 1.8;
          this.saveGame();
        }
      }
      return;
    }

    if (dir === 'up') {
      this.pauseTab = (this.pauseTab + 5) % 6;
      this.audio.playCursor();
    } else if (dir === 'down') {
      this.pauseTab = (this.pauseTab + 1) % 6;
      this.audio.playCursor();
    }

    if (this.input.justPressed('cancel')) {
      this.audio.playCancel();
      this.saveGame();
      this.mode = 'explore';
      return;
    }

    if (this.input.justPressed('confirm')) {
      if (this.pauseTab === 2) {
        this.audio.playConfirm();
        this.pauseInSubBag = true;
        this.pauseBagIndex = 0;
      } else if (this.pauseTab === 3) {
        const muted = this.audio.toggleMute();
        if (!muted) this.audio.playConfirm();
        this.pauseNotice = muted ? 'Audio coupé.' : 'Audio activé.';
        this.pauseNoticeTimer = 1.5;
        this.saveGame();
      } else if (this.pauseTab === 4) {
        this.audio.playDawnChime();
        this.saveGame();
        this.pauseNotice = 'Quête sauvegardée !';
        this.pauseNoticeTimer = 1.8;
      } else if (this.pauseTab === 5) {
        this.audio.playCancel();
        this.saveGame();
        this.titleIndex = 0;
        this.mode = 'title';
      } else {
        this.audio.playConfirm();
      }
    }
  }

  // ============================================================================
  // RENDU GLOBAL 320x240
  // ============================================================================
  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);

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
      const p = 1 - Math.max(0, this.transitionTimer / 0.65);
      const flash = Math.abs(Math.sin(p * Math.PI * 3));
      ctx.fillStyle = `rgba(255, 240, 175, ${(0.25 + flash * 0.7).toFixed(2)})`;
      ctx.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);
    }
  }

  renderTitle(ctx) {
    // Ciel étoilé crépusculaire bleu nuit profond
    const sky = ctx.createLinearGradient(0, 0, 0, NATIVE_HEIGHT);
    sky.addColorStop(0, '#040718');
    sky.addColorStop(0.55, '#0b143b');
    sky.addColorStop(1, '#1c1840');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);

    // Étoiles scintillantes
    for (const s of this.titleStars) {
      const pulse = 0.4 + 0.6 * Math.abs(Math.sin(this.elapsed * 1.6 + s.phase));
      ctx.fillStyle = s.bright
        ? `rgba(255, 244, 195, ${pulse.toFixed(2)})`
        : `rgba(190, 212, 255, ${(pulse * 0.75).toFixed(2)})`;
      ctx.fillRect(s.x, s.y, 1, 1);
    }

    // Halo solaire / éclipse dorée centré au-dessus du titre
    const cx = 160;
    const cy = 44;
    const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, 48);
    halo.addColorStop(0, 'rgba(255, 232, 150, 0.48)');
    halo.addColorStop(0.5, 'rgba(220, 170, 85, 0.18)');
    halo.addColorStop(1, 'rgba(10, 15, 45, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx - 52, cy - 52, 104, 104);

    ctx.fillStyle = '#f5d88a';
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#070c26';
    ctx.beginPath();
    ctx.arc(cx + 4, cy - 2, 12, 0, Math.PI * 2);
    ctx.fill();

    // Silhouette d'arches anciennes au bas du ciel
    ctx.fillStyle = '#070a1c';
    ctx.fillRect(0, 210, NATIVE_WIDTH, 30);
    ctx.fillRect(18, 186, 12, 26);
    ctx.fillRect(54, 192, 10, 20);
    ctx.fillRect(256, 190, 10, 22);
    ctx.fillRect(288, 184, 14, 28);

    // Titre en lettres dorées pâles
    PixelFont.drawTitleGold(ctx, 'Echoes of Solaria', 160, 72, 2);
    PixelFont.drawCentered(ctx, 'Les astres s\'effacent sous l\'Éclipse', 160, 102, '#cfd8ff');

    if (this.hasSave) {
      UI.drawWindow(ctx, 88, 126, 144, 52);
      const opts = ['Continuer', 'Nouvelle quête'];
      for (let i = 0; i < opts.length; i++) {
        const y = 138 + i * 16;
        const sel = i === this.titleIndex;
        if (sel) PixelFont.drawText(ctx, '▸', 102, y, '#f5d88a');
        PixelFont.drawText(ctx, opts[i], 114, y, sel ? '#f5d88a' : '#ffffff');
      }
      if (Math.floor(this.elapsed * 2.4) % 2 === 0) {
        PixelFont.drawCentered(ctx, 'Appuyez sur A ou Entrée', 160, 190, '#f5d88a');
      }
    } else if (Math.floor(this.elapsed * 2.4) % 2 === 0) {
      PixelFont.drawCentered(ctx, 'Appuyez sur A ou Entrée', 160, 152, '#f5d88a');
    }

    PixelFont.drawCentered(ctx, 'RG 406V 4:3  •  Clavier & Manette', 160, 224, '#8d9bd6');
  }

  renderExplore(ctx) {
    const cx = Math.round(this.camX);
    const cy = Math.round(this.camY);

    if (this.mode === 'prologue') {
      // Fond étoilé doux pendant les 4 phrases d'ouverture au-dessus du Cloître
      this.world.draw(ctx, cx, cy, this.elapsed, this.state);
      ctx.fillStyle = 'rgba(6, 8, 28, 0.56)';
      ctx.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);
      return;
    }

    this.world.draw(ctx, cx, cy, this.elapsed, this.state);

    // Dessin du Pèlerin
    const pFrame = this.player.moving ? (Math.floor(this.player.moveProgress * 4) % 2) : 0;
    const heroKey = `hero_${this.player.dir}_${pFrame}`;
    SpriteBank.draw(ctx, heroKey, Math.round(this.player.px) - cx, Math.round(this.player.py) - cy, 16, 16);

    this.world.drawAtmosphere(ctx, cx, cy, this.elapsed, this.state, this.player);

    // Bannière de zone temporaire
    if (this.mode === 'explore' && this.zoneBannerTimer > 0) {
      UI.drawZoneBanner(ctx, this.currentZone, Math.min(1, this.zoneBannerTimer));
    }

    // Discret bandeau PV/PM en bas à droite pendant l'exploration
    if (this.mode === 'explore') {
      UI.drawWindow(ctx, 208, 212, 106, 22);
      PixelFont.drawText(ctx, `PV ${String(this.player.hp).padStart(2, ' ')}  PM ${String(this.player.mp).padStart(2, ' ')}`, 216, 218, '#e8eeff');
    }
  }

  renderPause(ctx) {
    ctx.fillStyle = 'rgba(0, 0, 12, 0.55)';
    ctx.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);

    // Colonne gauche : Menu & Résumé
    UI.drawWindow(ctx, 8, 8, 96, 118);
    const tabs = [
      'Statut',
      'Équipement',
      'Sac',
      this.audio.muted ? 'Son: Muet' : 'Son: Actif',
      'Sauver',
      'Titre'
    ];
    for (let i = 0; i < tabs.length; i++) {
      const y = 17 + i * 17;
      const sel = i === this.pauseTab && !this.pauseInSubBag;
      if (sel) PixelFont.drawText(ctx, '▸', 15, y, '#f5d88a');
      PixelFont.drawText(ctx, tabs[i], 24, y, sel ? '#f5d88a' : '#ffffff');
    }

    // Résumé zone & contrôles en bas à gauche
    UI.drawWindow(ctx, 8, 130, 96, 102);
    PixelFont.drawText(ctx, 'Zone :', 15, 137, '#9be8ff');
    const zLines = PixelFont.wrapText(this.currentZone, 84);
    for (let i = 0; i < zLines.length && i < 3; i++) {
      PixelFont.drawText(ctx, zLines[i], 15, 148 + i * 10, '#ffffff');
    }
    PixelFont.drawText(ctx, `Combats: ${this.state.battlesWon}`, 15, 182, '#cfd8ff');
    PixelFont.drawText(ctx, this.state.bossDefeated ? 'Aube : Éveillée' : 'Éclipse active', 15, 195, this.state.bossDefeated ? '#f5d88a' : '#b7a8e8');
    PixelFont.drawText(ctx, 'B / Start:Ret', 15, 214, '#8d9bd6');

    // Panneau droit principal
    UI.drawWindow(ctx, 108, 8, 204, 224);

    if (this.pauseTab === 0 || this.pauseTab >= 3) {
      SpriteBank.draw(ctx, 'battle_hero_idle', 118, 18, 28, 28);
      PixelFont.drawText(ctx, this.player.name, 152, 20, '#f5d88a');
      PixelFont.drawText(ctx, `Niveau ${this.player.level}`, 152, 33, '#ffffff');

      PixelFont.drawText(ctx, `PV : ${this.player.hp} / ${this.player.maxHp}`, 120, 56, '#b5f8c8');
      UI.drawBar(ctx, 120, 68, 178, 5, this.player.hp / this.player.maxHp, '#5ce082');

      PixelFont.drawText(ctx, `PM : ${this.player.mp} / ${this.player.maxMp}`, 120, 80, '#9be8ff');
      UI.drawBar(ctx, 120, 92, 178, 5, this.player.mp / this.player.maxMp, '#5cc8ff');

      PixelFont.drawText(ctx, `ATQ : ${this.player.totalAtk}`, 120, 108, '#ffffff');
      PixelFont.drawText(ctx, `DEF : ${this.player.totalDef}`, 214, 108, '#ffffff');
      PixelFont.drawText(ctx, `MAG : ${this.player.mag}`, 120, 122, '#ffffff');
      PixelFont.drawText(ctx, `XP  : ${this.player.xp}/${this.player.nextXp}`, 120, 136, '#f5d88a');

      ctx.fillStyle = '#5f74c8';
      ctx.fillRect(118, 154, 184, 1);
      PixelFont.drawText(ctx, 'Sorts appris :', 118, 162, '#9be8ff');
      PixelFont.drawText(ctx, '• Éclat d\'Astre (5 PM)', 118, 176, '#ffffff');
      PixelFont.drawText(ctx, '• Rosée d\'Aube  (6 PM)', 118, 189, '#ffffff');
      PixelFont.drawText(ctx, '• Manteau d\'Aurore (4 PM)', 118, 202, '#ffffff');
    } else if (this.pauseTab === 1) {
      PixelFont.drawText(ctx, 'Équipement du Pèlerin', 120, 18, '#f5d88a');
      ctx.fillStyle = '#5f74c8';
      ctx.fillRect(118, 31, 184, 1);

      const w = this.player.equipment.weapon;
      PixelFont.drawText(ctx, 'Arme :', 120, 42, '#9be8ff');
      PixelFont.drawText(ctx, `${w.name}  (ATQ +${w.atk})`, 120, 55, '#ffffff');
      PixelFont.drawText(ctx, w.desc[0], 128, 69, '#f5e6ba');
      PixelFont.drawText(ctx, w.desc[1], 128, 81, '#cfd8ff');

      const a = this.player.equipment.armor;
      PixelFont.drawText(ctx, 'Armure :', 120, 108, '#9be8ff');
      PixelFont.drawText(ctx, `${a.name}  (DEF +${a.def})`, 120, 121, '#ffffff');
      PixelFont.drawText(ctx, a.desc[0], 128, 135, '#f5e6ba');
      PixelFont.drawText(ctx, a.desc[1], 128, 147, '#cfd8ff');

      ctx.fillStyle = '#5f74c8';
      ctx.fillRect(118, 172, 184, 1);
      PixelFont.drawText(ctx, `ATQ Totale : ${this.player.totalAtk}`, 120, 184, '#ffffff');
      PixelFont.drawText(ctx, `DEF Totale : ${this.player.totalDef}`, 120, 198, '#ffffff');
    } else if (this.pauseTab === 2) {
      PixelFont.drawText(ctx, 'Sac de voyage', 120, 18, '#f5d88a');
      ctx.fillStyle = '#5f74c8';
      ctx.fillRect(118, 31, 184, 1);

      const ids = ['fiole', 'larme'];
      for (let i = 0; i < ids.length; i++) {
        const item = DATA.items[ids[i]];
        const qty = this.player.inventory[ids[i]] || 0;
        const y = 44 + i * 24;
        const active = this.pauseInSubBag && this.pauseBagIndex === i;
        if (active) PixelFont.drawText(ctx, '▸', 118, y, '#f5d88a');
        PixelFont.drawText(ctx, `${item.name}`, 128, y, active ? '#f5d88a' : '#ffffff');
        PixelFont.drawText(ctx, `x${qty}`, 276, y, qty > 0 ? '#9be8ff' : '#656c96');
      }

      const selItem = DATA.items[ids[this.pauseInSubBag ? this.pauseBagIndex : 0]];
      ctx.fillStyle = '#5f74c8';
      ctx.fillRect(118, 110, 184, 1);
      PixelFont.drawText(ctx, selItem.desc[0], 120, 120, '#f5e6ba');
      PixelFont.drawText(ctx, selItem.desc[1], 120, 134, '#ffffff');

      PixelFont.drawText(ctx, `PV : ${this.player.hp}/${this.player.maxHp}`, 120, 162, '#b5f8c8');
      PixelFont.drawText(ctx, `PM : ${this.player.mp}/${this.player.maxMp}`, 120, 176, '#9be8ff');
      PixelFont.drawText(ctx, this.pauseInSubBag ? 'A:Utiliser  B:Retour' : 'A:Choisir un objet', 120, 204, '#8d9bd6');
    }

    if (this.pauseNoticeTimer > 0 && this.pauseNotice) {
      UI.drawWindow(ctx, 118, 206, 184, 22);
      PixelFont.drawCentered(ctx, this.pauseNotice, 210, 212, '#f5d88a');
    }
  }

  renderEnding(ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, NATIVE_HEIGHT);
    grad.addColorStop(0, '#182452');
    grad.addColorStop(0.55, '#594868');
    grad.addColorStop(1, '#d8a662');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);

    // Soleil d'aube retrouvée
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
  game.start();
});
