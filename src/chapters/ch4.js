/**
 * BlindPing — Chapter 4: YANKISIZ (SEC-23 to SEC-32)
 * 10 high-tension tactical levels centered on Stalker galleries, silent moss routing & acoustic traps.
 */

function outerWalls(w, h, t = 24) {
  return [
    { x: 0, y: 0, w, h: t },
    { x: 0, y: h - t, w, h: t },
    { x: 0, y: t, w: t, h: h - t * 2 },
    { x: w - t, y: t, w: t, h: h - t * 2 },
  ];
}

export const CHAPTER_4_LEVELS = [
  {
    id: 23,
    chapter: 4,
    code: 'SEC-23',
    name: 'HEYKEL GALERİSİ',
    subtitle: 'Dört Stalker sessizlikte uyuyor. Tek bir aceleci adım hepsini birden hareketlendirir.',
    width: 1220,
    height: 760,
    pebbles: 5,
    lures: 1,
    exitBeaconInterval: 6.0,
    spawn: { x: 105, y: 380 },
    exit: { x: 1115, y: 380, r: 32 },
    walls: [
      ...outerWalls(1220, 760),
      { x: 320, y: 170, w: 28, h: 420 },
      { x: 600, y: 24, w: 28, h: 250 },
      { x: 600, y: 486, w: 28, h: 250 },
      { x: 880, y: 170, w: 28, h: 420 },
    ],
    water: [
      { x: 420, y: 310, w: 120, h: 140 },
    ],
    moss: [
      { x: 680, y: 300, w: 145, h: 160 },
    ],
    hazards: [
      { x: 430, y: 80, w: 100, h: 70 },
      { x: 430, y: 610, w: 100, h: 70 },
    ],
    switches: [],
    doors: [],
    hunters: [],
    stalkers: [
      { x: 480, y: 225, speed: 188 },
      { x: 480, y: 535, speed: 188 },
      { x: 755, y: 140, speed: 188 },
      { x: 755, y: 620, speed: 188 },
    ],
  },

  {
    id: 24,
    chapter: 4,
    code: 'SEC-24',
    name: 'YOSUN LABİRENTİ',
    subtitle: 'Burası neredeyse tamamen yosunla kaplı — sesin çıkmaz ama önünü de zar zor görürsün!',
    width: 1220,
    height: 780,
    pebbles: 4,
    lures: 1,
    exitBeaconInterval: 5.8,
    spawn: { x: 105, y: 110 },
    exit: { x: 1110, y: 670, r: 32 },
    walls: [
      ...outerWalls(1220, 780),
      { x: 24, y: 260, w: 460, h: 28 },
      { x: 680, y: 260, w: 516, h: 28 },
      { x: 260, y: 500, w: 680, h: 28 },
      { x: 600, y: 24, w: 28, h: 140 },
    ],
    water: [],
    moss: [
      { x: 60, y: 315, w: 480, h: 155 },
      { x: 660, y: 315, w: 490, h: 155 },
      { x: 290, y: 560, w: 620, h: 160 },
    ],
    hazards: [
      { x: 890, y: 95, w: 110, h: 85 },
      { x: 100, y: 600, w: 100, h: 90 },
    ],
    switches: [
      { id: 'sw-24', x: 1095, y: 135, r: 24, doorId: 'door-24', activated: false },
    ],
    doors: [
      { id: 'door-24', x: 940, y: 500, w: 256, h: 28, open: false },
    ],
    hunters: [
      {
        x: 590,
        y: 390,
        speed: 74,
        chaseSpeed: 184,
        patrol: [
          { x: 200, y: 390 },
          { x: 1020, y: 390 },
        ],
      },
    ],
    stalkers: [
      { x: 460, y: 130, speed: 188 },
      { x: 610, y: 650, speed: 188 },
    ],
  },

  {
    id: 25,
    chapter: 4,
    code: 'SEC-25',
    name: 'ÇAPRAZ ATEŞ',
    subtitle: 'İki Avcı dikey ve yatay kesişen yollarda devriye atıyor. Ritimlerini dinle.',
    width: 1240,
    height: 800,
    pebbles: 5,
    lures: 2,
    exitBeaconInterval: 6.2,
    spawn: { x: 110, y: 690 },
    exit: { x: 1130, y: 110, r: 32 },
    walls: [
      ...outerWalls(1240, 800),
      // Four quadrant blocks framing a central crossroad
      { x: 210, y: 180, w: 270, h: 140 },
      { x: 760, y: 180, w: 270, h: 140 },
      { x: 210, y: 480, w: 270, h: 140 },
      { x: 760, y: 480, w: 270, h: 140 },
    ],
    water: [
      { x: 545, y: 335, w: 150, h: 130 },
    ],
    moss: [
      { x: 545, y: 70, w: 150, h: 100 },
      { x: 545, y: 635, w: 150, h: 100 },
      { x: 70, y: 340, w: 110, h: 120 },
      { x: 1060, y: 340, w: 110, h: 120 },
    ],
    hazards: [
      { x: 90, y: 80, w: 90, h: 70 },
      { x: 1060, y: 650, w: 90, h: 70 },
    ],
    switches: [],
    doors: [],
    hunters: [
      {
        x: 620,
        y: 230,
        speed: 78,
        chaseSpeed: 186,
        patrol: [
          { x: 620, y: 110 },
          { x: 620, y: 690 },
        ],
      },
      {
        x: 340,
        y: 400,
        speed: 78,
        chaseSpeed: 186,
        patrol: [
          { x: 140, y: 400 },
          { x: 1100, y: 400 },
        ],
      },
    ],
    stalkers: [
      { x: 895, y: 100, speed: 188 },
    ],
  },

  {
    id: 26,
    chapter: 4,
    code: 'SEC-26',
    name: 'KIZIL DİKENLİK',
    subtitle: 'Karanlıkta tuzak tarlası! Yönlü sonar ile güvenli patikayı haritalamadan adım atma.',
    width: 1260,
    height: 780,
    pebbles: 5,
    lures: 1,
    exitBeaconInterval: 6.0,
    spawn: { x: 100, y: 390 },
    exit: { x: 1160, y: 390, r: 32 },
    walls: [
      ...outerWalls(1260, 780),
      { x: 430, y: 24, w: 28, h: 250 },
      { x: 430, y: 506, w: 28, h: 250 },
      { x: 820, y: 24, w: 28, h: 250 },
      { x: 820, y: 506, w: 28, h: 250 },
    ],
    water: [
      { x: 540, y: 310, w: 170, h: 160 },
    ],
    moss: [
      { x: 545, y: 80, w: 165, h: 135 },
      { x: 545, y: 565, w: 165, h: 135 },
    ],
    hazards: [
      { x: 220, y: 110, w: 110, h: 90 },
      { x: 220, y: 580, w: 110, h: 90 },
      { x: 250, y: 345, w: 95, h: 90 },
      { x: 930, y: 110, w: 110, h: 90 },
      { x: 930, y: 580, w: 110, h: 90 },
      { x: 920, y: 345, w: 95, h: 90 },
    ],
    switches: [
      { id: 'sw-26', x: 630, y: 145, r: 24, doorId: 'door-26', activated: false },
    ],
    doors: [
      { id: 'door-26', x: 820, y: 274, w: 28, h: 232, open: false },
    ],
    hunters: [
      {
        x: 630,
        y: 630,
        speed: 74,
        chaseSpeed: 184,
        patrol: [
          { x: 495, y: 630 },
          { x: 765, y: 630 },
          { x: 765, y: 250 },
          { x: 495, y: 250 },
        ],
      },
    ],
    stalkers: [
      { x: 350, y: 230, speed: 188 },
      { x: 1065, y: 245, speed: 188 },
    ],
  },

  {
    id: 27,
    chapter: 4,
    code: 'SEC-27',
    name: 'HALKA KAPAN',
    subtitle: 'İç halkadaki düğmeye basınca kapılar açılır — ama dış halkadaki avcılar hemen koşar.',
    width: 1260,
    height: 820,
    pebbles: 4,
    lures: 2,
    exitBeaconInterval: 6.2,
    spawn: { x: 110, y: 410 },
    exit: { x: 1150, y: 410, r: 32 },
    walls: [
      ...outerWalls(1260, 820),
      // Inner sanctuary ring with North & South doorways
      { x: 430, y: 210, w: 130, h: 28 },
      { x: 700, y: 210, w: 130, h: 28 },
      { x: 430, y: 582, w: 130, h: 28 },
      { x: 700, y: 582, w: 130, h: 28 },
      { x: 430, y: 238, w: 28, h: 344 },
      { x: 802, y: 238, w: 28, h: 344 },
      // East exit bulkhead
      { x: 1010, y: 24, w: 28, h: 310 },
      { x: 1010, y: 486, w: 28, h: 310 },
    ],
    water: [
      { x: 240, y: 120, w: 135, h: 130 },
      { x: 240, y: 570, w: 135, h: 130 },
    ],
    moss: [
      { x: 520, y: 330, w: 220, h: 160 },
      { x: 870, y: 120, w: 105, h: 120 },
      { x: 870, y: 580, w: 105, h: 120 },
    ],
    hazards: [
      { x: 575, y: 65, w: 110, h: 65 },
      { x: 575, y: 690, w: 110, h: 65 },
    ],
    switches: [
      { id: 'sw-27', x: 630, y: 410, r: 24, doorId: 'door-27', activated: false },
    ],
    doors: [
      { id: 'door-27', x: 1010, y: 334, w: 28, h: 152, open: false },
    ],
    hunters: [
      {
        x: 340,
        y: 410,
        speed: 76,
        chaseSpeed: 186,
        patrol: [
          { x: 340, y: 150 },
          { x: 915, y: 150 },
          { x: 915, y: 670 },
          { x: 340, y: 670 },
        ],
      },
      {
        x: 915,
        y: 410,
        speed: 76,
        chaseSpeed: 186,
        patrol: [
          { x: 915, y: 670 },
          { x: 340, y: 670 },
          { x: 340, y: 150 },
          { x: 915, y: 150 },
        ],
      },
    ],
    stalkers: [
      { x: 630, y: 295, speed: 188 },
    ],
  },

  {
    id: 28,
    chapter: 4,
    code: 'SEC-28',
    name: 'BATIK HAPİSHANE',
    subtitle: 'Hücre bloklarının arasından geç, iki kilidi çöz ve suların içindeki avcıları uyandırma.',
    width: 1300,
    height: 820,
    pebbles: 5,
    lures: 2,
    exitBeaconInterval: 6.4,
    spawn: { x: 105, y: 410 },
    exit: { x: 1195, y: 410, r: 32 },
    walls: [
      ...outerWalls(1300, 820),
      // Upper cell block dividers
      { x: 280, y: 24, w: 26, h: 270 },
      { x: 560, y: 24, w: 26, h: 270 },
      { x: 840, y: 24, w: 26, h: 270 },
      // Lower cell block dividers
      { x: 280, y: 526, w: 26, h: 270 },
      { x: 560, y: 526, w: 26, h: 270 },
      { x: 840, y: 526, w: 26, h: 270 },
      // Exit security wall
      { x: 1060, y: 24, w: 28, h: 310 },
      { x: 1060, y: 486, w: 28, h: 310 },
    ],
    water: [
      { x: 350, y: 345, w: 165, h: 130 },
      { x: 630, y: 345, w: 165, h: 130 },
    ],
    moss: [
      { x: 640, y: 100, w: 140, h: 130 },
      { x: 360, y: 590, w: 140, h: 130 },
      { x: 910, y: 340, w: 110, h: 140 },
    ],
    hazards: [
      { x: 105, y: 95, w: 110, h: 80 },
      { x: 105, y: 645, w: 110, h: 80 },
    ],
    switches: [
      { id: 'sw-28a', x: 425, y: 115, r: 24, doorId: 'door-28a', activated: false },
      { id: 'sw-28b', x: 710, y: 705, r: 24, doorId: 'door-28b', activated: false },
    ],
    doors: [
      { id: 'door-28a', x: 1060, y: 334, w: 28, h: 152, open: false },
      { id: 'door-28b', x: 1114, y: 334, w: 24, h: 152, open: false },
    ],
    hunters: [
      {
        x: 560,
        y: 410,
        speed: 78,
        chaseSpeed: 186,
        patrol: [
          { x: 220, y: 410 },
          { x: 960, y: 410 },
        ],
      },
    ],
    stalkers: [
      { x: 710, y: 165, speed: 188 },
      { x: 425, y: 650, speed: 188 },
      { x: 950, y: 165, speed: 188 },
    ],
  },

  {
    id: 29,
    chapter: 4,
    code: 'SEC-29',
    name: 'KÖR NOKTA',
    subtitle: 'Geniş salonun ortasında hiç duvar yok — sadece yosun, su ve avlanan gölgeler.',
    width: 1240,
    height: 780,
    pebbles: 6,
    lures: 2,
    exitBeaconInterval: 6.2,
    spawn: { x: 105, y: 675 },
    exit: { x: 1135, y: 105, r: 32 },
    walls: [
      ...outerWalls(1240, 780),
      // Only 4 corner cover L-shields
      { x: 240, y: 520, w: 120, h: 28 },
      { x: 240, y: 230, w: 120, h: 28 },
      { x: 880, y: 520, w: 120, h: 28 },
      { x: 880, y: 230, w: 120, h: 28 },
    ],
    water: [
      { x: 510, y: 295, w: 220, h: 190 },
    ],
    moss: [
      { x: 350, y: 315, w: 130, h: 150 },
      { x: 760, y: 315, w: 130, h: 150 },
      { x: 545, y: 90, w: 150, h: 120 },
      { x: 545, y: 570, w: 150, h: 120 },
    ],
    hazards: [
      { x: 120, y: 100, w: 100, h: 80 },
      { x: 1020, y: 600, w: 100, h: 80 },
    ],
    switches: [],
    doors: [],
    hunters: [
      {
        x: 620,
        y: 165,
        speed: 78,
        chaseSpeed: 186,
        patrol: [
          { x: 340, y: 165 },
          { x: 900, y: 165 },
          { x: 900, y: 615 },
          { x: 340, y: 615 },
        ],
      },
      {
        x: 620,
        y: 615,
        speed: 78,
        chaseSpeed: 186,
        patrol: [
          { x: 900, y: 615 },
          { x: 340, y: 615 },
          { x: 340, y: 165 },
          { x: 900, y: 165 },
        ],
      },
    ],
    stalkers: [
      { x: 430, y: 390, speed: 190 },
      { x: 810, y: 390, speed: 190 },
    ],
  },

  {
    id: 30,
    chapter: 4,
    code: 'SEC-30',
    name: 'ZİNCİRLEME YANKI',
    subtitle: 'Dar akustiği olan uzun tünellerde en ufak ses tüm koridoru boydan boya aşar.',
    width: 1320,
    height: 800,
    pebbles: 5,
    lures: 2,
    exitBeaconInterval: 6.4,
    spawn: { x: 105, y: 115 },
    exit: { x: 105, y: 685, r: 32 },
    walls: [
      ...outerWalls(1320, 800),
      // Long horizontal serpentine corridors
      { x: 24, y: 240, w: 1060, h: 28 },
      { x: 236, y: 532, w: 1060, h: 28 },
      // Mid-lane cover alcoves
      { x: 450, y: 350, w: 110, h: 90 },
      { x: 790, y: 350, w: 110, h: 90 },
    ],
    water: [
      { x: 530, y: 70, w: 230, h: 120 },
      { x: 560, y: 605, w: 230, h: 120 },
    ],
    moss: [
      { x: 255, y: 325, w: 145, h: 145 },
      { x: 950, y: 325, w: 145, h: 145 },
    ],
    hazards: [
      { x: 910, y: 90, w: 95, h: 80 },
      { x: 340, y: 625, w: 95, h: 80 },
    ],
    switches: [
      { id: 'sw-30', x: 1210, y: 125, r: 24, doorId: 'door-30', activated: false },
    ],
    doors: [
      { id: 'door-30', x: 236, y: 560, w: 28, h: 216, open: false },
    ],
    hunters: [
      {
        x: 680,
        y: 135,
        speed: 78,
        chaseSpeed: 186,
        patrol: [
          { x: 310, y: 135 },
          { x: 1140, y: 135 },
        ],
      },
      {
        x: 680,
        y: 665,
        speed: 78,
        chaseSpeed: 186,
        patrol: [
          { x: 1150, y: 665 },
          { x: 495, y: 665 },
        ],
      },
    ],
    stalkers: [
      { x: 675, y: 400, speed: 190 },
      { x: 1185, y: 400, speed: 190 },
    ],
  },

  {
    id: 31,
    chapter: 4,
    code: 'SEC-31',
    name: 'ÜÇLÜ KİLİT',
    subtitle: 'Üç ayrı odadaki sarı düğmelerin hepsini açmadan doğu geçidi mühürlü kalır.',
    width: 1340,
    height: 840,
    pebbles: 5,
    lures: 2,
    exitBeaconInterval: 6.5,
    spawn: { x: 110, y: 420 },
    exit: { x: 1235, y: 420, r: 34 },
    walls: [
      ...outerWalls(1340, 840),
      // Three distinct switch alcoves
      { x: 310, y: 24, w: 28, h: 220 },
      { x: 640, y: 24, w: 28, h: 220 },
      { x: 310, y: 596, w: 28, h: 220 },
      { x: 640, y: 596, w: 28, h: 220 },
      { x: 420, y: 360, w: 120, h: 120 },
      { x: 740, y: 360, w: 120, h: 120 },
      // East triple-door vault
      { x: 1030, y: 24, w: 28, h: 310 },
      { x: 1030, y: 506, w: 28, h: 310 },
    ],
    water: [
      { x: 580, y: 350, w: 120, h: 140 },
    ],
    moss: [
      { x: 150, y: 120, w: 120, h: 120 },
      { x: 150, y: 600, w: 120, h: 120 },
      { x: 895, y: 340, w: 105, h: 160 },
    ],
    hazards: [
      { x: 810, y: 90, w: 100, h: 75 },
      { x: 810, y: 675, w: 100, h: 75 },
    ],
    switches: [
      { id: 'sw-31a', x: 480, y: 105, r: 24, doorId: 'door-31a', activated: false },
      { id: 'sw-31b', x: 480, y: 735, r: 24, doorId: 'door-31b', activated: false },
      { id: 'sw-31c', x: 940, y: 120, r: 24, doorId: 'door-31c', activated: false },
    ],
    doors: [
      { id: 'door-31a', x: 1030, y: 334, w: 26, h: 172, open: false },
      { id: 'door-31b', x: 1080, y: 334, w: 24, h: 172, open: false },
      { id: 'door-31c', x: 1128, y: 334, w: 24, h: 172, open: false },
    ],
    hunters: [
      {
        x: 340,
        y: 300,
        speed: 78,
        chaseSpeed: 186,
        patrol: [
          { x: 340, y: 300 },
          { x: 920, y: 300 },
          { x: 920, y: 540 },
          { x: 340, y: 540 },
        ],
      },
      {
        x: 920,
        y: 540,
        speed: 78,
        chaseSpeed: 186,
        patrol: [
          { x: 920, y: 540 },
          { x: 340, y: 540 },
          { x: 340, y: 300 },
          { x: 920, y: 300 },
        ],
      },
    ],
    stalkers: [
      { x: 750, y: 200, speed: 190 },
      { x: 750, y: 640, speed: 190 },
    ],
  },

  {
    id: 32,
    chapter: 4,
    code: 'SEC-32',
    name: 'YANKISIZ TAHT',
    subtitle: 'Bölüm 4 Finali: Dört Stalker ve iki Avcı taht odasını koruyor. Sabırla zamanını bekle.',
    width: 1340,
    height: 840,
    pebbles: 5,
    lures: 2,
    exitBeaconInterval: 6.5,
    spawn: { x: 670, y: 745 },
    exit: { x: 670, y: 95, r: 34 },
    walls: [
      ...outerWalls(1340, 840),
      // Throne aisle colonnade
      { x: 460, y: 210, w: 28, h: 150 },
      { x: 852, y: 210, w: 28, h: 150 },
      { x: 460, y: 480, w: 28, h: 150 },
      { x: 852, y: 480, w: 28, h: 150 },
      // Side sanctuary barriers
      { x: 220, y: 360, w: 120, h: 120 },
      { x: 1000, y: 360, w: 120, h: 120 },
      // North throne vault
      { x: 520, y: 24, w: 28, h: 186 },
      { x: 792, y: 24, w: 28, h: 186 },
    ],
    water: [
      { x: 585, y: 350, w: 170, h: 140 },
    ],
    moss: [
      { x: 320, y: 120, w: 120, h: 130 },
      { x: 900, y: 120, w: 120, h: 130 },
      { x: 320, y: 590, w: 120, h: 130 },
      { x: 900, y: 590, w: 120, h: 130 },
    ],
    hazards: [
      { x: 85, y: 660, w: 105, h: 85 },
      { x: 1150, y: 660, w: 105, h: 85 },
    ],
    switches: [
      { id: 'sw-32a', x: 125, y: 125, r: 24, doorId: 'door-32a', activated: false },
      { id: 'sw-32b', x: 1215, y: 125, r: 24, doorId: 'door-32b', activated: false },
    ],
    doors: [
      { id: 'door-32a', x: 548, y: 186, w: 244, h: 24, open: false },
      { id: 'door-32b', x: 548, y: 142, w: 244, h: 24, open: false },
    ],
    hunters: [
      {
        x: 390,
        y: 420,
        speed: 78,
        chaseSpeed: 188,
        patrol: [
          { x: 390, y: 200 },
          { x: 390, y: 650 },
          { x: 140, y: 560 },
          { x: 140, y: 260 },
        ],
      },
      {
        x: 950,
        y: 420,
        speed: 78,
        chaseSpeed: 188,
        patrol: [
          { x: 950, y: 650 },
          { x: 950, y: 200 },
          { x: 1200, y: 260 },
          { x: 1200, y: 560 },
        ],
      },
    ],
    stalkers: [
      { x: 555, y: 270, speed: 190 },
      { x: 785, y: 270, speed: 190 },
      { x: 555, y: 570, speed: 190 },
      { x: 785, y: 570, speed: 190 },
    ],
  },
];
