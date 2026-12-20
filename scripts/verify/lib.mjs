// Shared helpers for the headless-Chrome verification scripts.
//
// Why puppeteer: `chrome --headless --screenshot` captures a single frame and never runs
// the Phaser game loop, so nothing moves. These scripts drive a real page instead.

import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const OUT = path.join(ROOT, '.shots');
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Collected failures; run.mjs exits non-zero if any check adds one. */
export const failures = [];
export function check(ok, msg) {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${msg}`);
  if (!ok) failures.push(msg);
}

/**
 * Open a page on the dev server. Page errors / console errors are recorded as failures
 * (except missing-favicon 404s).
 * viewport defaults to the 960×540 design size; pass a MacBook-ish one to test scaling.
 */
export async function openPage(browser, base, query, viewport = { width: 960, height: 540 }) {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  page.on('pageerror', (e) => check(false, `page error: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/404/.test(m.text())) check(false, `console error: ${m.text()}`);
  });
  await page.goto(`${base}/${query}`);
  return page;
}

export async function launch({ gpu = false } = {}) {
  await mkdir(OUT, { recursive: true });
  // A fresh throwaway Chrome profile per run, kept inside the repo (gitignored .shots/)
  // instead of the system temp dir; removed when the browser closes.
  const userDataDir = await mkdtemp(path.join(OUT, '.chrome-'));
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    userDataDir,
    args: gpu ? ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--enable-unsafe-swiftshader'],
  });
  // Chrome may still be flushing the profile as it exits, so retry and never fail the run over it.
  browser.once('disconnected', () =>
    rm(userDataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {}),
  );
  return browser;
}

export const shot = (page, name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });
