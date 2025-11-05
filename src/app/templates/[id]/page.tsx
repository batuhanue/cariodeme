'use client';
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { getPaymentTemplate, updatePaymentTemplate, listCompanies } from "@/lib/firestore";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useEffect, useState, use } from "react";
import type { Company, PaymentTemplate } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";

const Schema = z.object({
  templateName: z.string().min(1, "Talimat adı zorunludur."),
  companyId: z.string().min(1, "Lütfen bir firma seçin."),
  description: z.string().optional(),
  amount: z.coerce.number({invalid_type_error: "Tutar bir sayı olmalıdır."}).positive("Tutar pozitif olmalıdır."),
  invoiceNo: z.string().optional(),
  department: z.string().optional(),
});

type FormValues = z.infer<typeof Schema>;

export default function EditPaymentTemplatePage({ params }: { params: { id: string } }) {
  const { id } = params;
  const router = useRouter();
  const { toast } = useToast();
  const [template, setTemplate] = useState<PaymentTemplate | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isPageLoading, setIsPageLoading] = useState(true);

  const form = useForm<FormValues>({
    resolver: zodResolver(Schema),
  });

  useEffect(() => {
    async function fetchData() {
      setIsPageLoading(true);
      const [templateData, companiesData] = await Promise.all([
        getPaymentTemplate(id),
        listCompanies({ size: 1000 }),
      ]);
      
      if (templateData) {
        setTemplate(templateData);
        setCompanies(companiesData.items);
        form.reset({
            ...templateData,
            description: templateData.description || '',
            invoiceNo: templateData.invoiceNo || '',
            department: templateData.department || '',
        });
      } else {
        toast({ variant: "destructive", title: "Hata", description: "Ödeme talimatı bulunamadı." });
        router.push('/templates');
      }
      setIsPageLoading(false);
    }
    fetchData();
  }, [id, form, router, toast]);

  const onSubmit = async (values: FormValues) => {
    setIsLoading(true);
    const selectedCompany = companies.find(c => c.id === values.companyId);
    if (!selectedCompany) {
      toast({ variant: "destructive", title: "Hata", description: "Seçilen firma bulunamadı." });
      setIsLoading(false);
      return;
    }

    try {
      const payload = {
        ...values,
        companyName: selectedCompany.name,
      };
      await updatePaymentTemplate(id, payload);
      toast({ title: "Başarılı", description: "Ödeme talimatı güncellendi." });
      router.push(`/templates`);
    } catch (error) {
      console.error("Talimat güncelleme hatası:", error);
      toast({ variant: "destructive", title: "Hata", description: "Ödeme talimatı güncellenemedi." });
      setIsLoading(false);
    }
  };
  
  if (isPageLoading) {
    return <PageSkeleton />;
  }
  
  if (!template) {
      return null;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Talimatı Düzenle</h1>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <Card>
             <CardHeader>
                <CardTitle>{template.templateName}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField control={form.control} name="templateName" render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Talimat Adı</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="companyId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Firma</FormLabel>
                     <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger><SelectValue/></SelectTrigger></FormControl>
                        <SelectContent>{companies.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                      </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="department" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Departman</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="description" render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Açıklama</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="amount" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tutar (TRY)</FormLabel>
                    <FormControl><Input type="number" step="0.01" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="invoiceNo" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fatura No (İsteğe Bağlı)</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
            </CardContent>
            <CardFooter className="flex gap-2">
              <Button type="submit" disabled={isLoading}>{isLoading ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}</Button>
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


function PageSkeleton() {
    return (
        <div className="space-y-6">
            <Skeleton className="h-10 w-48" />
            <Card>
                <CardHeader>
                    <Skeleton className="h-8 w-1/3" />
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="md:col-span-2 space-y-2"><Skeleton className="h-4 w-1/6" /><Skeleton className="h-10 w-full" /></div>
                        <div className="space-y-2"><Skeleton className="h-4 w-1/4" /><Skeleton className="h-10 w-full" /></div>
                        <div className="space-y-2"><Skeleton className="h-4 w-1/4" /><Skeleton className="h-10 w-full" /></div>
                         <div className="md:col-span-2 space-y-2"><Skeleton className="h-4 w-1/6" /><Skeleton className="h-10 w-full" /></div>
                        <div className="space-y-2"><Skeleton className="h-4 w-1/4" /><Skeleton className="h-10 w-full" /></div>
                        <div className="space-y-2"><Skeleton className="h-4 w-1/4" /><Skeleton className="h-10 w-full" /></div>
                    </div>
                </CardContent>
                 <CardFooter>
                    <Skeleton className="h-10 w-28" />
                </CardFooter>
            </Card>
        </div>
    )
}
