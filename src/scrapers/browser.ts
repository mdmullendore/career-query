import { chromium as playwrightChromium, type Browser, type BrowserContextOptions } from 'playwright-core';

const DEFAULT_CONTEXT_OPTIONS: BrowserContextOptions = {
  userAgent:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  viewport: { width: 1280, height: 720 },
  locale: 'en-US',
};

export function isServerlessEnvironment(): boolean {
  return Boolean(
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.VERCEL ||
      process.env.VERCEL_ENV,
  );
}

export async function launchBrowser(): Promise<Browser> {
  if (isServerlessEnvironment()) {
    const chromium = await import('@sparticuz/chromium');

    return playwrightChromium.launch({
      args: chromium.default.args,
      executablePath: await chromium.default.executablePath(),
      headless: true,
    });
  }

  const { chromium } = await import('playwright');
  return chromium.launch({ headless: true });
}

export async function createBrowserContext(
  browser: Browser,
  options: BrowserContextOptions = {},
) {
  return browser.newContext({
    ...DEFAULT_CONTEXT_OPTIONS,
    ...options,
  });
}

export async function withBrowser<T>(fn: (browser: Browser) => Promise<T>): Promise<T> {
  const browser = await launchBrowser();
  try {
    return await fn(browser);
  } finally {
    await browser.close();
  }
}
