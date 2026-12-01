/**
 * BlindPing — Chapter 3: MAHZEN (SEC-13 to SEC-22)
 * 10 handcrafted architectural stealth levels: catacombs, flooded cloisters, twin vaults & spirals.
 */

function outerWalls(w, h, t = 24) {
  return [
    { x: 0, y: 0, w, h: t },
    { x: 0, y: h - t, w, h: t },
    { x: 0, y: t, w: t, h: h - t * 2 },
    { x: w - t, y: t, w: t, h: h - t * 2 },
  ];
}

export const CHAPTER_3_LEVELS = [
  {
    id: 13,
    chapter: 3,
    code: 'SEC-13',
    name: 'TAŞ DEHLİZ',
    subtitle: 'Mahzene indin. Dar sütunların arasında yönlü sonar kullan ve avcının sırtından dolaş.',
    width: 1180,
    height: 740,
    pebbles: 4,
    lures: 1,
    exitBeaconInterval: 6.0,
    spawn: { x: 100, y: 120 },
    exit: { x: 1075, y: 620, r: 32 },
    walls: [
      ...outerWalls(1180, 740),
      { x: 240, y: 24, w: 28, h: 460 },
      { x: 480, y: 256, w: 28, h: 460 },
      { x: 720, y: 24, w: 28, h: 460 },
      { x: 940, y: 256, w: 28, h: 460 },
    ],
    water: [
      { x: 310, y: 540, w: 130, h: 120 },
      { x: 785, y: 80, w: 120, h: 120 },
    ],
    moss: [
      { x: 310, y: 120, w: 125, h: 140 },
      { x: 545, y: 470, w: 130, h: 150 },
    ],
    hazards: [
      { x: 560, y: 100, w: 100, h: 70 },
    ],
    switches: [],
    doors: [],
    hunters: [
      {
        x: 375,
        y: 360,
        speed: 72,
        chaseSpeed: 180,
        patrol: [
          { x: 375, y: 110 },
          { x: 375, y: 610 },
        ],
      },
      {
        x: 840,
        y: 420,
        speed: 74,
        chaseSpeed: 182,
        patrol: [
          { x: 840, y: 220 },
          { x: 840, y: 620 },
        ],
      },
    ],
    stalkers: [],
  },

  {
    id: 14,
    chapter: 3,
    code: 'SEC-14',
    name: 'SU HENDEĞİ',
    subtitle: 'Merkez ada tamamen suyla çevrili. Yosun köprülerden sessizce geç ya da kapsülle avcıyı çek.',
    width: 1220,
    height: 780,
    pebbles: 4,
    lures: 1,
    exitBeaconInterval: 6.0,
    spawn: { x: 110, y: 390 },
    exit: { x: 1110, y: 390, r: 32 },
    walls: [
      ...outerWalls(1220, 780),
      // Central island fortress walls with 4 corner entrances
      { x: 430, y: 230, w: 360, h: 28 },
      { x: 430, y: 522, w: 360, h: 28 },
      { x: 960, y: 24, w: 28, h: 296 },
      { x: 960, y: 460, w: 28, h: 296 },
    ],
    water: [
      { x: 240, y: 70, w: 140, h: 240 },
      { x: 240, y: 470, w: 140, h: 240 },
      { x: 470, y: 65, w: 280, h: 120 },
      { x: 470, y: 595, w: 280, h: 120 },
    ],
    moss: [
      { x: 245, y: 335, w: 135, h: 110 },
      { x: 540, y: 325, w: 140, h: 130 },
    ],
    hazards: [
      { x: 825, y: 95, w: 90, h: 70 },
      { x: 825, y: 615, w: 90, h: 70 },
    ],
    switches: [
      { id: 'sw-14', x: 610, y: 390, r: 24, doorId: 'door-14', activated: false },
    ],
    doors: [
      { id: 'door-14', x: 960, y: 320, w: 28, h: 140, open: false },
    ],
    hunters: [
      {
        x: 840,
        y: 390,
        speed: 74,
        chaseSpeed: 182,
        patrol: [
          { x: 840, y: 230 },
          { x: 840, y: 550 },
          { x: 420, y: 390 },
        ],
      },
    ],
    stalkers: [
      { x: 750, y: 390, speed: 185 },
    ],
  },

  {
    id: 15,
    chapter: 3,
    code: 'SEC-15',
    name: 'SARMAL MAHZEN',
    subtitle: 'Dıştan içe dönen sarmal koridorun tam kalbinde çıkış seni bekliyor.',
    width: 1200,
    height: 780,
    pebbles: 5,
    lures: 1,
    exitBeaconInterval: 6.2,
    spawn: { x: 100, y: 685 },
    exit: { x: 600, y: 390, r: 32 },
    walls: [
      ...outerWalls(1200, 780),
      // Outer spiral loop
      { x: 200, y: 155, w: 800, h: 28 },
      { x: 200, y: 183, w: 28, h: 425 },
      { x: 200, y: 595, w: 720, h: 28 },
      { x: 972, y: 183, w: 28, h: 440 },
      // Inner spiral chamber with left entry
      { x: 390, y: 295, w: 410, h: 26 },
      { x: 390, y: 465, w: 410, h: 26 },
      { x: 774, y: 321, w: 26, h: 144 },
    ],
    water: [
      { x: 470, y: 60, w: 240, h: 68 },
      { x: 470, y: 655, w: 240, h: 68 },
    ],
    moss: [
      { x: 255, y: 325, w: 105, h: 130 },
      { x: 830, y: 325, w: 110, h: 130 },
    ],
    hazards: [
      { x: 70, y: 75, w: 85, h: 75 },
      { x: 1045, y: 635, w: 85, h: 75 },
    ],
    switches: [],
    doors: [],
    hunters: [
      {
        x: 600,
        y: 235,
        speed: 74,
        chaseSpeed: 182,
        patrol: [
          { x: 310, y: 235 },
          { x: 880, y: 235 },
          { x: 880, y: 540 },
          { x: 310, y: 540 },
        ],
      },
    ],
    stalkers: [
      { x: 1085, y: 390, speed: 184 },
      { x: 485, y: 390, speed: 184 },
    ],
  },

  {
    id: 16,
    chapter: 3,
    code: 'SEC-16',
    name: 'AYNA SALONU',
    subtitle: 'Simetrik iki kanat, iki kilitli kapı. Hangi taraftan başlarsan diğeri yankılanır.',
    width: 1260,
    height: 800,
    pebbles: 4,
    lures: 2,
    exitBeaconInterval: 6.2,
    spawn: { x: 630, y: 710 },
    exit: { x: 630, y: 90, r: 32 },
    walls: [
      ...outerWalls(1260, 800),
      // Central spine with openings top & bottom
      { x: 616, y: 240, w: 28, h: 320 },
      // West & East mirror pillars
      { x: 280, y: 200, w: 120, h: 140 },
      { x: 860, y: 200, w: 120, h: 140 },
      { x: 280, y: 460, w: 120, h: 140 },
      { x: 860, y: 460, w: 120, h: 140 },
      // Exit vault walls
      { x: 490, y: 24, w: 28, h: 196 },
      { x: 742, y: 24, w: 28, h: 196 },
    ],
    water: [
      { x: 440, y: 345, w: 135, h: 110 },
      { x: 685, y: 345, w: 135, h: 110 },
    ],
    moss: [
      { x: 85, y: 330, w: 140, h: 140 },
      { x: 1035, y: 330, w: 140, h: 140 },
    ],
    hazards: [
      { x: 110, y: 630, w: 95, h: 75 },
      { x: 1055, y: 630, w: 95, h: 75 },
    ],
    switches: [
      { id: 'sw-16w', x: 140, y: 120, r: 24, doorId: 'door-16a', activated: false },
      { id: 'sw-16e', x: 1120, y: 120, r: 24, doorId: 'door-16b', activated: false },
    ],
    doors: [
      { id: 'door-16a', x: 518, y: 196, w: 224, h: 24, open: false },
      { id: 'door-16b', x: 518, y: 146, w: 224, h: 24, open: false },
    ],
    hunters: [
      {
        x: 200,
        y: 400,
        speed: 74,
        chaseSpeed: 182,
        patrol: [
          { x: 200, y: 210 },
          { x: 470, y: 210 },
          { x: 470, y: 585 },
          { x: 200, y: 585 },
        ],
      },
      {
        x: 1060,
        y: 400,
        speed: 74,
        chaseSpeed: 182,
        patrol: [
          { x: 1060, y: 585 },
          { x: 790, y: 585 },
          { x: 790, y: 210 },
          { x: 1060, y: 210 },
        ],
      },
    ],
    stalkers: [],
  },

  {
    id: 17,
    chapter: 3,
    code: 'SEC-17',
    name: 'ÇİFTE KÖPRÜ',
    subtitle: 'Üst köprüde Stalker bekliyor, alt köprüde Avcı devriye geziyor. Seçimini yap!',
    width: 1240,
    height: 760,
    pebbles: 5,
    lures: 1,
    exitBeaconInterval: 6.0,
    spawn: { x: 105, y: 380 },
    exit: { x: 1135, y: 380, r: 32 },
    walls: [
      ...outerWalls(1240, 760),
      // Massive central chasm divider creating North & South bridges
      { x: 310, y: 260, w: 620, h: 240 },
      // Approach baffles
      { x: 310, y: 24, w: 28, h: 110 },
      { x: 902, y: 626, w: 28, h: 110 },
    ],
    water: [
      { x: 480, y: 550, w: 260, h: 135 },
    ],
    moss: [
      { x: 460, y: 70, w: 140, h: 135 },
      { x: 720, y: 70, w: 140, h: 135 },
    ],
    hazards: [
      { x: 185, y: 80, w: 80, h: 70 },
      { x: 975, y: 600, w: 80, h: 70 },
    ],
    switches: [
      { id: 'sw-17', x: 620, y: 140, r: 24, doorId: 'door-17', activated: false },
    ],
    doors: [
      { id: 'door-17', x: 1020, y: 260, w: 28, h: 240, open: false },
    ],
    hunters: [
      {
        x: 620,
        y: 620,
        speed: 76,
        chaseSpeed: 184,
        patrol: [
          { x: 240, y: 620 },
          { x: 860, y: 620 },
        ],
      },
    ],
    stalkers: [
      { x: 410, y: 145, speed: 186 },
      { x: 830, y: 145, speed: 186 },
    ],
  },

  {
    id: 18,
    chapter: 3,
    code: 'SEC-18',
    name: 'YERALTININ NEFESİ',
    subtitle: 'Karanlık galeride tek bir çıkış var ama koridorlar dar — nefes tutmayı unutma.',
    width: 1220,
    height: 780,
    pebbles: 4,
    lures: 2,
    exitBeaconInterval: 6.2,
    spawn: { x: 105, y: 675 },
    exit: { x: 1110, y: 115, r: 32 },
    walls: [
      ...outerWalls(1220, 780),
      { x: 24, y: 500, w: 460, h: 28 },
      { x: 650, y: 500, w: 546, h: 28 },
      { x: 24, y: 250, w: 720, h: 28 },
      { x: 900, y: 250, w: 296, h: 28 },
    ],
    water: [
      { x: 300, y: 320, w: 220, h: 130 },
    ],
    moss: [
      { x: 750, y: 325, w: 180, h: 125 },
      { x: 360, y: 580, w: 170, h: 120 },
    ],
    hazards: [
      { x: 845, y: 590, w: 110, h: 85 },
      { x: 160, y: 80, w: 120, h: 80 },
    ],
    switches: [
      { id: 'sw-18', x: 1085, y: 685, r: 24, doorId: 'door-18', activated: false },
    ],
    doors: [
      { id: 'door-18', x: 744, y: 250, w: 156, h: 28, open: false },
    ],
    hunters: [
      {
        x: 560,
        y: 390,
        speed: 74,
        chaseSpeed: 184,
        patrol: [
          { x: 150, y: 390 },
          { x: 1040, y: 390 },
        ],
      },
      {
        x: 620,
        y: 140,
        speed: 74,
        chaseSpeed: 184,
        patrol: [
          { x: 380, y: 140 },
          { x: 950, y: 140 },
        ],
      },
    ],
    stalkers: [
      { x: 560, y: 635, speed: 186 },
    ],
  },

  {
    id: 19,
    chapter: 3,
    code: 'SEC-19',
    name: 'SÜTUNLAR ORMANI',
    subtitle: 'Dokuz taş sütun yankıları her yöne kırar. Avcıları sütunların arkasından şaşırt.',
    width: 1260,
    height: 820,
    pebbles: 5,
    lures: 2,
    exitBeaconInterval: 6.2,
    spawn: { x: 110, y: 410 },
    exit: { x: 1150, y: 410, r: 32 },
    walls: [
      ...outerWalls(1260, 820),
      // 3x3 regular grid of stone pillars
      { x: 280, y: 160, w: 90, h: 90 },
      { x: 585, y: 160, w: 90, h: 90 },
      { x: 890, y: 160, w: 90, h: 90 },
      { x: 280, y: 365, w: 90, h: 90 },
      { x: 585, y: 365, w: 90, h: 90 },
      { x: 890, y: 365, w: 90, h: 90 },
      { x: 280, y: 570, w: 90, h: 90 },
      { x: 585, y: 570, w: 90, h: 90 },
      { x: 890, y: 570, w: 90, h: 90 },
    ],
    water: [
      { x: 420, y: 295, w: 120, h: 230 },
      { x: 720, y: 295, w: 120, h: 230 },
    ],
    moss: [
      { x: 420, y: 100, w: 120, h: 120 },
      { x: 720, y: 600, w: 120, h: 120 },
    ],
    hazards: [
      { x: 445, y: 625, w: 80, h: 75 },
      { x: 745, y: 120, w: 80, h: 75 },
    ],
    switches: [],
    doors: [],
    hunters: [
      {
        x: 480,
        y: 520,
        speed: 76,
        chaseSpeed: 184,
        patrol: [
          { x: 220, y: 520 },
          { x: 1030, y: 520 },
          { x: 1030, y: 300 },
          { x: 220, y: 300 },
        ],
      },
      {
        x: 780,
        y: 300,
        speed: 76,
        chaseSpeed: 184,
        patrol: [
          { x: 1030, y: 300 },
          { x: 220, y: 300 },
          { x: 220, y: 520 },
          { x: 1030, y: 520 },
        ],
      },
    ],
    stalkers: [
      { x: 630, y: 95, speed: 186 },
      { x: 630, y: 725, speed: 186 },
    ],
  },

  {
    id: 20,
    chapter: 3,
    code: 'SEC-20',
    name: 'KİLİT ODASI',
    subtitle: 'Dört köşe odanın ikisinde sarı düğme, diğer ikisinde ölüm saklı.',
    width: 1260,
    height: 820,
    pebbles: 5,
    lures: 2,
    exitBeaconInterval: 6.4,
    spawn: { x: 630, y: 410 },
    exit: { x: 1165, y: 410, r: 32 },
    walls: [
      ...outerWalls(1260, 820),
      // Four corner room walls
      { x: 350, y: 24, w: 28, h: 250 },
      { x: 24, y: 320, w: 220, h: 28 },
      { x: 350, y: 546, w: 28, h: 250 },
      { x: 24, y: 472, w: 220, h: 28 },
      { x: 882, y: 24, w: 28, h: 250 },
      { x: 1016, y: 320, w: 220, h: 28 },
      { x: 882, y: 546, w: 28, h: 250 },
      { x: 1016, y: 472, w: 220, h: 28 },
    ],
    water: [
      { x: 520, y: 120, w: 220, h: 110 },
      { x: 520, y: 590, w: 220, h: 110 },
    ],
    moss: [
      { x: 550, y: 335, w: 160, h: 150 },
    ],
    hazards: [
      { x: 115, y: 580, w: 120, h: 110 },
      { x: 1020, y: 120, w: 120, h: 110 },
    ],
    switches: [
      { id: 'sw-20a', x: 150, y: 145, r: 24, doorId: 'door-20a', activated: false },
      { id: 'sw-20b', x: 1100, y: 675, r: 24, doorId: 'door-20b', activated: false },
    ],
    doors: [
      { id: 'door-20a', x: 1016, y: 348, w: 24, h: 124, open: false },
      { id: 'door-20b', x: 1072, y: 348, w: 24, h: 124, open: false },
    ],
    hunters: [
      {
        x: 440,
        y: 280,
        speed: 74,
        chaseSpeed: 184,
        patrol: [
          { x: 440, y: 280 },
          { x: 820, y: 280 },
          { x: 820, y: 540 },
          { x: 440, y: 540 },
        ],
      },
    ],
    stalkers: [
      { x: 270, y: 180, speed: 186 },
      { x: 960, y: 635, speed: 186 },
    ],
  },

  {
    id: 21,
    chapter: 3,
    code: 'SEC-21',
    name: 'SU BASKINI',
    subtitle: 'Zeminin yarısı sular altında. Yosun adalarından sekerek yankını gizle.',
    width: 1280,
    height: 820,
    pebbles: 4,
    lures: 2,
    exitBeaconInterval: 6.4,
    spawn: { x: 105, y: 715 },
    exit: { x: 1175, y: 105, r: 32 },
    walls: [
      ...outerWalls(1280, 820),
      { x: 340, y: 24, w: 28, h: 520 },
      { x: 640, y: 276, w: 28, h: 520 },
      { x: 940, y: 24, w: 28, h: 520 },
    ],
    water: [
      { x: 80, y: 210, w: 220, h: 280 },
      { x: 400, y: 300, w: 210, h: 310 },
      { x: 700, y: 140, w: 210, h: 320 },
    ],
    moss: [
      { x: 110, y: 300, w: 140, h: 110 },
      { x: 430, y: 400, w: 150, h: 115 },
      { x: 730, y: 240, w: 150, h: 120 },
      { x: 1030, y: 550, w: 160, h: 140 },
    ],
    hazards: [
      { x: 445, y: 80, w: 110, h: 70 },
      { x: 745, y: 670, w: 110, h: 70 },
    ],
    switches: [
      { id: 'sw-21', x: 165, y: 100, r: 24, doorId: 'door-21', activated: false },
    ],
    doors: [
      { id: 'door-21', x: 968, y: 240, w: 288, h: 24, open: false },
    ],
    hunters: [
      {
        x: 500,
        y: 230,
        speed: 76,
        chaseSpeed: 186,
        patrol: [
          { x: 500, y: 210 },
          { x: 500, y: 710 },
        ],
      },
      {
        x: 800,
        y: 550,
        speed: 76,
        chaseSpeed: 186,
        patrol: [
          { x: 800, y: 110 },
          { x: 800, y: 600 },
        ],
      },
    ],
    stalkers: [
      { x: 1110, y: 375, speed: 188 },
    ],
  },

  {
    id: 22,
    chapter: 3,
    code: 'SEC-22',
    name: 'MAHZENİN BEKÇİSİ',
    subtitle: 'Bölüm 3 Finali: Üç devriye hattını yarıp kuzeydoğu kapağından daha derine in.',
    width: 1340,
    height: 840,
    pebbles: 5,
    lures: 2,
    exitBeaconInterval: 6.5,
    spawn: { x: 105, y: 730 },
    exit: { x: 1235, y: 110, r: 34 },
    walls: [
      ...outerWalls(1340, 840),
      { x: 270, y: 220, w: 28, h: 596 },
      { x: 540, y: 24, w: 28, h: 520 },
      { x: 810, y: 296, w: 28, h: 520 },
      { x: 1060, y: 24, w: 28, h: 280 },
      { x: 1060, y: 450, w: 28, h: 210 },
    ],
    water: [
      { x: 340, y: 580, w: 160, h: 150 },
      { x: 870, y: 110, w: 150, h: 150 },
    ],
    moss: [
      { x: 345, y: 250, w: 145, h: 145 },
      { x: 615, y: 360, w: 145, h: 155 },
      { x: 880, y: 560, w: 145, h: 145 },
    ],
    hazards: [
      { x: 95, y: 320, w: 100, h: 80 },
      { x: 635, y: 95, w: 105, h: 75 },
      { x: 1140, y: 690, w: 110, h: 80 },
    ],
    switches: [
      { id: 'sw-22a', x: 140, y: 115, r: 24, doorId: 'door-22a', activated: false },
      { id: 'sw-22b', x: 685, y: 725, r: 24, doorId: 'door-22b', activated: false },
    ],
    doors: [
      { id: 'door-22a', x: 1060, y: 304, w: 28, h: 146, open: false },
      { id: 'door-22b', x: 1088, y: 210, w: 228, h: 24, open: false },
    ],
    hunters: [
      {
        x: 415,
        y: 440,
        speed: 76,
        chaseSpeed: 186,
        patrol: [
          { x: 415, y: 120 },
          { x: 415, y: 710 },
        ],
      },
      {
        x: 945,
        y: 380,
        speed: 76,
        chaseSpeed: 186,
        patrol: [
          { x: 945, y: 290 },
          { x: 945, y: 720 },
          { x: 685, y: 620 },
          { x: 685, y: 250 },
        ],
      },
    ],
    stalkers: [
      { x: 140, y: 520, speed: 186 },
      { x: 1190, y: 375, speed: 188 },
    ],
  },
];
