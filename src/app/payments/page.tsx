'use client';
import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { listPayments, listBankAccounts } from "@/lib/firestore";
import { Pager } from "@/components/pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { PlusCircle, Search, Download } from "lucide-react";
import type { Payment, PaymentStatus, BankAccount } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";

function PaymentsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  
  const [rows, setRows] = useState<Payment[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const cursor = searchParams.get("cursor");
  const q = searchParams.get("q") || "";
  const status = (searchParams.get("status") as PaymentStatus) || "all";
  const bank = searchParams.get("bank") || "all";
  const [searchTerm, setSearchTerm] = useState(q);

  useEffect(() => {
    setLoading(true);
    (async () => {
      const [{ items, nextCursor }, bankData] = await Promise.all([
         listPayments({ cursor, q, status: status === 'all' ? undefined : status, bank: bank === 'all' ? undefined : bank, size: 20 }),
         listBankAccounts()
      ]);
      setRows(items);
      setBankAccounts(bankData);
      setNext(nextCursor);
      setLoading(false);
    })();
  }, [cursor, q, status, bank]);
  
  const handleFilterChange = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value && value !== 'all') {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.delete('cursor'); // Filtre değiştiğinde sayfalamayı sıfırla
    router.push(`?${params.toString()}`);
  };

  const handleSearch = () => {
    handleFilterChange('q', searchTerm);
  }

  const handleExport = async () => {
    setExporting(true);
    toast({ title: "Dışa Aktarma Başlatıldı", description: "Ödeme verileri Excel dosyası olarak hazırlanıyor..." });

    // Fetch all filtered payments for export
    const { items: allItems } = await listPayments({
        q, 
        status: status === 'all' ? undefined : status, 
        bank: bank === 'all' ? undefined : bank, 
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
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Ödemeler</h1>
        <div className="flex gap-2">
            <Link href="/payments/new" passHref>
            <Button>
                <PlusCircle className="mr-2 h-4 w-4" />
                Yeni Ödeme
            </Button>
            </Link>
            <Button variant="outline" onClick={handleExport} disabled={exporting}>
                <Download className="mr-2 h-4 w-4" />
                {exporting ? "Aktarılıyor..." : "Excel'e Aktar"}
            </Button>
        </div>
      </div>
      
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row items-center gap-2">
            <div className="relative flex-1 w-full md:w-auto">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Firma, açıklama ile ara..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                className="pl-8 w-full md:w-80"
              />
            </div>
            <Select value={status} onValueChange={(value) => handleFilterChange('status', value)}>
              <SelectTrigger className="w-full md:w-40">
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
              <SelectTrigger className="w-full md:w-40">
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
          <div className="overflow-x-auto">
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
