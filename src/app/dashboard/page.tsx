'use client';
import { useEffect, useState, useMemo } from "react";
import { getDashboardData, updatePayment, listBankAccounts, listDepartments } from "@/lib/firestore";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, DollarSign, Hourglass, Building, Sigma, Check, CreditCard, MoreHorizontal, Expand, ArrowLeft, Calendar as CalendarIcon, X, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Payment, PaymentStatus, BankAccount, Department } from "@/lib/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { DateRange } from "react-day-picker";
import { addDays, format, getMonth } from "date-fns";
import { tr } from 'date-fns/locale';
import { cn } from "@/lib/utils";
import { useDashboardStore } from "@/stores/dashboard-store";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";


type DashboardData = {
    allPayments: Payment[];
    kpi: { total: number; approved: number; pending: number; paid: number; companies: number };
    departments: Department[];
}

type StatusFilter = 'all' | 'approved' | 'paid';

type BankSelectionModalState = {
  open: boolean;
  paymentId: string | null;
  targetStatus: 'approved' | 'paid' | null;
}

type BankDetails = {
    name: string;
    payments: Payment[];
}

const monthlyChartConfig = {
  total: {
    label: "Toplam Ödeme",
    color: "hsl(var(--primary))",
  },
} satisfies ChartConfig

