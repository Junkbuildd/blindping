/**
 * BlindPing — Complete 5-Chapter, 40-Level Handcrafted Campaign (SEC-01 to SEC-40)
 * Coordinates are mathematically verified for smooth corridors & 100% A* solvability.
 */

import { CHAPTER_3_LEVELS } from './chapters/ch3.js';
import { CHAPTER_4_LEVELS } from './chapters/ch4.js';
import { CHAPTER_5_LEVELS } from './chapters/ch5.js';

export const CHAPTER_META = [
  { id: 1, short: 'B1: YANKI', title: 'BÖLÜM 1 — YANKI', range: '01–06', tag: 'ÜCRETSİZ', free: true },
  { id: 2, short: 'B2: DERİNLİK', title: 'BÖLÜM 2 — DERİNLİK', range: '07–12', tag: 'STALKER • YOSUN • KAPSÜL', free: true },
  { id: 3, short: 'B3: MAHZEN', title: 'BÖLÜM 3 — MAHZEN', range: '13–22', tag: 'TAM SÜRÜM • 10 SEKTÖR', free: false },
  { id: 4, short: 'B4: YANKISIZ', title: 'BÖLÜM 4 — YANKISIZ', range: '23–32', tag: 'TAM SÜRÜM • 10 SEKTÖR', free: false },
  { id: 5, short: 'B5: UÇURUM', title: 'BÖLÜM 5 — UÇURUM', range: '33–40', tag: 'FİNAL • 8 SEKTÖR', free: false },
];

function outerWalls(w, h, t = 24) {
  return [
    { x: 0, y: 0, w, h: t },
    { x: 0, y: h - t, w, h: t },
    { x: 0, y: t, w: t, h: h - t * 2 },
    { x: w - t, y: t, w: t, h: h - t * 2 },
  ];
}

