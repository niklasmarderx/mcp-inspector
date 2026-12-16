/**
 * GIF capture script for MCP Inspector
 * Records two demo flows via Playwright screenshots, then stitches with ffmpeg.
 *
 * Run: node scripts/capture-gifs.js
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const BASE = 'http://localhost:4201';
const OUT = path.join(__dirname, '..', 'src', 'assets');
const FRAMES_DIR = '/tmp/mcp-gif-frames';

fs.mkdirSync(path.join(FRAMES_DIR, 'gif1'), { recursive: true });
fs.mkdirSync(path.join(FRAMES_DIR, 'gif2'), { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

/** Take a screenshot and add it to the frame list with a specified delay (in centiseconds for GIF) */
async function shot(page, dir, name, delayCentiseconds = 80) {
  const file = path.join(FRAMES_DIR, dir, `${name}.png`);
  await page.screenshot({ path: file });
  return { file, delay: delayCentiseconds };
}

async function buildGif(frames, outFile) {
  // Create ffmpeg concat input file with per-frame durations
  const concatFile = path.join(FRAMES_DIR, `concat_${path.basename(outFile, '.gif')}.txt`);
  const lines = frames.map(f => `file '${f.file}'\nduration ${(f.delay / 100).toFixed(2)}`).join('\n');
  // ffmpeg needs a final entry without duration
  fs.writeFileSync(concatFile, lines + `\nfile '${frames[frames.length - 1].file}'\n`);

  const palette = path.join(FRAMES_DIR, `palette_${path.basename(outFile, '.gif')}.png`);

  // Step 1: generate palette for best quality
  execSync(`ffmpeg -y -f concat -safe 0 -i "${concatFile}" -vf "fps=10,scale=1280:-1:flags=lanczos,palettegen=max_colors=128:stats_mode=diff" "${palette}"`, { stdio: 'inherit' });

  // Step 2: render GIF with palette
  execSync(`ffmpeg -y -f concat -safe 0 -i "${concatFile}" -i "${palette}" -filter_complex "fps=10,scale=1280:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" "${outFile}"`, { stdio: 'inherit' });

  const size = (fs.statSync(outFile).size / 1024).toFixed(0);
  console.log(`✅  ${path.basename(outFile)} — ${size} KB`);
}

