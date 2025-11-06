'use client';
import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { listPayments, listBankAccounts, listCompanies } from "@/lib/firestore";
import { Pager } from "@/components/pagination";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardFooter, CardDescription, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { PlusCircle, Download } from "lucide-react";
import type { Payment, PaymentStatus, BankAccount, Company } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";

function PaymentsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  
  const [rows, setRows] = useState<Payment[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [requesters, setRequesters] = useState<string[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const cursor = searchParams.get("cursor");
  const status = (searchParams.get("status") as PaymentStatus) || "all";
  const bank = searchParams.get("bank") || "all";
  const companyId = searchParams.get("companyId") || "all";
  const requesterName = searchParams.get("requesterName") || "all";

  useEffect(() => {
    setLoading(true);
    (async () => {
      const [{ items, nextCursor }, bankData, companyData] = await Promise.all([
         listPayments({ cursor, status: status === 'all' ? undefined : status, bank: bank === 'all' ? undefined : bank, companyId: companyId === 'all' ? undefined : companyId, requesterName: requesterName === 'all' ? undefined : requesterName, size: 20 }),
         listBankAccounts(),
         listCompanies({ size: 1000 })
      ]);
      setRows(items);
      setBankAccounts(bankData);
      setCompanies(companyData.items);
      
      // Extract unique requesters from all payments for the filter dropdown
      const allPaymentsForRequesters = await listPayments({size: 10000});
      const uniqueRequesters = [...new Set(allPaymentsForRequesters.items.map(p => p.requesterName))];
      setRequesters(uniqueRequesters);

      setNext(nextCursor);
      setLoading(false);
    })();
  }, [cursor, status, bank, companyId, requesterName]);
  
  const handleFilterChange = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value && value !== 'all') {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.delete('cursor'); // Reset pagination on filter change
    router.push(`?${params.toString()}`);
  };

  const handleExport = async () => {
    setExporting(true);
    toast({ title: "Dışa Aktarma Başlatıldı", description: "Ödeme verileri Excel dosyası olarak hazırlanıyor..." });

    const { items: allItems } = await listPayments({
        status: status === 'all' ? undefined : status, 
        bank: bank === 'all' ? undefined : bank, 
        companyId: companyId === 'all' ? undefined : companyId,
        requesterName: requesterName === 'all' ? undefined : requesterName,
        size: 10000 // A large number to fetch all matching records
    });

    try {
        const response = await fetch('/api/export/xlsx', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                rows: allItems,
                title: "Ödeme Listesi"
            })
        });

        if (!response.ok) {
            throw new Error(`Sunucu hatası: ${response.statusText}`);
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'odemeler.xlsx';
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        
        toast({ title: "Başarılı", description: "Excel dosyası indirildi." });

    } catch (error: any) {
        console.error("Dışa aktarma hatası:", error);
        toast({ variant: "destructive", title: "Hata", description: error.message || "Excel dosyası oluşturulamadı." });
    } finally {
        setExporting(false);
    }
};

  const getStatusVariant = (status: PaymentStatus) => {
    switch (status) {
      case 'paid': return 'default';
      case 'approved': return 'secondary';
      case 'pending': return 'outline';
      case 'rejected': return 'destructive';
      default: return 'outline';
    }
  };
  
  const getStatusText = (status: PaymentStatus) => {
    switch (status) {
      case 'paid': return 'Ödendi';
      case 'approved': return 'Onaylandı';
      case 'pending': return 'Beklemede';
      case 'rejected': return 'Reddedildi';
      default: return status;
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Ödemeler</h1>
        <div className="flex flex-col sm:flex-row w-full md:w-auto gap-2">
            <Link href="/payments/new" passHref className="w-full">
            <Button className="w-full">
                <PlusCircle className="mr-2 h-4 w-4" />
                Yeni Ödeme
            </Button>
            </Link>
            <Button variant="outline" onClick={handleExport} disabled={exporting} className="w-full">
                <Download className="mr-2 h-4 w-4" />
                {exporting ? "Aktarılıyor..." : "Excel'e Aktar"}
            </Button>
        </div>
      </div>
      
      <Card>
        <CardHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:flex md:flex-row items-center gap-2">
            <Select value={requesterName} onValueChange={(value) => handleFilterChange('requesterName', value)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Tüm Talep Edenler" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tüm Talep Edenler</SelectItem>
                {requesters.map(r => (
                  <SelectItem key={r} value={r}>{r}</SelectItem>
                ))}
              </SelectContent>
            </Select>
             <Select value={companyId} onValueChange={(value) => handleFilterChange('companyId', value)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Tüm Firmalar" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tüm Firmalar</SelectItem>
                 {companies.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={(value) => handleFilterChange('status', value)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Tüm Durumlar" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tüm Durumlar</SelectItem>
                <SelectItem value="pending">Beklemede</SelectItem>
                <SelectItem value="approved">Onaylandı</SelectItem>
                <SelectItem value="paid">Ödendi</SelectItem>
                <SelectItem value="rejected">Reddedildi</SelectItem>
              </SelectContent>
            </Select>
            <Select value={bank} onValueChange={(value) => handleFilterChange('bank', value)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Tüm Bankalar" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tüm Bankalar</SelectItem>
                 {bankAccounts.map(account => (
                    <SelectItem key={account.id} value={account.bankName}>{account.bankName}</SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {/* Desktop Table View */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Talep Eden</TableHead>
                  <TableHead>Firma</TableHead>
                  <TableHead className="text-right">Tutar</TableHead>
                  <TableHead>Vade Tarihi</TableHead>
                  <TableHead>Banka</TableHead>
                  <TableHead>Durum</TableHead>
                  <TableHead><span className="sr-only">İşlemler</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 10 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={7}><div className="h-8 animate-pulse bg-muted rounded-md" /></TableCell>
                    </TableRow>
                  ))
                ) : rows.length > 0 ? (
                  rows.map(r => (
                    <TableRow key={r.id}>
                      <TableCell>{r.requesterName}</TableCell>
                      <TableCell>{r.companyName}</TableCell>
                      <TableCell className="text-right font-mono">{r.amount.toLocaleString("tr-TR", { style: "currency", currency: "TRY" })}</TableCell>
                      <TableCell>{new Date(r.dueDate).toLocaleDateString()}</TableCell>
                      <TableCell>{r.bankName ?? "—"}</TableCell>
                      <TableCell><Badge variant={getStatusVariant(r.status)} className="capitalize">{getStatusText(r.status)}</Badge></TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/payments/${r.id}`}>Görüntüle</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center">
                      Ödeme bulunamadı.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          {/* Mobile Card View */}
          <div className="block md:hidden">
            <div className="space-y-4">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <Card key={i}><CardContent className="p-4"><div className="h-32 animate-pulse bg-muted rounded-md" /></CardContent></Card>
                ))
              ) : rows.length > 0 ? (
                  rows.map(r => (
                    <Card key={r.id}>
                        <CardHeader>
                            <div className="flex justify-between items-start">
                                <div>
                                    <CardTitle className="text-base">{r.companyName}</CardTitle>
                                    <CardDescription>Talep: {r.requesterName}</CardDescription>
                                </div>
                                <Badge variant={getStatusVariant(r.status)} className="capitalize">{getStatusText(r.status)}</Badge>
                            </div>
                        </CardHeader>
                        <CardContent className="text-sm space-y-2">
                             <p className="font-bold text-lg">{r.amount.toLocaleString("tr-TR", { style: "currency", currency: "TRY" })}</p>
                             <p><strong>Vade:</strong> {new Date(r.dueDate).toLocaleDateString()}</p>
                             <p><strong>Banka:</strong> {r.bankName ?? "—"}</p>
                        </CardContent>
                        <CardFooter>
                            <Button asChild variant="secondary" className="w-full">
                                <Link href={`/payments/${r.id}`}>Detayları Görüntüle</Link>
                            </Button>
                        </CardFooter>
                    </Card>
                  ))
              ) : (
                <div className="text-center p-8 text-muted-foreground">Ödeme bulunamadı.</div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
      
      {!loading && <Pager nextCursor={next} />}
    </div>
  );
}

export default function PaymentsPage() {
    return (
        <Suspense fallback={<div>Yükleniyor...</div>}>
            <PaymentsPageContent />
        </Suspense>
    )
}
