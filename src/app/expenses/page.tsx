'use client';

import { useState, useEffect } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle, CardFooter, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Trash2, PlusCircle, History, Scan, Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { createExpenseReport, listExpenseReports } from '@/lib/firestore';
import type { ExpenseReport, ExpenseCategory, PaymentStatus } from '@/lib/types';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { processExpenseReceipt } from '@/ai/flows/expense-ocr-flow';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';


const ExpenseItemSchema = z.object({
  date: z.date({ required_error: 'Tarih zorunludur.' }),
  receiptNo: z.string().min(1, 'Fiş No zorunludur.'),
  vat: z.coerce.number().min(0, 'KDV pozitif olmalı.').default(0),
  description: z.string().min(1, 'Açıklama zorunludur.'),
  category: z.enum(["Ulaşım", "Yakıt", "Yemek", "Temsil", "Otel", "Diğer"]),
  price: z.coerce.number().positive('Fiyat pozitif olmalı.'),
});

const ExpenseReportSchema = z.object({
  period: z.string().min(1, 'Dönem seçimi zorunludur.'),
  items: z.array(ExpenseItemSchema).min(1, 'En az bir masraf kalemi eklemelisiniz.'),
});

type FormValues = z.infer<typeof ExpenseReportSchema>;
const categories: ExpenseCategory[] = ["Ulaşım", "Yakıt", "Yemek", "Temsil", "Otel", "Diğer"];

