'use client';
import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { listPayments } from "@/lib/firestore";
import { Pager } from "@/components/pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { PlusCircle, Search } from "lucide-react";
import type { Payment, PaymentStatus } from "@/lib/types";

function PaymentsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const [rows, setRows] = useState<Payment[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const cursor = searchParams.get("cursor");
  const q = searchParams.get("q") || "";
  const status = (searchParams.get("status") as PaymentStatus) || "all";
  const bank = searchParams.get("bank") || "all";
  const [searchTerm, setSearchTerm] = useState(q);

  useEffect(() => {
    setLoading(true);
    (async () => {
      const { items, nextCursor } = await listPayments({ cursor, q, status: status === 'all' ? undefined : status, bank: bank === 'all' ? undefined : bank, size: 20 });
      setRows(items);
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
    params.delete('cursor'); // Reset pagination on filter change
    router.push(`?${params.toString()}`);
  };

  const handleSearch = () => {
    handleFilterChange('q', searchTerm);
  }

  const getStatusVariant = (status: PaymentStatus) => {
    switch (status) {
      case 'paid': return 'default';
      case 'approved': return 'secondary';
      case 'pending': return 'outline';
      case 'rejected': return 'destructive';
      default: return 'outline';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Payments</h1>
        <Link href="/payments/new" passHref>
          <Button>
            <PlusCircle className="mr-2 h-4 w-4" />
            New Payment
          </Button>
        </Link>
      </div>
      
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row items-center gap-2">
            <div className="relative flex-1 w-full md:w-auto">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Search by company, description..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                className="pl-8 w-full md:w-80"
              />
            </div>
            <Select value={status} onValueChange={(value) => handleFilterChange('status', value)}>
              <SelectTrigger className="w-full md:w-40">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
            <Select value={bank} onValueChange={(value) => handleFilterChange('bank', value)}>
              <SelectTrigger className="w-full md:w-40">
                <SelectValue placeholder="Any Bank" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any Bank</SelectItem>
                <SelectItem value="Akbank">Akbank</SelectItem>
                <SelectItem value="Ziraat">Ziraat</SelectItem>
                <SelectItem value="Vakıfbank">Vakıfbank</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Requester</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead>Bank</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead><span className="sr-only">Actions</span></TableHead>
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
                      <TableCell><Badge variant={getStatusVariant(r.status)} className="capitalize">{r.status}</Badge></TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/payments/${r.id}`}>View</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center">
                      No payments found.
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
        <Suspense fallback={<div>Loading...</div>}>
            <PaymentsPageContent />
        </Suspense>
    )
}
