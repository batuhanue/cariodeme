'use client';
import { useEffect, useState, useMemo } from "react";
import { getDashboardData } from "@/lib/firestore";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, DollarSign, Hourglass, Building, Sigma, Check, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Payment, PaymentStatus } from "@/lib/types";

type DashboardData = {
    allPayments: Payment[];
    kpi: { total: number; approved: number; pending: number; paid: number; companies: number };
}

type Currency = 'TRY' | 'USD' | 'EUR' | 'GBP';
type Rates = { [key in Currency]?: number };
type StatusFilter = 'all' | 'approved' | 'paid';

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [rates, setRates] = useState<Rates>({ TRY: 1 });
  const [selectedCurrency, setSelectedCurrency] = useState<Currency>('TRY');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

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

  const filteredPayments = useMemo(() => {
    if (!data) return [];
    if (statusFilter === 'all') return data.allPayments;
    return data.allPayments.filter(p => p.status === statusFilter);
  }, [data, statusFilter]);

  const bankTotals = useMemo(() => {
    const bankTotalsMap = new Map<string, { amount: number; count: number }>();
    filteredPayments.forEach(p => {
        if (!p.bankName) return;
        const entry = bankTotalsMap.get(p.bankName) || { amount: 0, count: 0 };
        entry.amount += p.amount;
        entry.count++;
        bankTotalsMap.set(p.bankName, entry);
    });
    return Array.from(bankTotalsMap.entries()).map(([name, data]) => ({ name, ...data }));
  }, [filteredPayments]);

  const topCompanies = useMemo(() => {
    const topCompaniesMap = new Map<string, number>();
    filteredPayments.forEach(p => {
        const total = topCompaniesMap.get(p.companyName) || 0;
        topCompaniesMap.set(p.companyName, total + p.amount);
    });
    return Array.from(topCompaniesMap.entries())
        .map(([name, amount]) => ({ name, amount }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5);
  }, [filteredPayments]);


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

  const { kpi } = data;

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

       <div className="flex justify-center gap-2">
        {(['all', 'approved', 'paid'] as StatusFilter[]).map(filter => (
          <Button 
            key={filter} 
            variant={statusFilter === filter ? 'secondary' : 'outline'}
            onClick={() => setStatusFilter(filter)}
            className="capitalize"
          >
            {filter === 'all' ? 'Tümü' : (filter === 'approved' ? 'Onaylanmış' : 'Ödenmiş')}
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
                {bankTotals.length > 0 ? bankTotals.map(b => (
                  <TableRow key={b.name}>
                    <TableCell className="font-medium">{b.name}</TableCell>
                    <TableCell className="text-right">{b.count}</TableCell>
                    <TableCell className="text-right">{formatTRY(b.amount)}</TableCell>
                  </TableRow>
                )) : (
                  <TableRow><TableCell colSpan={3} className="h-24 text-center">Bu filtre için veri yok.</TableCell></TableRow>
                )}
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
                {topCompanies.length > 0 ? topCompanies.map(c => (
                  <TableRow key={c.name}>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell className="text-right">{formatTRY(c.amount)}</TableCell>
                  </TableRow>
                )) : (
                   <TableRow><TableCell colSpan={2} className="h-24 text-center">Bu filtre için veri yok.</TableCell></TableRow>
                )}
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