export default function ExpensesPage() {
  const { user, userProfile } = useAuth();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [isOcrLoading, setOcrLoading] = useState(false);
  const [ocrFile, setOcrFile] = useState<File | null>(null);
  const [isHistoryOpen, setHistoryOpen] = useState(false);
  const [pastReports, setPastReports] = useState<ExpenseReport[]>([]);
  const [isHistoryLoading, setHistoryLoading] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(ExpenseReportSchema),
    defaultValues: {
      period: `${new Date().toLocaleString('tr-TR', { month: 'long' })} ${new Date().getFullYear()}`,
      items: [{ date: new Date(), receiptNo: '', vat: 20, description: '', category: 'Diğer', price: 0 }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'items',
  });

  useEffect(() => {
    if (isHistoryOpen && user) {
        setHistoryLoading(true);
        listExpenseReports({ userId: user.uid, isAdmin: userProfile?.role === 'admin' })
            .then(setPastReports)
            .finally(() => setHistoryLoading(false));
    }
  }, [isHistoryOpen, user, userProfile?.role]);

  const totalAmount = form.watch('items').reduce((acc, item) => acc + (item.price || 0), 0);

  const onSubmit = async (values: FormValues) => {
    if (!user || !userProfile) {
      toast({ variant: 'destructive', title: 'Hata', description: 'Masraf göndermek için giriş yapmalısınız.' });
      return;
    }

    setIsLoading(true);
    try {
      const reportPayload = {
        period: values.period,
        items: values.items.map(item => ({ ...item, id: crypto.randomUUID() })),
        totalAmount,
        requesterId: user.uid,
        requesterName: userProfile.displayName || user.email!,
      };
      await createExpenseReport(reportPayload);
      toast({ title: 'Başarılı', description: 'Masraf bildiriminiz onaya gönderildi.' });
      form.reset();
    } catch (error) {
      console.error('Masraf bildirimi oluşturma hatası:', error);
      toast({ variant: 'destructive', title: 'Hata', description: 'Masraf bildirimi oluşturulamadı.' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleOcrFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      const file = event.target.files[0];
      setOcrFile(file);
      handleOcrScan(file);
      event.target.value = ''; // Reset file input
    }
  };

  const handleOcrScan = async (file: File) => {
    setOcrLoading(true);
    try {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = async () => {
        const base64Image = reader.result as string;
        const result = await processExpenseReceipt({ receiptImage: base64Image });
        
        append({
            date: result.date ? new Date(result.date) : new Date(),
            receiptNo: result.receiptNo || '',
            vat: result.vat || 20,
            price: result.total || 0,
            description: '', // User needs to fill this
            category: 'Diğer', // User needs to select this
        }, { shouldFocus: true });

        toast({ title: "Fiş Okundu", description: "Fiş bilgileri forma eklendi. Lütfen açıklamayı ve kategoriyi kontrol edin." });
      };
    } catch (error) {
      console.error("OCR Hatası:", error);
      toast({ variant: 'destructive', title: "OCR Hatası", description: "Fiş taranamadı. Lütfen bilgileri manuel olarak girin." });
    } finally {
      setOcrLoading(false);
      setOcrFile(null);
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
        <h1 className="text-3xl font-bold">Masraf Yönetimi</h1>
        <div className='flex items-center gap-2'>
            <Dialog open={isHistoryOpen} onOpenChange={setHistoryOpen}>
                <DialogTrigger asChild><Button variant="outline"><History className="mr-2 h-4 w-4" /> Geçmiş</Button></DialogTrigger>
                <DialogContent className="max-w-4xl">
                    <DialogHeader>
                        <DialogTitle>Masraf Bildirim Geçmişi</DialogTitle>
                        <DialogDescription>Önceki masraf bildirimleriniz ve durumları.</DialogDescription>
                    </DialogHeader>
                    <div className="max-h-[60vh] overflow-y-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Dönem</TableHead>
                                    {userProfile?.role === 'admin' && <TableHead>Talep Eden</TableHead>}
                                    <TableHead>Tarih</TableHead>
                                    <TableHead className='text-right'>Tutar</TableHead>
                                    <TableHead>Durum</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {isHistoryLoading ? (
                                    <TableRow><TableCell colSpan={5} className="text-center">Yükleniyor...</TableCell></TableRow>
                                ) : pastReports.length > 0 ? (
                                    pastReports.map(report => (
                                        <TableRow key={report.id}>
                                            <TableCell>{report.period}</TableCell>
                                            {userProfile?.role === 'admin' && <TableCell>{report.requesterName}</TableCell>}
                                            <TableCell>{format(new Date(report.createdAt), 'dd.MM.yyyy')}</TableCell>
                                            <TableCell className='text-right font-mono'>{report.totalAmount.toLocaleString('tr-TR', {style: 'currency', currency: 'TRY'})}</TableCell>
                                            <TableCell><Badge variant={getStatusVariant(report.status)}>{getStatusText(report.status)}</Badge></TableCell>
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow><TableCell colSpan={5} className="h-24 text-center">Geçmiş masraf bildirimi bulunamadı.</TableCell></TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </DialogContent>
            </Dialog>
            <Button onClick={() => document.getElementById('ocr-input')?.click()} disabled={isOcrLoading}>
              {isOcrLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Scan className="mr-2 h-4 w-4" />}
              Fiş Tara
            </Button>
            <input type="file" id="ocr-input" accept="image/*" className="hidden" onChange={handleOcrFileChange} />
        </div>
      </div>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <Card>
            <CardHeader>
                <FormField
                    control={form.control}
                    name="period"
                    render={({ field }) => (
                        <FormItem className='max-w-xs'>
                        <FormLabel>Masraf Dönemi</FormLabel>
                        <FormControl>
                            <Input {...field} placeholder="Örn: Ocak 2024" />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                />
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[150px]">Tarih</TableHead>
                    <TableHead>Fiş No</TableHead>
                    <TableHead className="w-[100px]">KDV (%)</TableHead>
                    <TableHead>Açıklama</TableHead>
                    <TableHead className="w-[180px]">Kategori</TableHead>
                    <TableHead className="text-right">Tutar</TableHead>
                    <TableHead className="w-[50px]"><span className="sr-only">Sil</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((field, index) => (
                    <TableRow key={field.id}>
                      <TableCell>
                        <FormField control={form.control} name={`items.${index}.date`} render={({ field }) => (
                           <Popover>
                            <PopoverTrigger asChild>
                              <Button variant="outline" className={cn('w-full justify-start text-left font-normal', !field.value && 'text-muted-foreground')}>
                                {field.value ? format(field.value, 'dd.MM.yyyy') : <span>Tarih seç</span>}
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent>
                          </Popover>
                        )} />
                      </TableCell>
                      <TableCell><FormField control={form.control} name={`items.${index}.receiptNo`} render={({ field }) => <Input {...field} />} /></TableCell>
                      <TableCell><FormField control={form.control} name={`items.${index}.vat`} render={({ field }) => <Input type="number" {...field} />} /></TableCell>
                      <TableCell><FormField control={form.control} name={`items.${index}.description`} render={({ field }) => <Input {...field} />} /></TableCell>
                      <TableCell>
                        <FormField control={form.control} name={`items.${index}.category`} render={({ field }) => (
                           <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                            <SelectContent>{categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                          </Select>
                        )} />
                      </TableCell>
                      <TableCell><FormField control={form.control} name={`items.${index}.price`} render={({ field }) => <Input type="number" className="text-right" {...field} />} /></TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" onClick={() => remove(index)} disabled={fields.length <= 1}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => append({ date: new Date(), receiptNo: '', vat: 20, description: '', category: 'Diğer', price: 0 })}>
                <PlusCircle className="mr-2 h-4 w-4" /> Satır Ekle
              </Button>
            </CardContent>
            <CardFooter className="flex justify-between items-center">
              <div className="text-xl font-bold">
                Toplam Ödenek: <span className="font-mono">{totalAmount.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' })}</span>
              </div>
              <Button type="submit" disabled={isLoading}>{isLoading ? 'Gönderiliyor...' : 'Masraf Bildirimini Onaya Gönder'}</Button>
            </CardFooter>
          </Card>
        </form>
      </Form>
    </div>
  );
}
