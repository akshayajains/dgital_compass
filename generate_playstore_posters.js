import puppeteer from 'puppeteer-core';
import path from 'path';
import fs from 'fs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const REAL_DIR = path.resolve('marketing', 'real_screenshots');
const OUT_DIR = path.resolve('marketing', 'playstore_posters');

if (!fs.existsSync(OUT_DIR)) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
}

const SLIDES = [
  {
    fileName: 'playstore_slide_1_compass_gold.png',
    realImage: '01_real_compass_shahi_gold.png',
    badge: '★ 100% OFFLINE • NO ADS • MILITARY GRADE',
    titleEn: 'PRECISION 360° DIGITAL COMPASS',
    subHi: 'सटीक 360° डिजिटल कंपास • True North & GPS Telemetry',
    accent: '#F59E0B'
  },
  {
    fileName: 'playstore_slide_2_vedic_mandala.png',
    realImage: '02_real_compass_vedic_mandala.png',
    badge: '★ SACRED VEDIC MANDALA • 32 DEVTA PADAS',
    titleEn: '16 VASTU ZONES & DEVTA PADAS',
    subHi: '16 वास्तु दिशाएं व 32 देवता पद चक्र • Main Door Checker',
    accent: '#10B981'
  },
  {
    fileName: 'playstore_slide_3_daily_choghadiya.png',
    realImage: '03_real_daily_choghadiya_card.png',
    badge: '★ LIVE AUSPICIOUS TIMINGS • 1-TAP SHARE',
    titleEn: 'DAILY CHOGHADIYA & RAHU KAAL',
    subHi: 'दैनिक शुभ चौघड़िया, राहु काल समय व व्हाट्सएप स्टेटस शेयर',
    accent: '#F59E0B'
  },
  {
    fileName: 'playstore_slide_4_vastu_audit.png',
    realImage: '04_real_vastu_audit_scorecard.png',
    badge: '★ 1-TAP HOME VASTU KUNDALI CERTIFICATE',
    titleEn: 'HOME VASTU AUDIT & SCORECARD',
    subHi: 'घर का संपूर्ण वास्तु परीक्षण, कक्ष दोष निवारण व सर्टिफिकेट',
    accent: '#06B6D4'
  },
  {
    fileName: 'playstore_slide_5_spirit_level.png',
    realImage: '05_real_spirit_bubble_level.png',
    badge: '★ 0.1° TILT ACCURACY • DUAL-AXIS 3D',
    titleEn: 'DUAL-AXIS SPIRIT & BUBBLE LEVEL',
    subHi: 'परफेक्ट स्पिरिट व वाटर लेवल • Haptic Flat Audio Snap',
    accent: '#10B981'
  },
  {
    fileName: 'playstore_slide_6_royal_themes.png',
    realImage: '06_real_theme_selector.png',
    badge: '★ 10+ LUXURY DIALS • 24x7 HOME WIDGET',
    titleEn: 'ROYAL THEMES & HOME SCREEN WIDGET',
    subHi: 'शाही गोल्ड, चंदन व वैदिक मंडल थीम्स + लाइव विजेट',
    accent: '#EC4899'
  }
];

async function run() {
  console.log('Launching Chrome for poster generation...');
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });

  for (const slide of SLIDES) {
    const imgPath = path.join(REAL_DIR, slide.realImage);
    if (!fs.existsSync(imgPath)) {
      console.warn(`File not found: ${imgPath}`);
      continue;
    }

    const base64Img = fs.readFileSync(imgPath).toString('base64');
    const imgSrc = `data:image/png;base64,${base64Img}`;

    const html = `
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1080px;
    height: 1920px;
    background: radial-gradient(circle at 50% 15%, #241A0B 0%, #0F0A04 60%, #050301 100%);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans Devanagari", sans-serif;
    color: #FAF3E8;
    display: flex;
    flex-direction: column;
    align-items: center;
    position: relative;
    overflow: hidden;
  }

  /* Decorative Ambient Glow */
  .glow-top {
    position: absolute;
    top: -120px;
    left: 50%;
    transform: translateX(-50%);
    width: 600px;
    height: 350px;
    background: radial-gradient(circle, ${slide.accent}33 0%, transparent 70%);
    filter: blur(60px);
    pointer-events: none;
  }

  /* Upper Banner */
  .header-container {
    padding-top: 65px;
    padding-left: 40px;
    padding-right: 40px;
    text-align: center;
    z-index: 10;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .badge {
    display: inline-flex;
    align-items: center;
    padding: 8px 24px;
    border-radius: 9999px;
    background: rgba(245, 158, 11, 0.12);
    border: 1.5px solid ${slide.accent}66;
    color: ${slide.accent};
    font-size: 17px;
    font-weight: 900;
    letter-spacing: 1.5px;
    margin-bottom: 16px;
    box-shadow: 0 4px 15px rgba(0,0,0,0.4);
  }

  .title {
    font-size: 40px;
    font-weight: 900;
    letter-spacing: 1.5px;
    color: #FFFFFF;
    text-transform: uppercase;
    text-shadow: 0 3px 12px rgba(0,0,0,0.8);
    line-height: 1.15;
  }

  .subtext {
    font-size: 24px;
    font-weight: 700;
    color: #E6D2B5;
    margin-top: 10px;
    letter-spacing: 0.3px;
    line-height: 1.3;
  }

  /* Phone Mockup Frame */
  .mockup-wrapper {
    margin-top: 45px;
    width: 840px;
    height: 1580px;
    background: #140E06;
    border-radius: 48px;
    padding: 10px;
    border: 7px solid #382715;
    box-shadow: 0 25px 80px rgba(0, 0, 0, 0.9), 0 0 50px ${slide.accent}22;
    position: relative;
    overflow: hidden;
  }

  .camera-notch {
    position: absolute;
    top: 20px;
    left: 50%;
    transform: translateX(-50%);
    width: 140px;
    height: 28px;
    background: #000;
    border-radius: 20px;
    z-index: 50;
    box-shadow: 0 2px 8px rgba(0,0,0,0.8);
  }

  .phone-screen {
    width: 100%;
    height: 100%;
    border-radius: 38px;
    overflow: hidden;
    position: relative;
    background: #0D0803;
  }

  .screenshot-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: top center;
    display: block;
  }
</style>
</head>
<body>
  <div class="glow-top"></div>
  
  <div class="header-container">
    <div class="badge">${slide.badge}</div>
    <div class="title">${slide.titleEn}</div>
    <div class="subtext">${slide.subHi}</div>
  </div>

  <div class="mockup-wrapper">
    <div class="camera-notch"></div>
    <div class="phone-screen">
      <img class="screenshot-img" src="${imgSrc}" />
    </div>
  </div>
</body>
</html>
    `;

    await page.setContent(html, { waitUntil: 'load' });
    const outPath = path.join(OUT_DIR, slide.fileName);
    console.log(`Rendering Play Store Showcase Poster: ${slide.fileName}...`);
    await page.screenshot({ path: outPath, type: 'png' });
  }

  await browser.close();
  console.log('All Play Store showcase posters generated successfully in:', OUT_DIR);
}

run().catch(err => {
  console.error('Error generating posters:', err);
  process.exit(1);
});
