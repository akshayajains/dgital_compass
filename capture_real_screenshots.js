import puppeteer from 'puppeteer-core';
import http from 'http';
import path from 'path';
import fs from 'fs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DIST_DIR = path.resolve('dist');
const OUT_DIR = path.resolve('marketing', 'real_screenshots');
const PORT = 5199;

if (!fs.existsSync(OUT_DIR)) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
}

// Simple static file server for dist/
function startServer() {
  const MIME_TYPES = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2'
  };

  const server = http.createServer((req, res) => {
    let reqPath = req.url.split('?')[0];
    if (reqPath === '/' || reqPath === '') reqPath = '/index.html';
    const filePath = path.join(DIST_DIR, reqPath);

    fs.readFile(filePath, (err, data) => {
      if (err) {
        // Fallback to index.html for SPA routing
        fs.readFile(path.join(DIST_DIR, 'index.html'), (e, indexData) => {
          if (e) {
            res.writeHead(404);
            res.end('Not Found');
          } else {
            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end(indexData);
          }
        });
        return;
      }
      const ext = path.extname(filePath);
      const mime = MIME_TYPES[ext] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': mime });
      res.end(data);
    });
  });

  return new Promise(resolve => server.listen(PORT, () => resolve(server)));
}

async function run() {
  console.log(`Starting local server on http://localhost:${PORT}...`);
  const server = await startServer();
  console.log('Local server started.');

  console.log('Launching Chrome from:', CHROME_PATH);
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-gpu',
      '--enable-features=NetworkService,NetworkServiceInProcess'
    ]
  });

  const page = await browser.newPage();

  // Pixel-perfect phone viewport: 412x915 @ 2.625 scale -> 1080x2400
  await page.setViewport({
    width: 412,
    height: 890,
    deviceScaleFactor: 2.625,
    isMobile: true,
    hasTouch: true
  });

  // Emulate Ujjain (sacred prime meridian of Vedic astronomy)
  const context = browser.defaultBrowserContext();
  await context.overridePermissions(`http://localhost:${PORT}`, ['geolocation']);
  await page.setGeolocation({
    latitude: 23.1765,
    longitude: 75.7885,
    accuracy: 8
  });

  // Pre-seed localStorage to bypass intro/tour and set default state
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('com.spiritual.compass.has_seen_onboarding', 'true');
    localStorage.setItem('com.spiritual.compass.has_rated', 'true');
    localStorage.setItem('com.spiritual.compass.app_language', 'hi');
    localStorage.setItem('com.spiritual.compass.theme', 'dark');
    localStorage.setItem('com.spiritual.compass.compass_style', 'shahi_gold');
    localStorage.setItem('com.spiritual.compass.app_sound', 'true');
  });

  console.log(`Navigating to http://localhost:${PORT}...`);
  await page.goto(`http://localhost:${PORT}`, { waitUntil: 'networkidle0', timeout: 30000 });
  await new Promise(r => setTimeout(r, 2000));

  // Screenshot 1: Main Compass (Shahi Gold Dial)
  console.log('Capturing: 01_real_compass_shahi_gold.png');
  await page.screenshot({
    path: path.join(OUT_DIR, '01_real_compass_shahi_gold.png'),
    type: 'png'
  });

  // Switch to Vedic Mandala style
  console.log('Switching to Vedic Mandala theme...');
  await page.evaluate(() => {
    localStorage.setItem('com.spiritual.compass.compass_style', 'vedic_mandala');
    window.location.reload();
  });
  await page.waitForNavigation({ waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 2000));

  console.log('Capturing: 02_real_compass_vedic_mandala.png');
  await page.screenshot({
    path: path.join(OUT_DIR, '02_real_compass_vedic_mandala.png'),
    type: 'png'
  });

  // Scroll down to capture Daily Muhurat & Choghadiya Card
  console.log('Capturing: 03_real_daily_choghadiya_card.png');
  await page.evaluate(() => {
    const el = document.querySelector('[aria-label="Daily Muhurat Notification"]') || document.querySelector('.DailyMuhuratCard') || document.body;
    window.scrollBy({ top: 400, behavior: 'instant' });
  });
  await new Promise(r => setTimeout(r, 800));
  await page.screenshot({
    path: path.join(OUT_DIR, '03_real_daily_choghadiya_card.png'),
    type: 'png'
  });

  // Reset scroll and switch to Vastu Suite Tab (tab index 1)
  console.log('Switching to Vastu Suite Tab...');
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await new Promise(r => setTimeout(r, 500));

  try {
    const buttons = await page.$$('nav button, button');
    for (const btn of buttons) {
      const text = await page.evaluate(el => el.textContent, btn);
      if (text && (text.includes('वास्तु') || text.includes('Vastu'))) {
        await btn.click();
        break;
      }
    }
    await new Promise(r => setTimeout(r, 2000));
    console.log('Capturing: 04_real_vastu_audit_scorecard.png');
    await page.screenshot({
      path: path.join(OUT_DIR, '04_real_vastu_audit_scorecard.png'),
      type: 'png'
    });
  } catch (e) {
    console.error('Failed to click Vastu tab:', e);
  }

  // Switch to Spirit Level Tab
  console.log('Switching to Spirit Level Tab...');
  try {
    const buttons = await page.$$('nav button, button');
    for (const btn of buttons) {
      const text = await page.evaluate(el => el.textContent, btn);
      if (text && (text.includes('लेवल') || text.includes('Level'))) {
        await btn.click();
        break;
      }
    }
    await new Promise(r => setTimeout(r, 2000));
    console.log('Capturing: 05_real_spirit_bubble_level.png');
    await page.screenshot({
      path: path.join(OUT_DIR, '05_real_spirit_bubble_level.png'),
      type: 'png'
    });
  } catch (e) {
    console.error('Failed to click Spirit Level tab:', e);
  }

  // Back to Compass tab & open Settings / Theme Selector Modal
  console.log('Switching back to Compass tab & Theme Modal...');
  try {
    const buttons = await page.$$('nav button, button');
    for (const btn of buttons) {
      const text = await page.evaluate(el => el.textContent, btn);
      if (text && (text.includes('कंपास') || text.includes('Compass'))) {
        await btn.click();
        break;
      }
    }
    await new Promise(r => setTimeout(r, 1200));

    // Tap Theme chips button or palette
    const themeBtn = await page.$('button[title*="थीम"], button[title*="Theme"], .lucide-palette');
    if (themeBtn) {
      await themeBtn.click();
      await new Promise(r => setTimeout(r, 1200));
      console.log('Capturing: 06_real_theme_selector.png');
      await page.screenshot({
        path: path.join(OUT_DIR, '06_real_theme_selector.png'),
        type: 'png'
      });
    }
  } catch (e) {
    console.error('Failed to capture themes:', e);
  }

  await browser.close();
  server.close();
  console.log('All real screenshots captured successfully in:', OUT_DIR);
}

run().catch(err => {
  console.error('Capture execution failed:', err);
  process.exit(1);
});