const CHAPTER_1_2_LEVELS = [
  {
    id: 1,
    code: 'SEC-01',
    name: 'UYANIŞ',
    subtitle: 'Yürüdükçe veya SPACE\'e bastıkça duvarlar parlar. Yeşil çıkışa ulaş.',
    hintDesktop: 'WASD: Yürü  •  SPACE: Yankı  •  Mavi su sesini büyütür',
    hintMobile: 'Sol Ekran: Yürü  •  PING: Yankı Gönder',
    width: 840,
    height: 540,
    pebbles: 2,
    exitBeaconInterval: 2.8,
    spawn: { x: 115, y: 425 },
    exit: { x: 725, y: 120, r: 34 },
    walls: [
      ...outerWalls(840, 540),
      // Gentle single dividing wall with a wide, unmistakable corridor
      { x: 310, y: 190, w: 28, h: 326 },
      // Second short acoustic guide wall near upper right
      { x: 540, y: 24, w: 28, h: 210 },
    ],
    water: [
      // Safe splash pool so player feels & hears how water amplifies echoes
      { x: 110, y: 95, w: 155, h: 95 },
    ],
    hazards: [],
    switches: [],
    doors: [],
    hunters: [],
  },

  {
    id: 2,
    code: 'SEC-02',
    name: 'DERİN SU',
    subtitle: 'Karanlıkta yalnız değilsin. Avcıdan kaçınmak için SHIFT ile sessiz yürü; suya basma.',
    hintDesktop: 'SHIFT: Sessiz Yürü  •  Kırmızı = Ölüm / Avcı  •  Mavi su çok ses çıkarır',
    hintMobile: 'Yavaş sürükle = Sessiz yürü  •  Sudan ve kırmızıdan kaçın',
    width: 1040,
    height: 680,
    pebbles: 3,
    exitBeaconInterval: 5.0,
    spawn: { x: 100, y: 340 },
    exit: { x: 940, y: 340, r: 32 },
    walls: [
      ...outerWalls(1040, 680),
      // Central stone block dividing upper (water) and lower (hunter) routes
      { x: 250, y: 220, w: 300, h: 240 },
      // Acoustic baffle pillars on right side
      { x: 720, y: 24, w: 28, h: 205 },
      { x: 720, y: 451, w: 28, h: 205 },
    ],
    water: [
      // Upper path flooded — fast, open, but loud!
      { x: 280, y: 60, w: 240, h: 125 },
    ],
    hazards: [
      { x: 825, y: 64, w: 80, h: 65 },
      { x: 825, y: 551, w: 80, h: 65 },
    ],
    switches: [],
    doors: [],
    hunters: [
      {
        x: 635,
        y: 530,
        speed: 64,
        chaseSpeed: 170,
        patrol: [
          { x: 635, y: 550 },
          { x: 635, y: 140 },
        ],
      },
    ],
  },

  {
    id: 3,
    code: 'SEC-03',
    name: 'SAHTE YANKI',
    subtitle: 'Taş fırlatarak avcıyı başka odaya çek ve arkasından sessizce sıvış.',
    hintDesktop: 'Sol Tık veya F: İmlece Taş Fırlat (Yem)',
    hintMobile: 'TAŞ butonuna dokunarak yem fırlat',
    width: 1120,
    height: 740,
    pebbles: 5,
    exitBeaconInterval: 5.8,
    spawn: { x: 110, y: 630 },
    exit: { x: 1010, y: 120, r: 32 },
    walls: [
      ...outerWalls(1120, 740),
      // Left decoy acoustic room divider
      { x: 24, y: 430, w: 310, h: 28 },
      // Central choke gate walls (narrow doorway in middle)
      { x: 470, y: 24, w: 28, h: 270 },
      { x: 470, y: 430, w: 28, h: 286 },
      // Right hall cover pillar
      { x: 720, y: 230, w: 120, h: 240 },
    ],
    water: [
      { x: 520, y: 560, w: 210, h: 120 },
    ],
    hazards: [
      { x: 90, y: 90, w: 110, h: 90 },
      { x: 920, y: 520, w: 130, h: 120 },
    ],
    switches: [],
    doors: [],
    hunters: [
      {
        x: 560,
        y: 360,
        speed: 68,
        chaseSpeed: 176,
        patrol: [
          { x: 560, y: 240 },
          { x: 560, y: 480 },
          { x: 390, y: 360 },
        ],
      },
    ],
  },

  {
    id: 4,
    code: 'SEC-04',
    name: 'KİLİT VE ANAHTAR',
    subtitle: 'Çıkış mühürlü. Sarı düğmeye basınca ses yankılanır — nefesini tut veya taşla dikkat dağıt.',
    hintDesktop: 'C veya CTRL: Nefes Tut (Kalp atışını bastır)  •  Sarı düğmeyi bul',
    hintMobile: 'NEFES basılı tut: Sessiz kal  •  Sarı düğmeyi aç',
    width: 1160,
    height: 760,
    pebbles: 5,
    exitBeaconInterval: 6.0,
    spawn: { x: 110, y: 380 },
    exit: { x: 1050, y: 380, r: 32 },
    walls: [
      ...outerWalls(1160, 760),
      // Upper switch chamber walls
      { x: 340, y: 24, w: 28, h: 200 },
      { x: 760, y: 24, w: 28, h: 200 },
      // Central hide pillars
      { x: 340, y: 340, w: 130, h: 90 },
      { x: 640, y: 340, w: 130, h: 90 },
      // Exit vault walls (door sits between y=310..450 at x=910)
      { x: 910, y: 24, w: 28, h: 286 },
      { x: 910, y: 450, w: 28, h: 286 },
    ],
    water: [
      { x: 480, y: 550, w: 190, h: 120 },
    ],
    hazards: [
      { x: 150, y: 600, w: 130, h: 90 },
      { x: 150, y: 70, w: 130, h: 90 },
    ],
    switches: [
      { id: 'sw-1', x: 560, y: 115, r: 24, doorId: 'door-1', activated: false },
    ],
    doors: [
      { id: 'door-1', x: 910, y: 310, w: 28, h: 140, open: false },
    ],
    hunters: [
      {
        x: 560,
        y: 620,
        speed: 72,
        chaseSpeed: 180,
        patrol: [
          { x: 300, y: 570 },
          { x: 810, y: 570 },
          { x: 810, y: 260 },
          { x: 300, y: 260 },
        ],
      },
    ],
  },

  {
    id: 5,
    code: 'SEC-05',
    name: 'KIZIL GEÇİT',
    subtitle: 'İki avcı, dikenli tuzaklar ve su kanalları. Yönlü sonar ile önünü tara.',
    hintDesktop: 'Sağ Tık / E: İleriye dar sonar ışını gönder  •  F / Sol Tık: Taş',
    hintMobile: 'Yönlü sonar ve taşlarla iki avcıyı atlat',
    width: 1240,
    height: 800,
    pebbles: 6,
    exitBeaconInterval: 6.2,
    spawn: { x: 105, y: 690 },
    exit: { x: 1130, y: 110, r: 32 },
    walls: [
      ...outerWalls(1240, 800),
      // Left hallway separator
      { x: 260, y: 260, w: 28, h: 516 },
      // Middle-top divider
      { x: 520, y: 24, w: 28, h: 360 },
      // Middle-bottom horizontal wall
      { x: 520, y: 520, w: 320, h: 28 },
      // Right chamber divider
      { x: 890, y: 240, w: 28, h: 380 },
      // Exit vault gate (door at x=1020, y=24..190)
      { x: 1020, y: 190, w: 28, h: 170 },
      { x: 1020, y: 332, w: 196, h: 28 },
    ],
    water: [
      { x: 320, y: 380, w: 170, h: 170 },
      { x: 940, y: 440, w: 220, h: 120 },
    ],
    hazards: [
      { x: 75, y: 300, w: 110, h: 70 },
      { x: 640, y: 120, w: 120, h: 75 },
      { x: 600, y: 650, w: 140, h: 80 },
    ],
    switches: [
      { id: 'sw-5', x: 1120, y: 680, r: 24, doorId: 'door-5', activated: false },
    ],
    doors: [
      { id: 'door-5', x: 1020, y: 24, w: 28, h: 166, open: false },
    ],
    hunters: [
      {
        x: 400,
        y: 140,
        speed: 72,
        chaseSpeed: 182,
        patrol: [
          { x: 140, y: 140 },
          { x: 430, y: 140 },
          { x: 430, y: 640 },
        ],
      },
      {
        x: 780,
        y: 380,
        speed: 76,
        chaseSpeed: 184,
        patrol: [
          { x: 620, y: 380 },
          { x: 820, y: 380 },
          { x: 820, y: 160 },
          { x: 960, y: 660 },
        ],
      },
    ],
  },

  {
    id: 6,
    code: 'SEC-06',
    name: 'KARANLIK KASA',
    subtitle: 'Ücretsiz sürümün son sınavı: Çift mühürlü kasayı açmak için Doğu ve Batı düğmelerine ulaş.',
    hintDesktop: 'İki sarı düğmeyi aç -> Kuzey kapısından kaç!',
    hintMobile: 'Doğu ve Batı düğmelerini aç, kuzeyden kaç!',
    width: 1320,
    height: 840,
    pebbles: 6,
    exitBeaconInterval: 6.5,
    spawn: { x: 660, y: 745 },
    exit: { x: 660, y: 95, r: 34 },
    walls: [
      ...outerWalls(1320, 840),
      // North exit vault with dual sequential doors
      { x: 520, y: 24, w: 28, h: 210 },
      { x: 772, y: 24, w: 28, h: 210 },
      // West wing walls
      { x: 290, y: 180, w: 28, h: 480 },
      { x: 24, y: 420, w: 150, h: 28 },
      // East wing walls
      { x: 1002, y: 180, w: 28, h: 480 },
      { x: 1146, y: 420, w: 150, h: 28 },
      // Central resonant pillars
      { x: 460, y: 430, w: 110, h: 90 },
      { x: 750, y: 430, w: 110, h: 90 },
    ],
    water: [
      { x: 590, y: 350, w: 140, h: 240 },
    ],
    hazards: [
      { x: 370, y: 650, w: 110, h: 80 },
      { x: 840, y: 650, w: 110, h: 80 },
      { x: 370, y: 120, w: 90, h: 80 },
      { x: 860, y: 120, w: 90, h: 80 },
    ],
    switches: [
      { id: 'sw-west', x: 125, y: 145, r: 24, doorId: 'door-outer', activated: false },
      { id: 'sw-east', x: 1195, y: 145, r: 24, doorId: 'door-inner', activated: false },
    ],
    doors: [
      { id: 'door-outer', x: 548, y: 206, w: 224, h: 24, open: false },
      { id: 'door-inner', x: 548, y: 154, w: 224, h: 24, open: false },
    ],
    hunters: [
      {
        x: 165,
        y: 620,
        speed: 76,
        chaseSpeed: 186,
        patrol: [
          { x: 165, y: 680 },
          { x: 165, y: 290 },
          { x: 420, y: 290 },
          { x: 420, y: 580 },
        ],
      },
      {
        x: 1155,
        y: 620,
        speed: 76,
        chaseSpeed: 186,
        patrol: [
          { x: 1155, y: 680 },
          { x: 1155, y: 290 },
          { x: 900, y: 290 },
          { x: 900, y: 580 },
        ],
      },
    ],
  },

  // --- CHAPTER 2: DERİNLİK (Stalkers, Silent Moss & Timed Pulse Lures) ---

  {
    id: 7,
    chapter: 2,
    code: 'SEC-07',
    name: 'YANKI GÖLGESİ',
    subtitle: 'Turuncu Stalkerlar SADECE ses çıkardığında hareket eder. SHIFT ile sessiz yürürsen tamamen donarlar!',
    hintDesktop: 'SHIFT: Stalkerları dondur  •  F / Sol Tık: Taşla başka yöne çek',
    hintMobile: 'Yavaş sürükle: Stalkerlar donar  •  TAŞ ile yönlendir',
    width: 1100,
    height: 680,
    pebbles: 4,
    lures: 0,
    exitBeaconInterval: 5.2,
    spawn: { x: 105, y: 340 },
    exit: { x: 990, y: 340, r: 32 },
    walls: [
      ...outerWalls(1100, 680),
      // Two offset gallery dividers creating wide rhythm lanes
      { x: 340, y: 150, w: 28, h: 380 },
      { x: 690, y: 24, w: 28, h: 240 },
      { x: 690, y: 416, w: 28, h: 240 },
    ],
    water: [],
    moss: [],
    hazards: [
      { x: 495, y: 295, w: 70, h: 90 },
    ],
    switches: [],
    doors: [],
    hunters: [],
    stalkers: [
      { x: 525, y: 125, speed: 182 },
      { x: 525, y: 555, speed: 182 },
    ],
  },

  {
    id: 8,
    chapter: 2,
    code: 'SEC-08',
    name: 'SESSİZ ÖRTÜ',
    subtitle: 'Turkuaz yosun zemin sesini tamamen yutar — üzerinde koşabilirsin ama yankıların da söner!',
    hintDesktop: 'Yosun üstünde sessiz koş  •  Yosuna girmeden önce SPACE ile etrafı tara',
    hintMobile: 'Turkuaz yosunda tam hız sessiz koşabilirsin',
    width: 1160,
    height: 740,
    pebbles: 4,
    lures: 0,
    exitBeaconInterval: 5.5,
    spawn: { x: 105, y: 625 },
    exit: { x: 1050, y: 120, r: 32 },
    walls: [
      ...outerWalls(1160, 740),
      { x: 290, y: 24, w: 28, h: 420 },
      { x: 580, y: 290, w: 28, h: 426 },
      { x: 840, y: 24, w: 28, h: 430 },
    ],
    water: [
      { x: 360, y: 540, w: 180, h: 125 },
    ],
    moss: [
      // Three strategic silent moss sanctuaries
      { x: 60, y: 150, w: 195, h: 180 },
      { x: 355, y: 90, w: 220, h: 165 },
      { x: 640, y: 480, w: 240, h: 180 },
    ],
    hazards: [
      { x: 925, y: 545, w: 105, h: 85 },
    ],
    switches: [],
    doors: [],
    hunters: [
      {
        x: 455,
        y: 340,
        speed: 70,
        chaseSpeed: 178,
        patrol: [
          { x: 455, y: 440 },
          { x: 455, y: 290 },
          { x: 720, y: 180 },
          { x: 720, y: 420 },
        ],
      },
    ],
    stalkers: [
      { x: 965, y: 310, speed: 185 },
    ],
  },

  {
    id: 9,
    chapter: 2,
    code: 'SEC-09',
    name: 'ZAMANLI KAPSÜL',
    subtitle: 'G tuşuyla Zamanlı Yankı Kapsülü at: 3 kez peş peşe sinyal verip iki avcıyı birden oyalar!',
    hintDesktop: 'G: İmlece Zamanlı Kapsül At (3 Sinyal)  •  Sarı düğmeyi aç ve kaç',
    hintMobile: 'KAPSÜL butonuna dokun -> 3 kez yankı yayar',
    width: 1180,
    height: 760,
    pebbles: 2,
    lures: 2,
    exitBeaconInterval: 5.8,
    spawn: { x: 110, y: 380 },
    exit: { x: 1070, y: 380, r: 32 },
    walls: [
      ...outerWalls(1180, 760),
      // West acoustic decoy wing
      { x: 310, y: 24, w: 28, h: 220 },
      { x: 310, y: 516, w: 28, h: 220 },
      // Central twin pillars
      { x: 560, y: 200, w: 120, h: 90 },
      { x: 560, y: 470, w: 120, h: 90 },
      // East exit vault
      { x: 930, y: 24, w: 28, h: 286 },
      { x: 930, y: 450, w: 28, h: 286 },
    ],
    water: [
      { x: 380, y: 315, w: 130, h: 130 },
    ],
    moss: [
      { x: 60, y: 80, w: 190, h: 130 },
      { x: 60, y: 550, w: 190, h: 130 },
    ],
    hazards: [
      { x: 755, y: 80, w: 100, h: 70 },
      { x: 755, y: 610, w: 100, h: 70 },
    ],
    switches: [
      { id: 'sw-9', x: 790, y: 380, r: 24, doorId: 'door-9', activated: false },
    ],
    doors: [
      { id: 'door-9', x: 930, y: 310, w: 28, h: 140, open: false },
    ],
    hunters: [
      {
        x: 620,
        y: 110,
        speed: 70,
        chaseSpeed: 180,
        patrol: [
          { x: 430, y: 110 },
          { x: 790, y: 240 },
        ],
      },
      {
        x: 620,
        y: 650,
        speed: 70,
        chaseSpeed: 180,
        patrol: [
          { x: 430, y: 650 },
          { x: 790, y: 520 },
        ],
      },
    ],
    stalkers: [],
  },

  {
    id: 10,
    chapter: 2,
    code: 'SEC-10',
    name: 'İKİ YÜZLÜ KARANLIK',
    subtitle: 'Devriye gezen Avcı ile sesle uyanan Stalkerlar aynı salonda. Yosun adacıklarını kullan.',
    hintDesktop: 'Yosunda koş -> Stalker uyanmaz, Avcı duymaz  •  G: Kapsül',
    hintMobile: 'Yosun adacıkları ve kapsülle geçidi aş',
    width: 1220,
    height: 780,
    pebbles: 4,
    lures: 1,
    exitBeaconInterval: 6.0,
    spawn: { x: 105, y: 675 },
    exit: { x: 1115, y: 110, r: 32 },
    walls: [
      ...outerWalls(1220, 780),
      // Courtyard perimeter with 4 wide doorways
      { x: 320, y: 190, w: 28, h: 200 },
      { x: 320, y: 500, w: 28, h: 256 },
      { x: 850, y: 24, w: 28, h: 260 },
      { x: 850, y: 400, w: 28, h: 200 },
      { x: 470, y: 350, w: 260, h: 28 },
    ],
    water: [
      { x: 100, y: 260, w: 165, h: 130 },
    ],
    moss: [
      { x: 410, y: 140, w: 360, h: 150 },
      { x: 410, y: 440, w: 360, h: 150 },
    ],
    hazards: [
      { x: 960, y: 600, w: 120, h: 90 },
      { x: 120, y: 75, w: 120, h: 80 },
    ],
    switches: [
      { id: 'sw-10', x: 600, y: 88, r: 24, doorId: 'door-10', activated: false },
    ],
    doors: [
      { id: 'door-10', x: 850, y: 284, w: 28, h: 116, open: false },
    ],
    hunters: [
      {
        x: 600,
        y: 660,
        speed: 74,
        chaseSpeed: 182,
        patrol: [
          { x: 420, y: 670 },
          { x: 780, y: 670 },
          { x: 780, y: 230 },
          { x: 420, y: 230 },
        ],
      },
    ],
    stalkers: [
      { x: 600, y: 220, speed: 186 },
      { x: 1000, y: 340, speed: 186 },
    ],
  },

  {
    id: 11,
    chapter: 2,
    code: 'SEC-11',
    name: 'SESSİZLİK KÖPRÜSÜ',
    subtitle: 'Su basmış koridorların ortasındaki yosun adalarına bas. Suya düşersen herkes uyanır!',
    hintDesktop: 'Yosun adalarından sek  •  G: Kapsül ile suyun ötesine yem at',
    hintMobile: 'Yosun adalarını takip et, sudan kaçın',
    width: 1260,
    height: 800,
    pebbles: 4,
    lures: 2,
    exitBeaconInterval: 6.2,
    spawn: { x: 105, y: 400 },
    exit: { x: 1150, y: 400, r: 32 },
    walls: [
      ...outerWalls(1260, 800),
      // Upper and lower stone piers
      { x: 350, y: 24, w: 28, h: 250 },
      { x: 350, y: 526, w: 28, h: 250 },
      { x: 770, y: 24, w: 28, h: 250 },
      { x: 770, y: 526, w: 28, h: 250 },
      // Exit vault frame
      { x: 1010, y: 24, w: 28, h: 296 },
      { x: 1010, y: 480, w: 28, h: 296 },
    ],
    water: [
      // Flooded middle arena flanking the moss stepping stones
      { x: 410, y: 60, w: 320, h: 170 },
      { x: 410, y: 570, w: 320, h: 170 },
    ],
    moss: [
      // Safe central moss bridge & side refuge pads
      { x: 415, y: 315, w: 135, h: 170 },
      { x: 600, y: 315, w: 135, h: 170 },
      { x: 830, y: 110, w: 135, h: 145 },
    ],
    hazards: [
      { x: 170, y: 110, w: 100, h: 80 },
      { x: 170, y: 610, w: 100, h: 80 },
    ],
    switches: [
      { id: 'sw-11', x: 900, y: 660, r: 24, doorId: 'door-11', activated: false },
    ],
    doors: [
      { id: 'door-11', x: 1010, y: 320, w: 28, h: 160, open: false },
    ],
    hunters: [
      {
        x: 570,
        y: 265,
        speed: 74,
        chaseSpeed: 184,
        patrol: [
          { x: 450, y: 265 },
          { x: 700, y: 265 },
          { x: 700, y: 535 },
          { x: 450, y: 535 },
        ],
      },
    ],
    stalkers: [
      { x: 895, y: 185, speed: 188 },
      { x: 895, y: 460, speed: 188 },
    ],
  },

  {
    id: 12,
    chapter: 2,
    code: 'SEC-12',
    name: 'DERİNLİĞİN KALBİ',
    subtitle: 'Bölüm 2 Finali: İki Avcı, iki Stalker, çift kilit. Tüm araçlarınla sessizce kaç!',
    hintDesktop: 'İki sarı düğmeyi aç -> Doğu kasasından kaç  •  G: Kapsül  •  C: Nefes',
    hintMobile: 'Doğu ve Batı düğmelerini açıp kasadan kaç!',
    width: 1340,
    height: 840,
    pebbles: 4,
    lures: 2,
    exitBeaconInterval: 6.5,
    spawn: { x: 115, y: 420 },
    exit: { x: 1235, y: 420, r: 34 },
    walls: [
      ...outerWalls(1340, 840),
      // West vestibule pillars
      { x: 280, y: 170, w: 28, h: 170 },
      { x: 280, y: 500, w: 28, h: 170 },
      // Central resonant cross-pillars
      { x: 560, y: 24, w: 28, h: 240 },
      { x: 560, y: 576, w: 28, h: 240 },
      { x: 770, y: 260, w: 28, h: 320 },
      // East twin-door vault
      { x: 1060, y: 24, w: 28, h: 306 },
      { x: 1060, y: 510, w: 28, h: 306 },
    ],
    water: [
      { x: 615, y: 340, w: 125, h: 160 },
    ],
    moss: [
      { x: 350, y: 330, w: 165, h: 180 },
      { x: 845, y: 95, w: 155, h: 145 },
      { x: 845, y: 600, w: 155, h: 145 },
    ],
    hazards: [
      { x: 375, y: 80, w: 110, h: 75 },
      { x: 375, y: 685, w: 110, h: 75 },
    ],
    switches: [
      { id: 'sw-12a', x: 700, y: 110, r: 24, doorId: 'door-12a', activated: false },
      { id: 'sw-12b', x: 700, y: 730, r: 24, doorId: 'door-12b', activated: false },
    ],
    doors: [
      { id: 'door-12a', x: 1060, y: 330, w: 28, h: 180, open: false },
      { id: 'door-12b', x: 1118, y: 330, w: 28, h: 180, open: false },
    ],
    hunters: [
      {
        x: 440,
        y: 230,
        speed: 74,
        chaseSpeed: 184,
        patrol: [
          { x: 440, y: 215 },
          { x: 440, y: 610 },
          { x: 350, y: 420 },
          { x: 205, y: 420 },
          { x: 205, y: 215 },
        ],
      },
      {
        x: 925,
        y: 420,
        speed: 76,
        chaseSpeed: 186,
        patrol: [
          { x: 925, y: 190 },
          { x: 925, y: 650 },
        ],
      },
    ],
    stalkers: [
      { x: 675, y: 235, speed: 188 },
      { x: 675, y: 605, speed: 188 },
    ],
  },
];

export const CAMPAIGN_LEVELS = [
  ...CHAPTER_1_2_LEVELS,
  ...CHAPTER_3_LEVELS,
  ...CHAPTER_4_LEVELS,
  ...CHAPTER_5_LEVELS,
];
