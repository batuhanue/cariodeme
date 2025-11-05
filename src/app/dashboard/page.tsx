'use client';
import { useEffect, useState } from "react";
import { getDashboardData } from "@/lib/firestore";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, DollarSign, Hourglass, Building, Sigma, Check, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";

type DashboardData = {
    kpi: { total: number; approved: number; pending: number; paid: number; companies: number };
    bankTotals: { name: string; amount: number; count: number }[];
    topCompanies: { name: string; amount: number }[];
}

type Currency = 'TRY' | 'USD' | 'EUR' | 'GBP';
type Rates = { [key in Currency]?: number };

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [rates, setRates] = useState<Rates>({ TRY: 1 });
  const [selectedCurrency, setSelectedCurrency] = useState<Currency>('TRY');

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        const [dashboardData, ratesResponse] = await Promise.all([
          getDashboardData(),
          fetch('https://api.frankfurter.app/latest?from=TRY&to=USD,EUR,GBP')
        ]);
        
        setData(dashboardData);

        if (ratesResponse.ok) {
          const ratesData = await ratesResponse.json();
          setRates({
            TRY: 1,
            USD: ratesData.rates.USD,
            EUR: ratesData.rates.EUR,
            GBP: ratesData.rates.GBP,
          });
        } else {
           console.error("Döviz kurları alınamadı.");
        }

      } catch (error) {
        console.error("Veri alınırken hata oluştu:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const convertAndFormat = (amount: number, to: Currency) => {
    const rate = rates[to];
    if (typeof rate !== 'number') {
      return '...';
    }
    const convertedAmount = amount * rate;
    return convertedAmount.toLocaleString("tr-TR", { style: "currency", currency: to });
  };
  
  const formatTRY = (n: number) => n.toLocaleString("tr-TR", { style: "currency", currency: "TRY" });

  if (loading || !data) {
    return <DashboardSkeleton />;
  }

  const { kpi, bankTotals, topCompanies } = data;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Gösterge Paneli</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Toplam Tutar" value={convertAndFormat(kpi.total, selectedCurrency)} icon={Sigma} />
        <KpiCard title="Onaylanmış" value={convertAndFormat(kpi.approved, selectedCurrency)} icon={Check} />
        <KpiCard title="Beklemede" value={convertAndFormat(kpi.pending, selectedCurrency)} icon={Hourglass} />
        <KpiCard title="Ödenmiş" value={convertAndFormat(kpi.paid, selectedCurrency)} icon={CreditCard} />
      </div>
      
      <div className="flex justify-center gap-2">
        {(['TRY', 'USD', 'EUR', 'GBP'] as Currency[]).map(currency => (
          <Button 
            key={currency} 
            variant={selectedCurrency === currency ? 'secondary' : 'outline'}
            onClick={() => setSelectedCurrency(currency)}
          >
            {currency}
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Banka Toplamları</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Banka</TableHead>
                  <TableHead className="text-right">Adet</TableHead>
                  <TableHead className="text-right">Tutar</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bankTotals.map(b => (
                  <TableRow key={b.name}>
                    <TableCell className="font-medium">{b.name}</TableCell>
                    <TableCell className="text-right">{b.count}</TableCell>
                    <TableCell className="text-right">{formatTRY(b.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>En Çok Ödeme Yapılan Firmalar</CardTitle>
          </CardHeader>
          <CardContent>
             <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Firma</TableHead>
                  <TableHead className="text-right">Tutar</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topCompanies.map(c => (
                  <TableRow key={c.name}>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell className="text-right">{formatTRY(c.amount)}</TableCell>
                  </TableRow>
                ))}
                </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function DashboardSkeleton() {
    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold">Gösterge Paneli</h1>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Skeleton className="h-28" />
                <Skeleton className="h-28" />
                <Skeleton className="h-28" />
                <Skeleton className="h-28" />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                    <CardHeader><Skeleton className="h-6 w-1/3" /></CardHeader>
                    <CardContent className="space-y-2">
                        <Skeleton className="h-8 w-full" />
                        <Skeleton className="h-8 w-full" />
                        <Skeleton className="h-8 w-full" />
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader><Skeleton className="h-6 w-1/3" /></CardHeader>
                     <CardContent className="space-y-2">
                        <Skeleton className="h-8 w-full" />
                        <Skeleton className="h-8 w-full" />
                        <Skeleton className="h-8 w-full" />
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
