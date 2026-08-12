import nodemailer from 'nodemailer';
import Product from '../models/Product';

type QueueItem = { productId: string };

const queue: QueueItem[] = [];
let draining = false;

function getSmtpTransporter() {
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : undefined;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !port || !user || !pass) return null;
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

async function sendLowStockEmail(productName: string, sku: string, qty: number, threshold: number) {
  const transporter = getSmtpTransporter();
  const to = process.env.LOW_STOCK_ALERT_EMAIL || process.env.SMTP_USER;
  const from = process.env.SMTP_FROM || `alerts@${process.env.SMTP_HOST || 'localhost'}`;
  if (!transporter || !to) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(`[low-stock] ${sku} ${productName}: ${qty} < ${threshold} (no SMTP, skipping email)`);
    }
    return;
  }
  await transporter.sendMail({
    from,
    to,
    subject: `[Inventory] Low stock: ${sku}`,
    text: `Product "${productName}" (${sku}) is below threshold.\nCurrent: ${qty}\nThreshold: ${threshold}`,
  });
}

async function processItem(item: QueueItem) {
  const p = await Product.findById(item.productId).lean();
  if (!p) return;
  if (p.stockQuantity < p.lowStockThreshold) {
    await sendLowStockEmail(p.name, p.sku, p.stockQuantity, p.lowStockThreshold);
  }
}

function drain() {
  if (draining) return;
  draining = true;
  setImmediate(async () => {
    try {
      const batch = new Map<string, QueueItem>();
      while (queue.length) {
        const x = queue.shift()!;
        batch.set(x.productId, x);
      }
      for (const item of batch.values()) {
        try {
          await processItem(item);
        } catch (e) {
          console.error('notification queue item failed:', (e as Error).message);
        }
      }
    } finally {
      draining = false;
      if (queue.length) drain();
    }
  });
}

export function enqueueLowStockCheck(productId: string) {
  queue.push({ productId });
  drain();
}