const departmentChartConfig = {
  bütçe: {
    label: "Bütçe",
    color: "hsl(var(--chart-budget))",
  },
  harcama: {
    label: "Harcama",
    color: "hsl(var(--chart-spend))",
  },
} satisfies ChartConfig;

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [bankSelectionModalState, setBankSelectionModalState] = useState<BankSelectionModalState>({ open: false, paymentId: null, targetStatus: null });
  const [selectedBank, setSelectedBank] = useState<string>('');
  const [isBankTotalsModalOpen, setBankTotalsModalOpen] = useState(false);
  const [selectedBankDetails, setSelectedBankDetails] = useState<BankDetails | null>(null);
  const [date, setDate] = useState<DateRange | undefined>(undefined);
  const { toast } = useToast();
  const { isPendingModalOpen, setPendingModalOpen } = useDashboardStore();

  const formatTRY = (n: number) => n.toLocaleString("tr-TR", { style: "currency", currency: "TRY" });

  const fetchDashboardData = async () => {
      try {
        const [dashboardData, banksData, departmentsData] = await Promise.all([
          getDashboardData(),
          listBankAccounts(),
          listDepartments()
        ]);
        
        setData({...dashboardData, departments: departmentsData});
        setBankAccounts(banksData);

      } catch (error) {
        console.error("Veri alınırken hata oluştu:", error);
      } finally {
        setLoading(false);
      }
    };

  useEffect(() => {
    setLoading(true);
    fetchDashboardData();
  }, []);

  const kpi = useMemo(() => {
    if (!data) return { total: 0, approved: 0, pending: 0, paid: 0, companies: 0 };
    
    let paymentsToCalc = data.allPayments;
    if (date?.from || date?.to) {
        paymentsToCalc = paymentsToCalc.filter(p => {
            const paymentDate = new Date(p.createdAt); 
            if (date.from && paymentDate < date.from) return false;
            if (date.to && paymentDate > addDays(date.to, 1)) return false; 
            return true;
        });
    }
    
    const calculatedKpi = paymentsToCalc.reduce((acc, p) => {
        acc.total += p.amount;
        if (p.status === "approved") acc.approved += p.amount;
        if (p.status === "pending") acc.pending += p.amount;
        if (p.status === "paid") acc.paid += p.amount;
        return acc;
    }, { total: 0, approved: 0, pending: 0, paid: 0 });

    return { ...calculatedKpi, companies: data.kpi.companies };
  }, [data, date]);
  
  const pendingPayments = useMemo(() => {
    if (!data) return [];
    return data.allPayments.filter(p => p.status === 'pending');
  }, [data]);

  const filteredPayments = useMemo(() => {
    if (!data) return [];

    let payments = data.allPayments;

    // Date filtering
    if (date?.from || date?.to) {
        payments = payments.filter(p => {
            const paymentDate = new Date(p.updatedAt); // Use updatedAt for paid/approved status date
            if (date.from && paymentDate < date.from) return false;
            // Set end of day for 'to' date to include all of that day
            if (date.to && paymentDate > addDays(date.to, 1)) return false; 
            return true;
        });
    }

    // Status filtering
    if (statusFilter === 'all') {
      return payments.filter(p => p.status === 'approved' || p.status === 'paid');
    }
    return payments.filter(p => p.status === statusFilter);
  }, [data, statusFilter, date]);

  const bankTotals = useMemo(() => {
    if (!filteredPayments) return [];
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
    if (!filteredPayments) return [];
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

  const monthlyPaymentData = useMemo(() => {
    if (!data) return [];
    const monthNames = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
    const monthlyTotals = Array.from({ length: 12 }, () => 0);
    
    let paymentsToConsider = data.allPayments;
    if (statusFilter !== 'all') {
        paymentsToConsider = paymentsToConsider.filter(p => p.status === statusFilter);
    } else {
        paymentsToConsider = paymentsToConsider.filter(p => p.status === 'paid' || p.status === 'approved');
    }

    paymentsToConsider.forEach(payment => {
        const month = getMonth(new Date(payment.createdAt));
        monthlyTotals[month] += payment.amount;
    });

    return monthNames.map((monthName, index) => ({
        month: monthName,
        total: monthlyTotals[index],
    }));
  }, [data, statusFilter]);

  const departmentChartData = useMemo(() => {
    if (!data?.departments || !data?.allPayments) return [];

    const departmentSpend = new Map<string, number>();
    
    let paymentsToConsider = data.allPayments;
    if (statusFilter !== 'all') {
        paymentsToConsider = paymentsToConsider.filter(p => p.status === statusFilter);
    } else {
        paymentsToConsider = paymentsToConsider.filter(p => p.status === 'paid' || p.status === 'approved');
    }

    paymentsToConsider.forEach(payment => {
        if(payment.department) {
            const currentSpend = departmentSpend.get(payment.department) || 0;
            departmentSpend.set(payment.department, currentSpend + payment.amount);
        }
    });

    return data.departments.map(dept => ({
        name: dept.name,
        bütçe: dept.budget,
        harcama: departmentSpend.get(dept.name) || 0,
    }));
  }, [data, statusFilter]);
  

  useEffect(() => {
    // Reset detail view when main modal is closed
    if (!isBankTotalsModalOpen) {
      setSelectedBankDetails(null);
    }
  }, [isBankTotalsModalOpen]);

  
  const handleOpenBankSelection = (paymentId: string, targetStatus: 'approved' | 'paid') => {
    setBankSelectionModalState({ open: true, paymentId, targetStatus });
  };
  
  const handleConfirmBankSelection = async () => {
    const { paymentId, targetStatus } = bankSelectionModalState;
    if (!paymentId || !targetStatus || !selectedBank) {
      toast({ variant: "destructive", title: "Hata", description: "Lütfen bir banka seçin." });
      return;
    }

    try {
      await updatePayment(paymentId, { status: targetStatus, bankName: selectedBank });
      toast({
        title: "Başarılı",
        description: `Ödeme durumu '${targetStatus}' olarak güncellendi ve banka atandı.`,
      });
      setBankSelectionModalState({ open: false, paymentId: null, targetStatus: null });
      setSelectedBank('');
      setPendingModalOpen(false); // Close the main modal as well
      await fetchDashboardData(); // Refresh all data
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Hata",
        description: "Ödeme durumu güncellenemedi.",
      });
    }
  };

  const handleBankRowClick = (bankName: string) => {
    if (!data) return;
    const bankPayments = filteredPayments.filter(p => p.bankName === bankName);
    setSelectedBankDetails({ name: bankName, payments: bankPayments });
  }

  const handleBackToBankTotals = () => {
    setSelectedBankDetails(null);
  }

  const handleExportBankTotals = async () => {
    toast({ title: "Dışa Aktarma Başlatıldı", description: "Veriler Excel'e aktarılıyor..." });
    const exportData = {
        rows: bankTotals,
        title: "Banka Toplamları",
        columns: [
            { header: 'Banka Adı', key: 'name', width: 30 },
            { header: 'İşlem Adedi', key: 'count', width: 15 },
            { header: 'Toplam Tutar', key: 'amount', width: 20, style: { numFmt: '#,##0.00 "TRY"' } },
        ]
    };

    try {
        const response = await fetch('/api/export/xlsx', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(exportData)
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.reason || `Sunucu hatası: ${response.statusText}`);
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'banka-toplamlari.xlsx';
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        
        toast({ title: "Başarılı", description: "Excel dosyası indirildi." });
    } catch (error: any) {
        console.error("Dışa aktarma hatası:", error);
        toast({ variant: "destructive", title: "Hata", description: error.message || "Excel dosyası oluşturulamadı." });
    }
  };
  
  if (loading || !data) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <h1 className="text-3xl font-bold">Gösterge Paneli</h1>
        <div className="flex w-full md:w-auto items-center gap-2">
           <Popover>
            <PopoverTrigger asChild>
              <Button
                id="date"
                variant={"outline"}
                className={cn(
                  "w-full md:w-[300px] justify-start text-left font-normal",
                  !date && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {date?.from ? (
                  date.to ? (
                    <>
                      {format(date.from, "LLL dd, y", { locale: tr })} -{" "}
                      {format(date.to, "LLL dd, y", { locale: tr })}
                    </>
                  ) : (
                    format(date.from, "LLL dd, y", { locale: tr })
                  )
                ) : (
                  <span>Tarih aralığı seçin</span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <Calendar
                initialFocus
                mode="range"
                defaultMonth={date?.from}
                selected={date}
                onSelect={setDate}
                numberOfMonths={2}
                locale={tr}
              />
            </PopoverContent>
          </Popover>
          {date && (
             <Button variant="ghost" size="icon" onClick={() => setDate(undefined)}>
                <X className="h-4 w-4"/>
                <span className="sr-only">Filtreyi temizle</span>
             </Button>
          )}
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Toplam Tutar" value={formatTRY(kpi.total)} icon={Sigma} />
        <KpiCard title="Onaylanmış" value={formatTRY(kpi.approved)} icon={Check} />
        
        <Dialog open={isPendingModalOpen} onOpenChange={setPendingModalOpen}>
            <DialogTrigger asChild>
                <div className="relative cursor-pointer">
                    <KpiCard title="Beklemede" value={formatTRY(kpi.pending)} icon={Hourglass} />
                    {kpi.pending > 0 && (
                        <div className="absolute top-2 right-2 h-3 w-3 rounded-full bg-red-500" />
                    )}
                </div>
            </DialogTrigger>
            <DialogContent className="max-w-4xl">
                <DialogHeader>
                    <DialogTitle>Beklemedeki Ödemeler</DialogTitle>
                    <DialogDescription>
                        Onay veya ödeme bekleyen tüm ödemelerin listesi.
                    </DialogDescription>
                </DialogHeader>
                <div className="max-h-[60vh] overflow-y-auto">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Firma</TableHead>
                                <TableHead>Talep Eden</TableHead>
                                <TableHead className="text-right">Tutar</TableHead>
                                <TableHead>Vade Tarihi</TableHead>
                                <TableHead>İşlem Yap</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {pendingPayments.length > 0 ? pendingPayments.map(payment => (
                                <TableRow key={payment.id}>
                                    <TableCell className="font-medium">{payment.companyName}</TableCell>
                                    <TableCell>{payment.requesterName}</TableCell>
                                    <TableCell className="text-right">{formatTRY(payment.amount)}</TableCell>
                                    <TableCell>{new Date(payment.dueDate).toLocaleDateString()}</TableCell>
                                    <TableCell className="text-right">
                                       <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon">
                                                    <MoreHorizontal className="h-4 w-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent>
                                                <DropdownMenuItem onClick={() => handleOpenBankSelection(payment.id, 'approved')}>
                                                    Onayla
                                                </DropdownMenuItem>
                                                <DropdownMenuItem onClick={() => handleOpenBankSelection(payment.id, 'paid')}>
                                                    Ödendi Olarak İşaretle
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            )) : (
                                <TableRow>
                                    <TableCell colSpan={5} className="h-24 text-center">Beklemede ödeme bulunmuyor.</TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>
            </DialogContent>
        </Dialog>

        <KpiCard title="Ödenmiş" value={formatTRY(kpi.paid)} icon={CreditCard} />
      </div>

       <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Aylık Toplam Ödemeler</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={monthlyChartConfig} className="h-64">
              <LineChart data={monthlyPaymentData}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis width={80} tickFormatter={(value) => formatTRY(value)} />
                <Tooltip content={<ChartTooltipContent indicator="line" />} />
                <Line dataKey="total" type="monotone" stroke="var(--color-total)" strokeWidth={2} dot={false} />
              </LineChart>
            </ChartContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Departman Bütçe vs. Harcama</CardTitle>
          </CardHeader>
          <CardContent>
             <ChartContainer config={departmentChartConfig} className="h-64">
              <BarChart data={departmentChartData} barGap={4}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis width={80} tickFormatter={(value) => formatTRY(value)} />
                <Tooltip content={<ChartTooltipContent />} />
                <Legend />
                <Bar dataKey="bütçe" fill="var(--color-bütçe)" radius={4} barSize={30} />
                <Bar dataKey="harcama" fill="var(--color-harcama)" radius={4} barSize={15} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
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
            <Dialog open={isBankTotalsModalOpen} onOpenChange={setBankTotalsModalOpen}>
                <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle>Banka Toplamları</CardTitle>
                    <DialogTrigger asChild>
                        <Button variant="ghost" size="icon"><Expand className="h-4 w-4" /></Button>
                    </DialogTrigger>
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
                        {bankTotals.length > 0 ? bankTotals.slice(0,5).map(b => (
                        <TableRow key={b.name}>
                            <TableCell className="font-medium">{b.name}</TableCell>
                            <TableCell className="text-right">{b.count}</TableCell>
                            <TableCell className="text-right">{formatTRY(b.amount)}</TableCell>
                        </TableRow>
                        )) : (
                        <TableRow><TableCell colSpan={3} className="h-24 text-center">Filtreye uygun ödeme yok.</TableCell></TableRow>
                        )}
                    </TableBody>
                    </Table>
                </CardContent>
                 <DialogContent className="max-w-4xl">
                   {selectedBankDetails ? (
                        <>
                        <DialogHeader>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" size="icon" className="h-8 w-8" onClick={handleBackToBankTotals}>
                                    <ArrowLeft className="h-4 w-4" />
                                </Button>
                                <div>
                                    <DialogTitle>{selectedBankDetails.name} - Ödeme Detayları</DialogTitle>
                                    <DialogDescription>Bu bankadan yapılan tüm ödemeler.</DialogDescription>
                                </div>
                            </div>
                        </DialogHeader>
                        <div className="max-h-[60vh] overflow-y-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Firma</TableHead>
                                        <TableHead>Talep Eden</TableHead>
                                        <TableHead>Açıklama</TableHead>
                                        <TableHead className="text-right">Tutar</TableHead>
                                        <TableHead>Ödeme Tarihi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {selectedBankDetails.payments.map(p => (
                                        <TableRow key={p.id}>
                                            <TableCell>{p.companyName}</TableCell>
                                            <TableCell>{p.requesterName}</TableCell>
                                            <TableCell>{p.description || "—"}</TableCell>
                                            <TableCell className="text-right">{formatTRY(p.amount)}</TableCell>
                                            <TableCell>{new Date(p.updatedAt).toLocaleDateString()}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                        </>
                   ) : (
                        <>
                        <DialogHeader>
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                                <div>
                                    <DialogTitle>Tüm Banka Toplamları</DialogTitle>
                                    <DialogDescription>Bankalara göre tamamlanmış ödemelerin tam listesi. Detayları görmek için bir satıra tıklayın.</DialogDescription>
                                </div>
                                <Button variant="outline" onClick={handleExportBankTotals} className="w-full sm:w-auto">
                                    <Download className="mr-2 h-4 w-4" />
                                    Excel'e Aktar
                                </Button>
                            </div>
                        </DialogHeader>
                        <div className="max-h-[60vh] overflow-y-auto">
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
                                        <TableRow key={b.name} onClick={() => handleBankRowClick(b.name)} className="cursor-pointer">
                                            <TableCell className="font-medium">{b.name}</TableCell>
                                            <TableCell className="text-right">{b.count}</TableCell>
                                            <TableCell className="text-right">{formatTRY(b.amount)}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                        </>
                   )}
                </DialogContent>
            </Dialog>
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
                   <TableRow><TableCell colSpan={2} className="h-24 text-center">Filtreye uygun ödeme yok.</TableCell></TableRow>
                )}
                </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Bank Selection Modal */}
      <Dialog open={bankSelectionModalState.open} onOpenChange={(isOpen) => setBankSelectionModalState(prev => ({...prev, open: isOpen}))}>
          <DialogContent>
              <DialogHeader>
                  <DialogTitle>Banka Seçimi</DialogTitle>
                  <DialogDescription>
                    Bu ödeme işlemini onaylamak veya ödemek için bir banka hesabı seçin.
                  </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="bank-select" className="text-right">Banka</Label>
                      <Select value={selectedBank} onValueChange={setSelectedBank}>
                          <SelectTrigger id="bank-select" className="col-span-3">
                              <SelectValue placeholder="Bir banka seçin..." />
                          </SelectTrigger>
                          <SelectContent>
                              {bankAccounts.map(account => (
                                  <SelectItem key={account.id} value={account.bankName}>
                                      {account.bankName} - {account.iban}
                                  </SelectItem>
                              ))}
                          </SelectContent>
                      </Select>
                  </div>
              </div>
              <DialogFooter>
                  <Button variant="outline" onClick={() => setBankSelectionModalState({ open: false, paymentId: null, targetStatus: null })}>İptal</Button>
                  <Button onClick={handleConfirmBankSelection}>Kaydet</Button>
              </DialogFooter>
          </DialogContent>
      </Dialog>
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
                         <Skeleton className="h-56 w-full" />
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader><Skeleton className="h-6 w-1/3" /></CardHeader>
                     <CardContent className="space-y-2">
                       <Skeleton className="h-56 w-full" />
                    </CardContent>
                </Card>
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
