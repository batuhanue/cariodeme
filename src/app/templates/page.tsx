'use client';
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { listPaymentTemplates, createPaymentFromTemplate, deletePaymentTemplate } from "@/lib/firestore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlusCircle, Send, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import type { PaymentTemplate } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

function PaymentTemplatesPageContent() {
  const [templates, setTemplates] = useState<PaymentTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState<string | null>(null);
  const { toast } = useToast();
  const { user, userProfile } = useAuth();

  const fetchTemplates = async () => {
    setLoading(true);
    try {
      const templateData = await listPaymentTemplates();
      setTemplates(templateData);
    } catch (error) {
      toast({ variant: "destructive", title: "Hata", description: "Ödeme talimatları yüklenemedi." });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchTemplates();
  }, [toast]);

  const handleSendForApproval = async (template: PaymentTemplate) => {
    if (!user || !userProfile) {
      toast({ variant: "destructive", title: "Hata", description: "İşlem yapmak için giriş yapmalısınız." });
      return;
    }
    setSending(template.id);
    try {
      await createPaymentFromTemplate(template, user.uid, userProfile.displayName || user.email!);
      toast({ title: "Başarılı", description: `'${template.templateName}' talimatından ödeme talebi oluşturuldu ve onaya gönderildi.` });
    } catch (error) {
      toast({ variant: "destructive", title: "Hata", description: "Ödeme talebi oluşturulamadı." });
    } finally {
      setSending(null);
    }
  };

  const handleDelete = async (templateId: string) => {
    if (confirm("Bu talimatı silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.")) {
        try {
            await deletePaymentTemplate(templateId);
            toast({ title: "Başarılı", description: "Ödeme talimatı silindi." });
            await fetchTemplates();
        } catch (error) {
            toast({ variant: "destructive", title: "Hata", description: "Talimat silinemedi." });
        }
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Ödeme Talimatları</h1>
        <Link href="/templates/new" passHref>
          <Button>
            <PlusCircle className="mr-2 h-4 w-4" />
            Yeni Talimat
          </Button>
        </Link>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>Kayıtlı Talimatlar</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Talimat Adı</TableHead>
                  <TableHead>Firma</TableHead>
                  <TableHead>Açıklama</TableHead>
                  <TableHead className="text-right">Tutar</TableHead>
                  <TableHead><span className="sr-only">İşlemler</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={5}><div className="h-8 animate-pulse bg-muted rounded-md" /></TableCell>
                    </TableRow>
                  ))
                ) : templates.length > 0 ? (
                  templates.map(t => (
                    <TableRow key={t.id}>
                      <TableCell className="font-medium">{t.templateName}</TableCell>
                      <TableCell>{t.companyName}</TableCell>
                      <TableCell>{t.description || "—"}</TableCell>
                      <TableCell className="text-right font-mono">{t.amount.toLocaleString("tr-TR", { style: "currency", currency: "TRY" })}</TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" disabled={sending === t.id}>
                                    <MoreHorizontal className="h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => handleSendForApproval(t)}>
                                    <Send className="mr-2 h-4 w-4" />
                                    <span>Onaya Gönder</span>
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild>
                                    <Link href={`/templates/${t.id}`}>
                                        <Pencil className="mr-2 h-4 w-4" />
                                        <span>Düzenle</span>
                                    </Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleDelete(t.id)} className="text-destructive">
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    <span>Sil</span>
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center">
                      Henüz ödeme talimatı oluşturulmamış.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function PaymentTemplatesPage() {
    return (
        <Suspense fallback={<div>Yükleniyor...</div>}>
            <PaymentTemplatesPageContent />
        </Suspense>
    )
}