(async () => {
  const browser = await chromium.launch({ headless: true });

  // ─── GIF 1: Demo flow — connect, browse, run a tool, see response ────────
  console.log('\n📹  Recording GIF 1: Demo flow...');
  {
    const page = await browser.newPage();
    await page.setViewportSize({ width: 1280, height: 720 });
    const frames = [];

    // 1. Empty state
    await page.goto(BASE);
    await page.waitForTimeout(1500);
    frames.push(await shot(page, 'gif1', '01_empty', 200));

    // 2. Click "Try Demo"
    await page.click('button.demo-cta, button:has-text("Try Demo")');
    await page.waitForTimeout(600);
    frames.push(await shot(page, 'gif1', '02_demo_clicked', 60));

    // 3. Tools appear in sidebar
    await page.waitForSelector('.item-name', { timeout: 5000 });
    await page.waitForTimeout(400);
    frames.push(await shot(page, 'gif1', '03_tools_loaded', 150));

    // 4. Click "get_weather" tool
    await page.click('.item-name.mono:has-text("get_weather"), .item:has-text("get_weather")');
    await page.waitForTimeout(500);
    frames.push(await shot(page, 'gif1', '04_tool_selected', 150));

    // 5. Tool detail with form visible
    await page.waitForTimeout(300);
    frames.push(await shot(page, 'gif1', '05_form_visible', 100));

    // 6. Fill in city field
    const cityInput = page.locator('input[placeholder*="City"], input[placeholder*="city"], input.form-input').first();
    await cityInput.fill('Berlin');
    await page.waitForTimeout(300);
    frames.push(await shot(page, 'gif1', '06_city_filled', 120));

    // 7. Run tool
    await page.click('button:has-text("▶ Run Tool")');
    await page.waitForTimeout(200);
    frames.push(await shot(page, 'gif1', '07_running', 60));

    // 8. Response appears
    await page.waitForSelector('.response-box, .duration-badge', { timeout: 5000 });
    await page.waitForTimeout(400);
    frames.push(await shot(page, 'gif1', '08_response', 250));

    // 9. Response (hold for 2s)
    frames.push(await shot(page, 'gif1', '09_response_hold', 200));

    // 10. Click "generate_uuid"
    await page.click('.item:has-text("generate_uuid"), .item-name.mono:has-text("generate_uuid")');
    await page.waitForTimeout(500);
    frames.push(await shot(page, 'gif1', '10_uuid_selected', 100));

    // 11. Run immediately (no args required)
    await page.click('button:has-text("▶ Run Tool")');
    await page.waitForSelector('.response-box', { timeout: 5000 });
    await page.waitForTimeout(500);
    frames.push(await shot(page, 'gif1', '11_uuid_response', 250));

    // 12. Click "echo"
    await page.click('.item:has-text("echo"), .item-name.mono:has-text("echo")');
    await page.waitForTimeout(400);
    frames.push(await shot(page, 'gif1', '12_echo_selected', 100));

    // 13. Type message
    const msgInput = page.locator('input[placeholder*="text"], input[placeholder*="message"], input.form-input').first();
    await msgInput.fill('Hello, MCP Inspector! 👋');
    await page.waitForTimeout(300);
    frames.push(await shot(page, 'gif1', '13_echo_message', 120));

    // 14. Run
    await page.click('button:has-text("▶ Run Tool")');
    await page.waitForSelector('.response-box', { timeout: 5000 });
    await page.waitForTimeout(500);
    frames.push(await shot(page, 'gif1', '14_echo_response', 300));

    await page.close();
    await buildGif(frames, path.join(OUT, 'demo-connect-and-run.gif'));
  }

  // ─── GIF 2: Wire log + Response diff ─────────────────────────────────────
  console.log('\n📹  Recording GIF 2: Wire log + Diff...');
  {
    const page = await browser.newPage();
    await page.setViewportSize({ width: 1280, height: 720 });
    const frames = [];

    // Setup: connect demo, pick calculate tool
    await page.goto(BASE);
    await page.waitForTimeout(1000);
    await page.click('button.demo-cta, button:has-text("Try Demo")');
    await page.waitForSelector('.item-name', { timeout: 5000 });
    await page.waitForTimeout(400);

    // Click "calculate"
    await page.click('.item:has-text("calculate"), .item-name.mono:has-text("calculate")');
    await page.waitForTimeout(500);

    // 1. Tool selected with form
    frames.push(await shot(page, 'gif2', '01_calculate_form', 150));

    // 2. Type expression
    const exprInput = page.locator('input[placeholder*="expression"], input[placeholder*="Math"], input.form-input').first();
    await exprInput.fill('2 + 2 * 10');
    await page.waitForTimeout(300);
    frames.push(await shot(page, 'gif2', '02_expression_filled', 120));

    // 3. Run first time
    await page.click('button:has-text("▶ Run Tool")');
    await page.waitForSelector('.response-box', { timeout: 5000 });
    await page.waitForTimeout(500);
    frames.push(await shot(page, 'gif2', '03_first_response', 180));

    // 4. Open Wire log
    await page.click('.wire-summary, details.wire-details summary');
    await page.waitForTimeout(500);
    frames.push(await shot(page, 'gif2', '04_wire_opened', 200));

    // 5. Wire log content (hold)
    frames.push(await shot(page, 'gif2', '05_wire_content', 200));

    // 6. Close wire log
    await page.click('.wire-summary, details.wire-details summary');
    await page.waitForTimeout(400);

    // 7. Run second time with different expression
    await exprInput.fill('sqrt(144) + pi');
    await page.waitForTimeout(300);
    frames.push(await shot(page, 'gif2', '06_new_expression', 120));

    await page.click('button:has-text("▶ Run Tool")');
    await page.waitForSelector('.response-box', { timeout: 5000 });
    await page.waitForTimeout(500);
    frames.push(await shot(page, 'gif2', '07_second_response', 180));

    // 8. Click "Diff" button
    const diffBtn = page.locator('button:has-text("Diff"), button:has-text("Show diff")').first();
    await diffBtn.click();
    await page.waitForTimeout(500);
    frames.push(await shot(page, 'gif2', '08_diff_opened', 200));

    // 9. Diff view (hold)
    frames.push(await shot(page, 'gif2', '09_diff_view', 250));

    // 10. Scroll diff if needed
    frames.push(await shot(page, 'gif2', '10_diff_view2', 200));

    // 11. Click Cmd+K to show palette
    await diffBtn.click(); // close diff first
    await page.waitForTimeout(400);
    frames.push(await shot(page, 'gif2', '11_normal_view', 100));

    await page.keyboard.press('Meta+k');
    await page.waitForTimeout(400);
    frames.push(await shot(page, 'gif2', '12_palette_open', 180));

    // 12. Type in palette
    await page.keyboard.type('weather');
    await page.waitForTimeout(300);
    frames.push(await shot(page, 'gif2', '13_palette_search', 150));

    // 13. Select from palette
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    frames.push(await shot(page, 'gif2', '14_palette_selected', 200));

    await page.close();
    await buildGif(frames, path.join(OUT, 'demo-wire-and-diff.gif'));
  }

  await browser.close();
  console.log('\n✅  Both GIFs saved to src/assets/');
})();
