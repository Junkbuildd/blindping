/**
 * BlindPing — Chapter 5: UÇURUM (SEC-33 to SEC-40)
 * 8 Master-tier finale stealth levels culminating in SEC-40: BÜYÜK SESSİZLİK.
 */

function outerWalls(w, h, t = 24) {
  return [
    { x: 0, y: 0, w, h: t },
    { x: 0, y: h - t, w, h: t },
    { x: 0, y: t, w: t, h: h - t * 2 },
    { x: w - t, y: t, w: t, h: h - t * 2 },
  ];
}

export const CHAPTER_5_LEVELS = [
  {
    id: 33,
    chapter: 5,
    code: 'SEC-33',
    name: 'UÇURUMUN KIYISI',
    subtitle: 'Son kata indin. Burada duvarlar az, avcılar tetikte, sessizlik tek zırhın.',
    width: 1320,
    height: 820,
    pebbles: 5,
    lures: 2,
    exitBeaconInterval: 6.5,
    spawn: { x: 105, y: 410 },
    exit: { x: 1215, y: 410, r: 32 },
    walls: [
      ...outerWalls(1320, 820),
      { x: 300, y: 24, w: 28, h: 270 },
      { x: 300, y: 526, w: 28, h: 270 },
      { x: 640, y: 210, w: 28, h: 400 },
      { x: 980, y: 24, w: 28, h: 270 },
      { x: 980, y: 526, w: 28, h: 270 },
    ],
    water: [
      { x: 390, y: 320, w: 190, h: 180 },
      { x: 730, y: 320, w: 190, h: 180 },
    ],
    moss: [
      { x: 425, y: 80, w: 140, h: 120 },
      { x: 425, y: 620, w: 140, h: 120 },
      { x: 760, y: 80, w: 140, h: 120 },
      { x: 760, y: 620, w: 140, h: 120 },
    ],
    hazards: [
      { x: 130, y: 120, w: 105, h: 80 },
      { x: 130, y: 620, w: 105, h: 80 },
      { x: 1080, y: 120, w: 105, h: 80 },
      { x: 1080, y: 620, w: 105, h: 80 },
    ],
    switches: [
      { id: 'sw-33', x: 830, y: 135, r: 24, doorId: 'door-33', activated: false },
    ],
    doors: [
      { id: 'door-33', x: 980, y: 294, w: 28, h: 232, open: false },
    ],
    hunters: [
      {
        x: 495,
        y: 245,
        speed: 80,
        chaseSpeed: 188,
        patrol: [
          { x: 380, y: 245 },
          { x: 580, y: 245 },
          { x: 580, y: 575 },
          { x: 380, y: 575 },
        ],
      },
      {
        x: 830,
        y: 575,
        speed: 80,
        chaseSpeed: 188,
        patrol: [
          { x: 720, y: 575 },
          { x: 920, y: 575 },
          { x: 920, y: 245 },
          { x: 720, y: 245 },
        ],
      },
    ],
    stalkers: [
      { x: 215, y: 410, speed: 190 },
      { x: 1110, y: 410, speed: 190 },
    ],
  },

  {
    id: 34,
    chapter: 5,
    code: 'SEC-34',
    name: 'SAAT MEKANİZMASI',
    subtitle: 'Üç Avcı eşzamanlı dairesel devriyede. Boşluğu yakala ve merkez düğmeye bas.',
    width: 1320,
    height: 840,
    pebbles: 5,
    lures: 2,
    exitBeaconInterval: 6.5,
    spawn: { x: 105, y: 730 },
    exit: { x: 1215, y: 110, r: 32 },
    walls: [
      ...outerWalls(1320, 840),
      // Clockwork spokes
      { x: 646, y: 24, w: 28, h: 230 },
      { x: 646, y: 586, w: 28, h: 230 },
      { x: 24, y: 406, w: 280, h: 28 },
      { x: 1016, y: 406, w: 280, h: 28 },
      // Central hub baffles
      { x: 520, y: 340, w: 90, h: 160 },
      { x: 710, y: 340, w: 90, h: 160 },
    ],
    water: [
      { x: 370, y: 150, w: 150, h: 130 },
      { x: 800, y: 560, w: 150, h: 130 },
    ],
    moss: [
      { x: 800, y: 150, w: 150, h: 130 },
      { x: 370, y: 560, w: 150, h: 130 },
    ],
    hazards: [
      { x: 110, y: 110, w: 120, h: 90 },
      { x: 1090, y: 640, w: 120, h: 90 },
    ],
    switches: [
      { id: 'sw-34a', x: 660, y: 420, r: 24, doorId: 'door-34a', activated: false },
      { id: 'sw-34b', x: 120, y: 315, r: 24, doorId: 'door-34b', activated: false },
    ],
    doors: [
      { id: 'door-34a', x: 1016, y: 24, w: 28, h: 382, open: false },
      { id: 'door-34b', x: 1072, y: 24, w: 24, h: 382, open: false },
    ],
    hunters: [
      {
        x: 410,
        y: 320,
        speed: 78,
        chaseSpeed: 188,
        patrol: [
          { x: 340, y: 320 },
          { x: 960, y: 320 },
          { x: 960, y: 520 },
          { x: 340, y: 520 },
        ],
      },
      {
        x: 910,
        y: 520,
        speed: 78,
        chaseSpeed: 188,
        patrol: [
          { x: 960, y: 520 },
          { x: 340, y: 520 },
          { x: 340, y: 320 },
          { x: 960, y: 320 },
        ],
      },
    ],
    stalkers: [
      { x: 540, y: 130, speed: 190 },
      { x: 780, y: 710, speed: 190 },
    ],
  },

  {
    id: 35,
    chapter: 5,
    code: 'SEC-35',
    name: 'KIZIL LABİRENT',
    subtitle: 'Duvar kadar çok tuzak var. Her koridorun ucunu yönlü sonar ile kontrol et.',
    width: 1320,
    height: 820,
    pebbles: 5,
    lures: 2,
    exitBeaconInterval: 6.6,
    spawn: { x: 105, y: 115 },
    exit: { x: 1215, y: 705, r: 32 },
    walls: [
      ...outerWalls(1320, 820),
      { x: 250, y: 24, w: 28, h: 490 },
      { x: 510, y: 300, w: 28, h: 496 },
      { x: 770, y: 24, w: 28, h: 490 },
      { x: 1030, y: 300, w: 28, h: 496 },
    ],
    water: [
      { x: 590, y: 80, w: 130, h: 140 },
      { x: 840, y: 580, w: 140, h: 140 },
    ],
    moss: [
      { x: 325, y: 330, w: 140, h: 150 },
      { x: 840, y: 270, w: 140, h: 150 },
    ],
    hazards: [
      { x: 75, y: 350, w: 95, h: 80 },
      { x: 340, y: 105, w: 95, h: 75 },
      { x: 595, y: 400, w: 100, h: 80 },
      { x: 865, y: 105, w: 95, h: 75 },
      { x: 1125, y: 360, w: 95, h: 80 },
    ],
    switches: [
      { id: 'sw-35', x: 645, y: 710, r: 24, doorId: 'door-35', activated: false },
    ],
    doors: [
      { id: 'door-35', x: 1058, y: 540, w: 238, h: 24, open: false },
    ],
    hunters: [
      {
        x: 390,
        y: 620,
        speed: 78,
        chaseSpeed: 188,
        patrol: [
          { x: 390, y: 240 },
          { x: 390, y: 710 },
          { x: 140, y: 710 },
        ],
      },
      {
        x: 910,
        y: 440,
        speed: 80,
        chaseSpeed: 188,
        patrol: [
          { x: 910, y: 220 },
          { x: 910, y: 700 },
          { x: 1170, y: 220 },
        ],
      },
    ],
    stalkers: [
      { x: 645, y: 285, speed: 190 },
      { x: 1170, y: 145, speed: 190 },
    ],
  },

  {
    id: 36,
    chapter: 5,
    code: 'SEC-36',
    name: 'SUYA GÖMÜLÜ KASA',
    subtitle: 'Kasa suyun tam ortasında. Kapsüllerle avcıları dış koridora çekmeden kasaya girme!',
    width: 1340,
    height: 840,
    pebbles: 4,
    lures: 3,
    exitBeaconInterval: 6.6,
    spawn: { x: 110, y: 420 },
    exit: { x: 670, y: 420, r: 34 },
    walls: [
      ...outerWalls(1340, 840),
      // Central submerged vault with West & East gates
      { x: 510, y: 260, w: 320, h: 28 },
      { x: 510, y: 552, w: 320, h: 28 },
      { x: 510, y: 288, w: 28, h: 80 },
      { x: 510, y: 472, w: 28, h: 80 },
      { x: 802, y: 288, w: 28, h: 264 },
      // Outer breakwater walls
      { x: 260, y: 150, w: 28, h: 170 },
      { x: 260, y: 520, w: 28, h: 170 },
      { x: 1052, y: 150, w: 28, h: 170 },
      { x: 1052, y: 520, w: 28, h: 170 },
    ],
    water: [
      { x: 350, y: 110, w: 640, h: 105 },
      { x: 350, y: 625, w: 640, h: 105 },
    ],
    moss: [
      { x: 340, y: 340, w: 130, h: 160 },
      { x: 870, y: 340, w: 130, h: 160 },
      { x: 1120, y: 340, w: 140, h: 160 },
    ],
    hazards: [
      { x: 620, y: 36, w: 100, h: 55 },
      { x: 620, y: 749, w: 100, h: 55 },
    ],
    switches: [
      { id: 'sw-36a', x: 1200, y: 130, r: 24, doorId: 'door-36a', activated: false },
      { id: 'sw-36b', x: 1200, y: 710, r: 24, doorId: 'door-36b', activated: false },
    ],
    doors: [
      { id: 'door-36a', x: 510, y: 368, w: 28, h: 104, open: false },
      { id: 'door-36b', x: 562, y: 288, w: 24, h: 264, open: false },
    ],
    hunters: [
      {
        x: 410,
        y: 230,
        speed: 78,
        chaseSpeed: 188,
        patrol: [
          { x: 380, y: 235 },
          { x: 960, y: 235 },
          { x: 960, y: 605 },
          { x: 380, y: 605 },
        ],
      },
      {
        x: 1160,
        y: 420,
        speed: 78,
        chaseSpeed: 188,
        patrol: [
          { x: 1160, y: 200 },
          { x: 1160, y: 640 },
        ],
      },
    ],
    stalkers: [
      { x: 940, y: 120, speed: 190 },
      { x: 940, y: 720, speed: 190 },
    ],
  },

  {
    id: 37,
    chapter: 5,
    code: 'SEC-37',
    name: 'BEŞLİ NÖBET',
    subtitle: 'Beş Stalker, tek bir uzun koridor. Nefes tut, sessiz yürü ve yemlerini boşa harcama.',
    width: 1340,
    height: 780,
    pebbles: 6,
    lures: 2,
    exitBeaconInterval: 6.4,
    spawn: { x: 100, y: 390 },
    exit: { x: 1240, y: 390, r: 32 },
    walls: [
      ...outerWalls(1340, 780),
      { x: 260, y: 24, w: 26, h: 220 },
      { x: 260, y: 536, w: 26, h: 220 },
      { x: 520, y: 230, w: 26, h: 320 },
      { x: 780, y: 24, w: 26, h: 220 },
      { x: 780, y: 536, w: 26, h: 220 },
      { x: 1040, y: 230, w: 26, h: 320 },
    ],
    water: [
      { x: 340, y: 320, w: 130, h: 140 },
      { x: 860, y: 320, w: 130, h: 140 },
    ],
    moss: [
      { x: 600, y: 315, w: 135, h: 150 },
    ],
    hazards: [
      { x: 615, y: 80, w: 105, h: 70 },
      { x: 615, y: 630, w: 105, h: 70 },
    ],
    switches: [
      { id: 'sw-37', x: 665, y: 390, r: 24, doorId: 'door-37', activated: false },
    ],
    doors: [
      { id: 'door-37', x: 1040, y: 24, w: 26, h: 206, open: false },
    ],
    hunters: [
      {
        x: 665,
        y: 225,
        speed: 80,
        chaseSpeed: 190,
        patrol: [
          { x: 390, y: 225 },
          { x: 920, y: 225 },
          { x: 920, y: 555 },
          { x: 390, y: 555 },
        ],
      },
    ],
    stalkers: [
      { x: 390, y: 120, speed: 190 },
      { x: 390, y: 660, speed: 190 },
      { x: 920, y: 120, speed: 190 },
      { x: 920, y: 660, speed: 190 },
      { x: 1150, y: 560, speed: 190 },
    ],
  },

  {
    id: 38,
    chapter: 5,
    code: 'SEC-38',
    name: 'KARANLIK KATEDRAL',
    subtitle: 'Devasa sütunlu nefte yankılar bitmek bilmez. Üç Avcı birbirini kolluyor.',
    width: 1360,
    height: 860,
    pebbles: 6,
    lures: 2,
    exitBeaconInterval: 6.6,
    spawn: { x: 110, y: 430 },
    exit: { x: 1250, y: 430, r: 34 },
    walls: [
      ...outerWalls(1360, 860),
      // Cathedral twin colonnades
      { x: 300, y: 190, w: 80, h: 80 },
      { x: 540, y: 190, w: 80, h: 80 },
      { x: 780, y: 190, w: 80, h: 80 },
      { x: 300, y: 590, w: 80, h: 80 },
      { x: 540, y: 590, w: 80, h: 80 },
      { x: 780, y: 590, w: 80, h: 80 },
      // Altar screen walls
      { x: 1050, y: 24, w: 28, h: 316 },
      { x: 1050, y: 520, w: 28, h: 316 },
    ],
    water: [
      { x: 420, y: 355, w: 180, h: 150 },
      { x: 700, y: 355, w: 180, h: 150 },
    ],
    moss: [
      { x: 420, y: 70, w: 180, h: 95 },
      { x: 700, y: 695, w: 180, h: 95 },
      { x: 925, y: 350, w: 95, h: 160 },
    ],
    hazards: [
      { x: 440, y: 710, w: 110, h: 75 },
      { x: 740, y: 75, w: 110, h: 75 },
    ],
    switches: [
      { id: 'sw-38a', x: 640, y: 105, r: 24, doorId: 'door-38a', activated: false },
      { id: 'sw-38b', x: 640, y: 755, r: 24, doorId: 'door-38b', activated: false },
    ],
    doors: [
      { id: 'door-38a', x: 1050, y: 340, w: 28, h: 180, open: false },
      { id: 'door-38b', x: 1110, y: 340, w: 24, h: 180, open: false },
    ],
    hunters: [
      {
        x: 340,
        y: 430,
        speed: 80,
        chaseSpeed: 190,
        patrol: [
          { x: 240, y: 320 },
          { x: 240, y: 540 },
          { x: 650, y: 540 },
          { x: 650, y: 320 },
        ],
      },
      {
        x: 650,
        y: 320,
        speed: 80,
        chaseSpeed: 190,
        patrol: [
          { x: 650, y: 320 },
          { x: 960, y: 320 },
          { x: 960, y: 540 },
          { x: 650, y: 540 },
        ],
      },
      {
        x: 960,
        y: 160,
        speed: 78,
        chaseSpeed: 188,
        patrol: [
          { x: 960, y: 125 },
          { x: 960, y: 735 },
        ],
      },
    ],
    stalkers: [
      { x: 650, y: 430, speed: 190 },
    ],
  },

  {
    id: 39,
    chapter: 5,
    code: 'SEC-39',
    name: 'SON EŞİK',
    subtitle: 'Büyük Sessizlikten önceki son sınav. Üç kilit, iki su geçidi, üç avcı.',
    width: 1360,
    height: 860,
    pebbles: 6,
    lures: 3,
    exitBeaconInterval: 6.6,
    spawn: { x: 680, y: 765 },
    exit: { x: 680, y: 95, r: 34 },
    walls: [
      ...outerWalls(1360, 860),
      // West & East inner fortress wings
      { x: 300, y: 170, w: 28, h: 250 },
      { x: 300, y: 520, w: 28, h: 210 },
      { x: 1032, y: 170, w: 28, h: 250 },
      { x: 1032, y: 520, w: 28, h: 210 },
      // Central diamond baffles
      { x: 510, y: 420, w: 110, h: 90 },
      { x: 740, y: 420, w: 110, h: 90 },
      // North final vault
      { x: 520, y: 24, w: 28, h: 230 },
      { x: 812, y: 24, w: 28, h: 230 },
    ],
    water: [
      { x: 375, y: 320, w: 120, h: 220 },
      { x: 865, y: 320, w: 120, h: 220 },
    ],
    moss: [
      { x: 615, y: 550, w: 130, h: 125 },
      { x: 115, y: 350, w: 135, h: 150 },
      { x: 1110, y: 350, w: 135, h: 150 },
    ],
    hazards: [
      { x: 380, y: 660, w: 105, h: 75 },
      { x: 875, y: 660, w: 105, h: 75 },
      { x: 380, y: 95, w: 105, h: 75 },
      { x: 875, y: 95, w: 105, h: 75 },
    ],
    switches: [
      { id: 'sw-39w', x: 155, y: 125, r: 24, doorId: 'door-39a', activated: false },
      { id: 'sw-39e', x: 1205, y: 125, r: 24, doorId: 'door-39b', activated: false },
      { id: 'sw-39c', x: 680, y: 355, r: 24, doorId: 'door-39c', activated: false },
    ],
    doors: [
      { id: 'door-39a', x: 548, y: 230, w: 264, h: 22, open: false },
      { id: 'door-39b', x: 548, y: 190, w: 264, h: 22, open: false },
      { id: 'door-39c', x: 548, y: 150, w: 264, h: 22, open: false },
    ],
    hunters: [
      {
        x: 200,
        y: 620,
        speed: 80,
        chaseSpeed: 190,
        patrol: [
          { x: 170, y: 660 },
          { x: 170, y: 220 },
          { x: 435, y: 220 },
          { x: 435, y: 580 },
        ],
      },
      {
        x: 1160,
        y: 620,
        speed: 80,
        chaseSpeed: 190,
        patrol: [
          { x: 1190, y: 660 },
          { x: 1190, y: 220 },
          { x: 925, y: 220 },
          { x: 925, y: 580 },
        ],
      },
    ],
    stalkers: [
      { x: 680, y: 465, speed: 192 },
      { x: 170, y: 485, speed: 192 },
      { x: 1190, y: 485, speed: 192 },
    ],
  },

  {
    id: 40,
    chapter: 5,
    code: 'SEC-40',
    name: 'BÜYÜK SESSİZLİK',
    subtitle: 'BÜYÜK FİNAL: Üç kilitli tapınak, üç Avcı, dört Stalker. Karanlıktan tamamen özgürlüğe çık!',
    width: 1400,
    height: 880,
    pebbles: 6,
    lures: 3,
    exitBeaconInterval: 6.8,
    spawn: { x: 110, y: 440 },
    exit: { x: 1290, y: 440, r: 36 },
    walls: [
      ...outerWalls(1400, 880),
      // Outer sanctuary gates
      { x: 270, y: 24, w: 28, h: 270 },
      { x: 270, y: 586, w: 28, h: 270 },
      // Inner Grand Temple rings
      { x: 520, y: 170, w: 28, h: 200 },
      { x: 520, y: 510, w: 28, h: 200 },
      { x: 830, y: 170, w: 28, h: 200 },
      { x: 830, y: 510, w: 28, h: 200 },
      { x: 620, y: 310, w: 140, h: 28 },
      { x: 620, y: 542, w: 140, h: 28 },
      // East final sanctuary vault
      { x: 1090, y: 24, w: 28, h: 320 },
      { x: 1090, y: 536, w: 28, h: 320 },
    ],
    water: [
      { x: 350, y: 350, w: 125, h: 180 },
      { x: 905, y: 350, w: 125, h: 180 },
    ],
    moss: [
      { x: 615, y: 365, w: 150, h: 150 },
      { x: 355, y: 95, w: 130, h: 115 },
      { x: 355, y: 670, w: 130, h: 115 },
      { x: 910, y: 95, w: 130, h: 115 },
      { x: 910, y: 670, w: 130, h: 115 },
    ],
    hazards: [
      { x: 110, y: 120, w: 100, h: 80 },
      { x: 110, y: 680, w: 100, h: 80 },
      { x: 640, y: 60, w: 100, h: 65 },
      { x: 640, y: 755, w: 100, h: 65 },
    ],
    switches: [
      { id: 'sw-40a', x: 690, y: 215, r: 24, doorId: 'door-40a', activated: false },
      { id: 'sw-40b', x: 690, y: 665, r: 24, doorId: 'door-40b', activated: false },
      { id: 'sw-40c', x: 690, y: 440, r: 24, doorId: 'door-40c', activated: false },
    ],
    doors: [
      { id: 'door-40a', x: 1090, y: 344, w: 26, h: 192, open: false },
      { id: 'door-40b', x: 1140, y: 344, w: 24, h: 192, open: false },
      { id: 'door-40c', x: 1188, y: 344, w: 24, h: 192, open: false },
    ],
    hunters: [
      {
        x: 410,
        y: 265,
        speed: 80,
        chaseSpeed: 190,
        patrol: [
          { x: 410, y: 235 },
          { x: 410, y: 645 },
          { x: 200, y: 440 },
        ],
      },
      {
        x: 965,
        y: 615,
        speed: 80,
        chaseSpeed: 190,
        patrol: [
          { x: 965, y: 645 },
          { x: 965, y: 235 },
          { x: 785, y: 440 },
        ],
      },
      {
        x: 690,
        y: 160,
        speed: 78,
        chaseSpeed: 188,
        patrol: [
          { x: 420, y: 160 },
          { x: 960, y: 160 },
          { x: 960, y: 720 },
          { x: 420, y: 720 },
        ],
      },
    ],
    stalkers: [
      { x: 585, y: 255, speed: 192 },
      { x: 795, y: 255, speed: 192 },
      { x: 585, y: 625, speed: 192 },
      { x: 795, y: 625, speed: 192 },
    ],
  },
];
