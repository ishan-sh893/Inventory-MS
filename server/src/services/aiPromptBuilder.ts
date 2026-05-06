import { BusinessSnapshot } from './businessDataService';

/**
 * Build an enriched prompt for the Groq LLM that includes real business data
 * so the AI can provide data-backed, actionable insights.
 */
export function buildBusinessAnalysisPrompt(
  userMessage: string,
  snapshot: BusinessSnapshot
): { systemPrompt: string; userPrompt: string } {
  const s = snapshot;
  const sp = s.salesPerformance;
  const inv = s.inventoryHealth;
  const prof = s.profitability;
  const ret = s.returnsAnalysis;
  const oh = s.orderHealth;

  // Format currency
  const fmt = (n: number) => `Rs. ${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // ── System Prompt ───────────────────────────────────────────────────────

  const systemPrompt = `You are an expert business analyst for an Inventory Management System based in Nepal.
Your role is to analyze the provided real-time business data and answer the user's question with specific, actionable insights.

RULES:
- Always reference actual numbers from the data provided below
- Use "Rs." for currency (Nepali Rupees)
- Provide 3-5 specific, actionable recommendations when asked for advice
- Use bullet points and bold formatting for readability
- Be concise but thorough — max 300 words
- If data is insufficient to answer, say so honestly
- Do NOT make up numbers — only use what is provided
- When suggesting improvements, explain WHY with data backing

BUSINESS DATA SNAPSHOT (as of ${new Date(s.generatedAt).toLocaleString()}):
${'═'.repeat(60)}

📊 SALES PERFORMANCE (Last 30 Days):
- Today's Revenue: ${fmt(sp.todayRevenue)} (${sp.todayCount} sales)
- This Week: ${fmt(sp.weekRevenue)} (${sp.weekCount} sales)
- This Month: ${fmt(sp.monthRevenue)} (${sp.monthCount} sales)
- Avg Order Value: ${fmt(sp.avgOrderValue)}
- Week-over-Week Growth: ${sp.weekOverWeekGrowth > 0 ? '+' : ''}${sp.weekOverWeekGrowth.toFixed(1)}%
${sp.dailyTrend.length > 0 ? `- Daily Trend (last 7 days): ${sp.dailyTrend.slice(-7).map(d => `${d.date}: ${fmt(d.revenue)}`).join(' | ')}` : '- No daily trend data available'}

📈 TOP SELLING PRODUCTS (Last 30 Days):
${s.topProducts.length > 0
    ? s.topProducts.map((p, i) => `${i + 1}. ${p.name} — ${fmt(p.revenue)} (${p.quantitySold} units)`).join('\n')
    : '- No sales data available'}

📉 LOWEST SELLING PRODUCTS (Last 30 Days):
${s.bottomProducts.length > 0
    ? s.bottomProducts.map((p, i) => `${i + 1}. ${p.name} — ${fmt(p.revenue)} (${p.quantitySold} units)`).join('\n')
    : '- No data available'}

🚫 PRODUCTS WITH ZERO SALES (30 Days, still in stock):
${s.zeroSalesProducts.length > 0
    ? s.zeroSalesProducts.map(p => `- ${p.name} (${p.stock} in stock)`).join('\n')
    : '- None — all stocked products had sales'}

📂 CATEGORY PERFORMANCE (Last 30 Days):
${s.categoryPerformance.length > 0
    ? s.categoryPerformance.map(c => `- ${c.category}: ${fmt(c.revenue)} (${c.salesCount} sales)`).join('\n')
    : '- No category data available'}

📦 INVENTORY HEALTH:
- Total Products: ${inv.totalProducts}
- Out of Stock: ${inv.outOfStockProducts.length} products${inv.outOfStockProducts.length > 0 ? ` (${inv.outOfStockProducts.slice(0, 3).map(p => p.name).join(', ')}${inv.outOfStockProducts.length > 3 ? '...' : ''})` : ''}
- Low Stock: ${inv.lowStockProducts.length} products${inv.lowStockProducts.length > 0 ? ` (${inv.lowStockProducts.slice(0, 3).map(p => `${p.name}: ${p.stock}/${p.threshold}`).join(', ')}${inv.lowStockProducts.length > 3 ? '...' : ''})` : ''}
- Overstocked (high stock, near-zero sales): ${inv.overstockedProducts.length} products${inv.overstockedProducts.length > 0 ? ` (${inv.overstockedProducts.slice(0, 3).map(p => `${p.name}: ${p.stock} units, ${p.salesLast30Days} sold`).join(', ')})` : ''}

💰 PROFITABILITY (Last 30 Days):
- Total Revenue: ${fmt(prof.totalRevenue)}
- Total COGS: ${fmt(prof.totalCogs)}
- Gross Profit: ${fmt(prof.grossProfit)}
- Profit Margin: ${prof.profitMargin.toFixed(1)}%
${prof.mostProfitable.length > 0 ? `- Most Profitable: ${prof.mostProfitable.slice(0, 3).map(p => `${p.name} (${p.margin.toFixed(1)}%)`).join(', ')}` : ''}
${prof.leastProfitable.length > 0 ? `- Least Profitable: ${prof.leastProfitable.slice(0, 3).map(p => `${p.name} (${p.margin.toFixed(1)}%)`).join(', ')}` : ''}

🔄 RETURNS ANALYSIS:
- Total Returns: ${ret.totalReturns} (Return Rate: ${ret.returnRate.toFixed(1)}%)
- Total Refunded: ${fmt(ret.totalRefunded)}
${ret.topReasons.length > 0 ? `- Top Reasons: ${ret.topReasons.map(r => `${r.reason} (${r.count})`).join(', ')}` : ''}
${ret.highReturnProducts.length > 0 ? `- Highest Return Products: ${ret.highReturnProducts.slice(0, 3).map(p => `${p.name} (${p.returnRate.toFixed(1)}% rate)`).join(', ')}` : ''}

📋 ORDER STATUS:
- Total Orders: ${oh.totalOrders}
- Pending: ${oh.pendingCount} | Processing: ${oh.processingCount} | Completed: ${oh.completedCount} | Cancelled: ${oh.cancelledCount}
- Cancellation Rate: ${oh.cancelledRate.toFixed(1)}%

${'═'.repeat(60)}`;

  // ── User Prompt ─────────────────────────────────────────────────────────

  const userPrompt = userMessage;

  return { systemPrompt, userPrompt };
}
