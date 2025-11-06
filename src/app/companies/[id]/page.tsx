'use client';
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { getCompany, updateCompany, listCompanyIbans, createCompanyIban, deleteCompanyIban, listCompanyBudgetHistory } from "@/lib/firestore";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Card, CardContent, CardHeader, CardTitle, CardFooter, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { useEffect, useState, use } from "react";
import type { Company, Iban, BudgetHistory } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlusCircle, Trash2, History } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";

const CompanySchema = z.object({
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
});
type CompanyFormValues = z.infer<typeof CompanySchema>;

const IbanSchema = z.object({
  bankName: z.string().min(1, "Banka adı zorunludur."),
  iban: z.string().min(26, "IBAN geçerli olmalıdır.").max(34),
  accountNumber: z.string().optional(),
  branch: z.string().optional(),
});
type IbanFormValues = z.infer<typeof IbanSchema>;


export default function CompanyDetailPage({ params }: { params: { id: string } }) {
  const { id } = use(params);
  const router = useRouter();
  const { toast } = useToast();
  const [company, setCompany] = useState<Company | null>(null);
  const [ibans, setIbans] = useState<Iban[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isPageLoading, setIsPageLoading] = useState(true);
  const [isIbanDialogOpen, setIbanDialogOpen] = useState(false);
  const [isHistoryModalOpen, setHistoryModalOpen] = useState(false);
  const [budgetHistory, setBudgetHistory] = useState<BudgetHistory[]>([]);
  const [isHistoryLoading, setHistoryLoading] = useState(false);

  const companyForm = useForm<CompanyFormValues>({
    resolver: zodResolver(CompanySchema),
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
    },
  });

  const ibanForm = useForm<IbanFormValues>({
    resolver: zodResolver(IbanSchema),
    defaultValues: { bankName: "", iban: "", accountNumber: "", branch: "" },
  });

  useEffect(() => {
    const fetchCompanyData = async () => {
      const companyData = await getCompany(id);
      if (companyData) {
        setCompany(companyData);
        companyForm.reset({
          ...companyData,
          taxId: companyData.taxId || "",
          taxOffice: companyData.taxOffice || "",
          contactName: companyData.contactName || "",
          phone: companyData.phone || "",
          email: companyData.email || "",
          address: companyData.address || "",
          dueDay: companyData.dueDay || null,
          budget: companyData.budget || null,
        });
      } else {
        toast({ variant: "destructive", title: "Hata", description: "Firma bulunamadı." });
        router.push('/companies');
      }
    };
  
    const fetchIbans = async () => {
      const ibanData = await listCompanyIbans(id);
      setIbans(ibanData);
    };

    setIsPageLoading(true);
    Promise.all([fetchCompanyData(), fetchIbans()]).finally(() => setIsPageLoading(false));
  }, [id, router, toast]);

  useEffect(() => {
    if (isHistoryModalOpen) {
      setHistoryLoading(true);
      listCompanyBudgetHistory(id).then(history => {
        setBudgetHistory(history);
        setHistoryLoading(false);
      });
    }
  }, [id, isHistoryModalOpen]);

  const onCompanySubmit = async (values: CompanyFormValues) => {
    setIsLoading(true);
    try {
       const payload = {
        ...values,
        dueDay: values.dueDay || undefined,
        budget: values.budget || undefined,
      };
      await updateCompany(id, payload);
      toast({ title: "Başarılı", description: "Firma güncellendi." });
      // Re-fetch to get updated data, can be optimized
      const companyData = await getCompany(id);
      if(companyData) setCompany(companyData);

    } catch (error) {
      toast({ variant: "destructive", title: "Hata", description: "Firma güncellenemedi." });
    }
    setIsLoading(false);
  };
  
  const onIbanSubmit = async (values: IbanFormValues) => {
    setIsLoading(true);
    try {
        await createCompanyIban(id, values);
        toast({ title: "Başarılı", description: "IBAN eklendi." });
        ibanForm.reset();
        setIbanDialogOpen(false);
        const ibanData = await listCompanyIbans(id);
        setIbans(ibanData);
    } catch(error) {
        toast({ variant: "destructive", title: "Hata", description: "IBAN eklenemedi." });
    }
    setIsLoading(false);
  }

  const handleDeleteIban = async (ibanId: string) => {
    if (confirm("Bu IBAN'ı silmek istediğinizden emin misiniz?")) {
        try {
            await deleteCompanyIban(id, ibanId);
            toast({ title: "Başarılı", description: "IBAN silindi." });
            const ibanData = await listCompanyIbans(id);
            setIbans(ibanData);
        } catch(error) {
            toast({ variant: "destructive", title: "Hata", description: "IBAN silinemedi." });
        }
    }
  }

  const formatTRY = (n: number) => n.toLocaleString("tr-TR", { style: "currency", currency: "TRY" });

  if (isPageLoading) return <PageSkeleton />;
  if (!company) return null;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{company.name}</h1>
      <Tabs defaultValue="details">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="details">Firma Detayları</TabsTrigger>
          <TabsTrigger value="ibans">IBAN'lar</TabsTrigger>
        </TabsList>
        <TabsContent value="details">
          <Form {...companyForm}>
            <form onSubmit={companyForm.handleSubmit(onCompanySubmit)}>
              <Card>
                <CardHeader className="flex-row items-center justify-between">
                    <div>
                        <CardTitle>Firma Bilgileri</CardTitle>
                        <CardDescription>Oluşturulma tarihi {new Date(company.createdAt).toLocaleDateString()}</CardDescription>
                    </div>
                     <Dialog open={isHistoryModalOpen} onOpenChange={setHistoryModalOpen}>
                        <DialogTrigger asChild>
                            <Button variant="outline"><History className="mr-2 h-4 w-4"/>Geçmiş</Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl">
                            <DialogHeader>
                                <DialogTitle>{company.name} Bütçe Geçmişi</DialogTitle>
                                <DialogDescription>
                                    Firma için yapılmış tüm bütçe değişiklikleri.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="max-h-96 overflow-y-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Değişiklik Tarihi</TableHead>
                                            <TableHead>Eski Bütçe</TableHead>
                                            <TableHead>Yeni Bütçe</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {isHistoryLoading ? (
                                             <TableRow><TableCell colSpan={3} className="text-center p-4"><Skeleton className="h-8 w-full" /></TableCell></TableRow>
                                        ) : budgetHistory.length > 0 ? (
                                            budgetHistory.map(h => (
                                                <TableRow key={h.id}>
                                                    <TableCell>{new Date(h.changedAt).toLocaleString('tr-TR')}</TableCell>
                                                    <TableCell>{formatTRY(h.oldBudget)}</TableCell>
                                                    <TableCell>{formatTRY(h.newBudget)}</TableCell>
                                                </TableRow>
                                            ))
                                        ) : (
                                            <TableRow><TableCell colSpan={3} className="text-center p-8">Bu firma için bütçe geçmişi bulunamadı.</TableCell></TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </DialogContent>
                    </Dialog>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Form fields here */}
                    <FormField control={companyForm.control} name="name" render={({ field }) => ( <FormItem><FormLabel>Firma Adı</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={companyForm.control} name="code" render={({ field }) => ( <FormItem><FormLabel>Firma Kodu</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={companyForm.control} name="taxId" render={({ field }) => ( <FormItem><FormLabel>Vergi Numarası</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={companyForm.control} name="taxOffice" render={({ field }) => ( <FormItem><FormLabel>Vergi Dairesi</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={companyForm.control} name="contactName" render={({ field }) => ( <FormItem><FormLabel>Yetkili Adı</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={companyForm.control} name="phone" render={({ field }) => ( <FormItem><FormLabel>Telefon</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={companyForm.control} name="email" render={({ field }) => ( <FormItem><FormLabel>E-posta</FormLabel><FormControl><Input type="email" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={companyForm.control} name="dueDay" render={({ field }) => ( <FormItem><FormLabel>Vade Günü</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={companyForm.control} name="budget" render={({ field }) => ( <FormItem><FormLabel>Bütçe (TRY)</FormLabel><FormControl><Input type="number" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={companyForm.control} name="address" render={({ field }) => ( <FormItem className="md:col-span-2"><FormLabel>Adres</FormLabel><FormControl><Textarea {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
                  </div>
                </CardContent>
                <CardFooter className="flex flex-col sm:flex-row gap-2">
                  <Button type="submit" disabled={isLoading} className="w-full sm:w-auto">{isLoading ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}</Button>
                  <Button variant="ghost" asChild className="w-full sm:w-auto"><Link href="/companies">Listeye Geri Dön</Link></Button>
                </CardFooter>
              </Card>
            </form>
          </Form>
        </TabsContent>
        <TabsContent value="ibans">
          <Card>
            <CardHeader>
                <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                    <CardTitle>Banka Hesapları (IBAN)</CardTitle>
                    <Dialog open={isIbanDialogOpen} onOpenChange={setIbanDialogOpen}>
                        <DialogTrigger asChild>
                            <Button size="sm" className="w-full sm:w-auto"><PlusCircle className="mr-2 h-4 w-4"/> IBAN Ekle</Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader><DialogTitle>Yeni IBAN</DialogTitle></DialogHeader>
                            <Form {...ibanForm}>
                                <form onSubmit={ibanForm.handleSubmit(onIbanSubmit)} className="space-y-4">
                                    <FormField control={ibanForm.control} name="bankName" render={({ field }) => ( <FormItem><FormLabel>Banka Adı</FormLabel><FormControl><Input placeholder="Akbank" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                    <FormField control={ibanForm.control} name="iban" render={({ field }) => ( <FormItem><FormLabel>IBAN</FormLabel><FormControl><Input placeholder="TR..." {...field} /></FormControl><FormMessage /></FormItem>)} />
                                    <FormField control={ibanForm.control} name="accountNumber" render={({ field }) => ( <FormItem><FormLabel>Hesap No (Opsiyonel)</FormLabel><FormControl><Input placeholder="123456" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                    <FormField control={ibanForm.control} name="branch" render={({ field }) => ( <FormItem><FormLabel>Şube (Opsiyonel)</FormLabel><FormControl><Input placeholder="Maslak Şubesi" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                    <Button type="submit" disabled={isLoading}>{isLoading ? 'Ekleniyor...' : 'IBAN Ekle'}</Button>
                                </form>
                            </Form>
                        </DialogContent>
                    </Dialog>
                </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Banka Adı</TableHead>
                    <TableHead>IBAN</TableHead>
                    <TableHead className="hidden sm:table-cell">Hesap No</TableHead>
                    <TableHead className="hidden sm:table-cell">Şube</TableHead>
                    <TableHead><span className="sr-only">İşlemler</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ibans.length > 0 ? ibans.map(iban => (
                    <TableRow key={iban.id}>
                      <TableCell>{iban.bankName}</TableCell>
                      <TableCell className="font-mono">{iban.iban}</TableCell>
                      <TableCell className="hidden sm:table-cell">{iban.accountNumber || "—"}</TableCell>
                      <TableCell className="hidden sm:table-cell">{iban.branch || "—"}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => handleDeleteIban(iban.id)}>
                            <Trash2 className="h-4 w-4" />
                            <span className="sr-only">Sil</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  )) : (
                    <TableRow><TableCell colSpan={5} className="h-24 text-center">Henüz IBAN eklenmemiş.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function PageSkeleton() {
    return (
        <div className="space-y-6">
            <Skeleton className="h-10 w-1/3" />
            <div className="space-y-4">
                <Skeleton className="h-10 w-48" />
                <Card>
                    <CardHeader><Skeleton className="h-8 w-1/4" /></CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2"><Skeleton className="h-4 w-1/4" /><Skeleton className="h-10 w-full" /></div>
                            <div className="space-y-2"><Skeleton className="h-4 w-1/4" /><Skeleton className="h-10 w-full" /></div>
                        </div>
                    </CardContent>
                    <CardFooter><Skeleton className="h-10 w-28" /></CardFooter>
                </Card>
            </div>
        </div>
    )
}
