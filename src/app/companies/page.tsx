'use client';
import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { listCompanies } from "@/lib/firestore";
import { Pager } from "@/components/pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardFooter, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlusCircle, Search } from "lucide-react";
import type { Company } from "@/lib/types";

function CompaniesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const [rows, setRows] = useState<Company[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const cursor = searchParams.get("cursor");
  const q = searchParams.get("q") || "";
  const [searchTerm, setSearchTerm] = useState(q);

  useEffect(() => {
    setLoading(true);
    (async () => {
      const { items, nextCursor } = await listCompanies({ cursor, q, size: 20 });
      setRows(items);
      setNext(nextCursor);
      setLoading(false);
    })();
  }, [cursor, q]);

  const handleSearch = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('q', searchTerm);
    params.delete('cursor');
    router.push(`?${params.toString()}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Firmalar</h1>
        <Link href="/companies/new" passHref>
          <Button className="w-full md:w-auto">
            <PlusCircle className="mr-2 h-4 w-4" />
            Yeni Firma
          </Button>
        </Link>
      </div>
      
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Ada veya koda göre ara..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                className="pl-8"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* Desktop Table View */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kod</TableHead>
                  <TableHead>İsim</TableHead>
                  <TableHead>E-posta</TableHead>
                  <TableHead>Telefon</TableHead>
                  <TableHead><span className="sr-only">İşlemler</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 10 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={5}><div className="h-8 animate-pulse bg-muted rounded-md" /></TableCell>
                    </TableRow>
                  ))
                ) : rows.length > 0 ? (
                  rows.map(c => (
                    <TableRow key={c.id}>
                      <TableCell className="font-mono">{c.code}</TableCell>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell>{c.email || "—"}</TableCell>
                      <TableCell>{c.phone || "—"}</TableCell>
                      <TableCell className="text-right">
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/companies/${c.id}`}>Görüntüle</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center">
                      Firma bulunamadı.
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
                  <Card key={i}><CardContent className="p-4"><div className="h-24 animate-pulse bg-muted rounded-md" /></CardContent></Card>
                ))
              ) : rows.length > 0 ? (
                  rows.map(c => (
                    <Card key={c.id}>
                        <CardHeader>
                            <CardTitle>{c.name}</CardTitle>
                            <CardDescription>Kod: {c.code}</CardDescription>
                        </CardHeader>
                        <CardContent className="text-sm space-y-2">
                             <p><strong>E-posta:</strong> {c.email || "—"}</p>
                             <p><strong>Telefon:</strong> {c.phone || "—"}</p>
                        </CardContent>
                        <CardFooter>
                            <Button asChild variant="secondary" className="w-full">
                                <Link href={`/companies/${c.id}`}>Detayları Görüntüle</Link>
                            </Button>
                        </CardFooter>
                    </Card>
                  ))
              ) : (
                <div className="text-center p-8 text-muted-foreground">Firma bulunamadı.</div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
      
      {!loading && <Pager nextCursor={next} />}
    </div>
  );
}

export default function CompaniesPage() {
    return (
        <Suspense fallback={<div>Yükleniyor...</div>}>
            <CompaniesPageContent />
        </Suspense>
    )
}
