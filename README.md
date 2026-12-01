# BlindPing

Karanlıkta yalnızca ses dalgalarıyla (yankı / sonar) yolunu bulduğun bir gizlilik-gerilim oyunu.
Önünü görmek için ses çıkar — ama unutma: **karanlık dinliyor.**

▶ **Oyna:** https://junkbuildd.github.io/blindping/

## Özellikler
- 40 sektörlük kampanya (5 bölüm)
- **Günlük Kaçış:** Türkiye saatine göre her gün herkes için aynı, rastgele üretilen labirent; haftanın gününe göre zorluk, kapı–düğme bulmacaları
- **Derece sistemi:** hedef süre, ölümsüz ve sessiz (≤4 yankı) — her hedef bir yıldız
- **Çevrimiçi sıralama:** her bölüm ve her gün için ilk 10 (önce yıldız, sonra süre)
- Dahili harita editörü, 3D yönlü ses (kulaklık önerilir)

## Kontroller
| Tuş | Eylem |
|---|---|
| WASD / Oklar | Yürü |
| SHIFT | Sessiz yürü |
| SPACE | Yankı (etrafa sonar) |
| E / Sağ tık | Yönlü sonar |
| F / Sol tık | Taş at |
| G | Yem kapsülü |
| C | Nefesini tut |
| R | Bölümü yeniden başlat |
| M | Sesi kapat/aç |

## Yerelde çalıştırma
Node.js 18+ yeterli, paket kurulumu gerekmez:
```bash
node server.mjs
```
Sonra tarayıcıda `http://127.0.0.1:4173`.
