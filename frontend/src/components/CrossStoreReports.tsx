import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Download, TrendingUp, Filter } from 'lucide-react';
import { Button } from './ui/button';
import axiosInstance from '../services/axios';
import { formatCurrency } from '../utils/formatCurrency';

export function CrossStoreReports() {
  const [reportData, setReportData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // In a real app, you would have a specific cross-store report API endpoint.
    // Here we simulate it by fetching all stores and their stats.
    const fetchReports = async () => {
      try {
        const { data: stores } = await axiosInstance.get('/stores');
        
        const statsPromises = stores.map((store: any) => 
          axiosInstance.get(`/stores/${store._id}/stats`)
        );
        
        const statsResponses = await Promise.all(statsPromises);
        
        const mergedData = stores.map((store: any, index: number) => ({
          name: store.name,
          revenue: statsResponses[index].data.totalRevenue,
          sales: statsResponses[index].data.totalSales,
          products: statsResponses[index].data.totalProducts,
        }));

        setReportData(mergedData);
      } catch (error) {
        console.error('Failed to fetch cross-store reports', error);
      } finally {
        setLoading(false);
      }
    };

    fetchReports();
  }, []);

  const exportToCSV = () => {
    const headers = ['Store Name', 'Total Revenue', 'Total Sales', 'Total Products'];
    const csvContent = [
      headers.join(','),
      ...reportData.map(row => 
        `"${row.name}",${row.revenue},${row.sales},${row.products}`
      )
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', 'cross_store_report.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) return <div className="p-8 text-center text-muted-foreground">Loading reports...</div>;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <TrendingUp className="size-6 text-primary" />
            Cross-Store Reports
          </h1>
          <p className="text-muted-foreground mt-1">Compare performance metrics across all branches</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" className="gap-2">
            <Filter className="size-4" /> Filter
          </Button>
          <Button onClick={exportToCSV} className="gap-2">
            <Download className="size-4" /> Export CSV
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-card border border-border rounded-xl p-6 shadow-sm dark:bg-slate-900/50">
          <h3 className="text-lg font-bold text-foreground mb-6">Revenue per Store</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={reportData} margin={{ top: 5, right: 20, bottom: 25, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} tickFormatter={(val) => `$${val}`} />
                <Tooltip 
                  cursor={{ fill: '#334155', opacity: 0.1 }}
                  contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#f8fafc' }}
                  formatter={(value: number) => [formatCurrency(value), 'Revenue']}
                />
                <Bar dataKey="revenue" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-6 shadow-sm dark:bg-slate-900/50">
          <h3 className="text-lg font-bold text-foreground mb-6">Sales Volume per Store</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={reportData} margin={{ top: 5, right: 20, bottom: 25, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip 
                  cursor={{ fill: '#334155', opacity: 0.1 }}
                  contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#f8fafc' }}
                />
                <Bar dataKey="sales" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl shadow-sm dark:bg-slate-900/50 overflow-hidden">
        <div className="p-6 border-b border-border bg-muted/20">
          <h2 className="text-lg font-bold text-foreground">Detailed Performance Data</h2>
        </div>
        <div className="p-0">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted text-muted-foreground">
              <tr>
                <th className="px-6 py-4 font-medium">Store Name</th>
                <th className="px-6 py-4 font-medium text-right">Total Products</th>
                <th className="px-6 py-4 font-medium text-right">Sales Count</th>
                <th className="px-6 py-4 font-medium text-right">Total Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {reportData.map((row, idx) => (
                <tr key={idx} className="hover:bg-muted/50 transition-colors">
                  <td className="px-6 py-4 font-medium text-foreground">{row.name}</td>
                  <td className="px-6 py-4 text-right text-muted-foreground">{row.products}</td>
                  <td className="px-6 py-4 text-right text-muted-foreground">{row.sales}</td>
                  <td className="px-6 py-4 text-right font-bold text-foreground">{formatCurrency(row.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
