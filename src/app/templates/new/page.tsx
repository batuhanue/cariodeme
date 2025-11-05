'use client';
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { createPaymentTemplate, listCompanies } from "@/lib/firestore";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useEffect, useState } from "react";
import type { Company } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { useAuth } from "@/hooks/use-auth";

const Schema = z.object({
  templateName: z.string().min(1, "Talimat adı zorunludur."),
  companyId: z.string().min(1, "Lütfen bir firma seçin."),
  description: z.string().optional(),
  amount: z.coerce.number({invalid_type_error: "Tutar bir sayı olmalıdır."}).positive("Tutar pozitif olmalıdır."),
  invoiceNo: z.string().optional(),
  department: z.string().optional(),
});

type FormValues = z.infer<typeof Schema>;

export default function NewPaymentTemplatePage() {
  const router = useRouter();
  const { toast } = useToast();
  const { user } = useAuth();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    listCompanies({ size: 1000 }).then(({ items }) => setCompanies(items));
  }, []);

  const form = useForm<FormValues>({
    resolver: zodResolver(Schema),
    defaultValues: {
      templateName: "",
      companyId: "",
      description: "",
      invoiceNo: "",
      department: "",
      amount: '' as any,
    },
  });

  const onSubmit = async (values: FormValues) => {
    setIsLoading(true);
    if (!user) {
        toast({ variant: "destructive", title: "Hata", description: "Talimat oluşturmak için giriş yapmalısınız." });
        setIsLoading(false);
        return;
    }

    const selectedCompany = companies.find(c => c.id === values.companyId);
    if (!selectedCompany) {
      toast({ variant: "destructive", title: "Hata", description: "Seçilen firma bulunamadı." });
      setIsLoading(false);
      return;
    }

    try {
      const payload = {
        ...values,
        creatorId: user.uid,
        companyName: selectedCompany.name,
        currency: "TRY" as const,
      };
      await createPaymentTemplate(payload);
      toast({ title: "Başarılı", description: "Ödeme talimatı oluşturuldu." });
      router.push(`/templates`);
    } catch (error) {
      console.error("Talimat oluşturma hatası:", error);
      toast({ variant: "destructive", title: "Hata", description: "Ödeme talimatı oluşturulamadı." });
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Yeni Ödeme Talimatı</h1>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <Card>
            <CardHeader>
                <CardTitle>Talimat Detayları</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField control={form.control} name="templateName" render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Talimat Adı</FormLabel>
                    <FormControl><Input placeholder="Örn: Aylık Sunucu Faturası" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="companyId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Firma</FormLabel>
                     <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Bir firma seçin" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {companies.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="department" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Departman</FormLabel>
                    <FormControl><Input placeholder="Satış, Pazarlama, vb." {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="description" render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Açıklama</FormLabel>
                    <FormControl><Input placeholder="Ödeme nedeni" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="amount" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tutar (TRY)</FormLabel>
                    <FormControl><Input type="number" step="0.01" placeholder="100.00" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="invoiceNo" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fatura No (İsteğe Bağlı)</FormLabel>
                    <FormControl><Input placeholder="INV-2024-001" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
            </CardContent>
            <CardFooter className="flex gap-2">
              <Button type="submit" disabled={isLoading}>{isLoading ? 'Kaydediliyor...' : 'Talimatı Kaydet'}</Button>
              <Button variant="ghost" asChild>
                <Link href="/templates">İptal</Link>
              </Button>
            </CardFooter>
          </Card>
        </form>
      </Form>
    </div>
  );
}
