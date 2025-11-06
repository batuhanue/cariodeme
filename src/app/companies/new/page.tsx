'use client';
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { createCompany, createCompanyIban } from "@/lib/firestore";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Card, CardContent, CardHeader, CardTitle, CardFooter, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";

const Schema = z.object({
  code: z.string().min(1, "Firma kodu zorunludur."),
  name: z.string().min(1, "Firma adı zorunludur."),
  taxId: z.string().optional(),
  taxOffice: z.string().optional(),
  contactName: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email("Geçersiz e-posta adresi.").optional().or(z.literal('')),
  dueDay: z.coerce.number().min(1).max(31).optional().nullable(),
  address: z.string().optional(),
  budget: z.coerce.number().min(0, "Bütçe 0 veya daha büyük olmalıdır.").optional().nullable(),
  // Optional IBAN fields
  bankName: z.string().optional(),
  iban: z.string().optional(),
  accountNumber: z.string().optional(),
  branch: z.string().optional(),
}).refine(data => {
    // If one IBAN field is filled, bankName and iban must be filled.
    if (data.bankName || data.iban || data.accountNumber || data.branch) {
        return !!data.bankName && !!data.iban;
    }
    return true;
}, {
    message: "Banka Adı ve IBAN alanları zorunludur.",
    path: ["bankName"], // Show error under bankName field
});


type FormValues = z.infer<typeof Schema>;

export default function NewCompanyPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(Schema),
    defaultValues: {
      code: "",
      name: "",
      taxId: "",
      taxOffice: "",
      contactName: "",
      phone: "",
      email: "",
      dueDay: null,
      address: "",
      budget: null,
      bankName: "",
      iban: "",
      accountNumber: "",
      branch: "",
    },
  });

  const onSubmit = async (values: FormValues) => {
    setIsLoading(true);
    try {
      const companyPayload = {
        code: values.code,
        name: values.name,
        taxId: values.taxId,
        taxOffice: values.taxOffice,
        contactName: values.contactName,
        phone: values.phone,
        email: values.email,
        dueDay: values.dueDay || undefined,
        address: values.address,
        budget: values.budget || undefined,
      };
      
      const companyId = await createCompany(companyPayload);
      toast({ title: "Başarılı", description: "Firma oluşturuldu." });

      // If IBAN details are provided, create the IBAN for the new company
      if (values.bankName && values.iban) {
        const ibanPayload = {
          bankName: values.bankName,
          iban: values.iban,
          accountNumber: values.accountNumber,
          branch: values.branch,
        };
        await createCompanyIban(companyId, ibanPayload);
        toast({ title: "Başarılı", description: "Banka bilgileri eklendi." });
      }

      router.push(`/companies`);
    } catch (error) {
      console.error(error);
      toast({ variant: "destructive", title: "Hata", description: "Firma oluşturulamadı." });
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Yeni Firma</h1>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <Card>
            <CardHeader>
                <CardTitle>Firma Bilgileri</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Firma Adı</FormLabel>
                    <FormControl><Input placeholder="Acme A.Ş." {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="code" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Firma Kodu</FormLabel>
                    <FormControl><Input placeholder="ACM001" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="taxId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Vergi Numarası</FormLabel>
                    <FormControl><Input placeholder="1234567890" {...field} value={field.value ?? ''} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="taxOffice" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Vergi Dairesi</FormLabel>
                    <FormControl><Input placeholder="Maslak" {...field} value={field.value ?? ''} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="contactName" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Yetkili Adı</FormLabel>
                    <FormControl><Input placeholder="Jane Doe" {...field} value={field.value ?? ''} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="phone" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Telefon</FormLabel>
                    <FormControl><Input placeholder="+90 555 123 4567" {...field} value={field.value ?? ''} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="email" render={({ field }) => (
                  <FormItem>
                    <FormLabel>E-posta</FormLabel>
                    <FormControl><Input type="email" placeholder="iletisim@acme.com" {...field} value={field.value ?? ''} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="dueDay" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Vade Günü</FormLabel>
                    <FormControl><Input type="number" min="1" max="31" placeholder="örn. 15" {...field} value={field.value ?? ''} onChange={field.onChange} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                 <FormField control={form.control} name="budget" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Bütçe (TRY)</FormLabel>
                    <FormControl><Input type="number" placeholder="50000" {...field} value={field.value ?? ''} onChange={field.onChange} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                 <FormField control={form.control} name="address" render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Adres</FormLabel>
                    <FormControl><Textarea placeholder="123 Ana Cad, Herhangibiryer..." {...field} value={field.value ?? ''}/></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
              <CardTitle>Banka Bilgileri (Opsiyonel)</CardTitle>
              <CardDescription>Firmaya ait bir banka hesabı ekleyebilirsiniz.</CardDescription>
            </CardHeader>
            <CardContent>
               <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField control={form.control} name="bankName" render={({ field }) => ( <FormItem><FormLabel>Banka Adı</FormLabel><FormControl><Input placeholder="Akbank" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="iban" render={({ field }) => ( <FormItem><FormLabel>IBAN</FormLabel><FormControl><Input placeholder="TR..." {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="accountNumber" render={({ field }) => ( <FormItem><FormLabel>Hesap No (Opsiyonel)</FormLabel><FormControl><Input placeholder="123456" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="branch" render={({ field }) => ( <FormItem><FormLabel>Şube (Opsiyonel)</FormLabel><FormControl><Input placeholder="Maslak Şubesi" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
               </div>
            </CardContent>
          </Card>

          <div className="flex flex-col sm:flex-row gap-2">
            <Button type="submit" disabled={isLoading} className="w-full sm:w-auto">{isLoading ? 'Kaydediliyor...' : 'Firmayı Kaydet'}</Button>
            <Button variant="ghost" asChild className="w-full sm:w-auto">
              <Link href="/companies">İptal</Link>
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
