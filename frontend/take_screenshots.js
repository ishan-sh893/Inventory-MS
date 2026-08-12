const { chromium } = require('playwright-core');

(async () => {
  console.log("Starting browser...");
  // Launch chromium from playwright-core
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  // Set viewport for standard 1080p desktop
  await page.setViewportSize({ width: 1920, height: 1080 });

  // 1. Login Page
  console.log("Navigating to login...");
  await page.goto('http://localhost:3000/login');
  await page.waitForTimeout(2000); // Wait for animations
  await page.screenshot({ path: 'screenshot_login.png' });
  console.log("Saved screenshot_login.png");

  // Log in
  console.log("Logging in...");
  await page.fill('input[type="email"]', 'store@example.com');
  await page.fill('input[type="password"]', 'password123');
  await page.click('button[type="submit"]');

  // 2. Dashboard
  console.log("Waiting for dashboard...");
  await page.waitForURL('**/dashboard', { timeout: 10000 }).catch(() => console.log("URL not /dashboard yet"));
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'screenshot_dashboard.png' });
  console.log("Saved screenshot_dashboard.png");

  // 3. Products Page
  console.log("Navigating to products...");
  await page.click('text="Products"');
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'screenshot_products.png' });
  console.log("Saved screenshot_products.png");
  
  // 4. Inventory Report
  console.log("Navigating to inventory report...");
  await page.click('text="Inventory Report"');
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'screenshot_report.png' });
  console.log("Saved screenshot_report.png");

  await browser.close();
  console.log("Done");
})();
