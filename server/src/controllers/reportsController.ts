import { Response } from 'express';
import PDFDocument from 'pdfkit';
import Product from '../models/Product';
import Sale from '../models/Sale';
import Order from '../models/Order';
import { AuthRequest } from '../middleware/auth';

export const exportInventoryPdf = async (_req: AuthRequest, res: Response) => {
  try {
    const products = await Product.find()
      .populate('category', 'name')
      .populate('supplier', 'name')
      .sort({ name: 1 })
      .lean();

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="inventory-report.pdf"');

    const doc = new PDFDocument({ margin: 50 });
    doc.pipe(res);

    doc.fontSize(18).text('Inventory valuation report', { underline: true });
    doc.moveDown();
    doc.fontSize(10).text(`Generated: ${new Date().toISOString()}`, { align: 'right' });
    doc.moveDown(2);

    let grand = 0;
    for (const p of products) {
      const qty = Number(p.stockQuantity) || 0;
      const price = Number(p.price) || 0;
      const line = qty * price;
      grand += line;
      const cat = (p.category as { name?: string } | undefined)?.name ?? '';
      doc.fontSize(10).text(`${p.name}${cat ? ` — ${cat}` : ''}`, { continued: false });
      doc.text(`SKU ${p.sku}  |  Qty ${qty}  |  Line Rs. ${line.toFixed(2)}`, { indent: 12 });
      doc.moveDown(0.35);
    }

    doc.moveDown();
    doc.fontSize(12).font('Helvetica-Bold').text(`Total retail value (on hand): Rs. ${grand.toFixed(2)}`);

    doc.end();
  } catch (e) {
    console.error('exportInventoryPdf', (e as Error).message);
    if (!res.headersSent) res.status(500).json({ message: 'PDF export failed' });
  }
};

export const getProfitReport = async (req: AuthRequest, res: Response) => {
    try {
        const salesProfit = await Sale.aggregate([
            { $group: { _id: null, totalRevenue: { $sum: "$totalPrice" }, totalCOGS: { $sum: "$cogs" } } }
        ]);

        const ordersProfit = await Order.aggregate([
            { $unwind: "$items" },
            { $group: { _id: null, totalRevenue: { $sum: { $multiply: ["$items.quantity", "$items.price"] } }, totalCOGS: { $sum: "$items.cogs" } } }
        ]);

        const totalRevenue = (salesProfit[0]?.totalRevenue || 0) + (ordersProfit[0]?.totalRevenue || 0);
        const totalCOGS = (salesProfit[0]?.totalCOGS || 0) + (ordersProfit[0]?.totalCOGS || 0);

        res.json({
            totalRevenue,
            totalCOGS,
            grossProfit: totalRevenue - totalCOGS,
            margin: totalRevenue > 0 ? ((totalRevenue - totalCOGS) / totalRevenue) * 100 : 0
        });
    } catch (err: unknown) {
        console.error('getProfitReport error:', (err as Error).message);
        res.status(500).json({ message: 'Server Error' });
    }
};
