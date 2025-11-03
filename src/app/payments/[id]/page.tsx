'use client';
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { getPayment, updatePayment, listCompanies } from "@/lib/firestore";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Card, CardContent, CardHeader, CardTitle, CardFooter, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Download } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { useEffect, useState } from "react";
import type { Company, Payment, PaymentStatus } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";

const Schema = z.object({
  requesterName: z.string().min(1, "Requester name is required."),
  department: z.string().optional(),
  companyId: z.string().min(1, "Please select a company."),
  description: z.string().optional(),
  amount: z.coerce.number({invalid_type_error: "Amount must be a number."}).positive("Amount must be positive."),
  dueDate: z.date({ required_error: "Due date is required." }),
  invoiceNo: z.string().optional(),
  status: z.enum(["pending", "approved", "paid", "rejected"]),
  bankName: z.string().optional().nullable(),
});

type FormValues = z.infer<typeof Schema>;

export default function PaymentDetailPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { toast } = useToast();
  const [payment, setPayment] = useState<Payment | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isPageLoading, setIsPageLoading] = useState(true);

  const form = useForm<FormValues>({
    resolver: zodResolver(Schema),
  });

  useEffect(() => {
    async function fetchData() {
      setIsPageLoading(true);
      const [paymentData, companiesData] = await Promise.all([
        getPayment(params.id),
        listCompanies({ size: 1000 })
      ]);
      
      if (paymentData) {
        setPayment(paymentData);
        setCompanies(companiesData.items);
        form.reset({
            ...paymentData,
            dueDate: new Date(paymentData.dueDate)
        });
      } else {
        toast({ variant: "destructive", title: "Error", description: "Payment not found." });
        router.push('/payments');
      }
      setIsPageLoading(false);
    }
    fetchData();
  }, [params.id, form, router, toast]);

  const onSubmit = async (values: FormValues) => {
    setIsLoading(true);
    const selectedCompany = companies.find(c => c.id === values.companyId);
    if (!selectedCompany) {
      toast({ variant: "destructive", title: "Error", description: "Selected company not found." });
      setIsLoading(false);
      return;
    }

    try {
      const payload = {
        ...values,
        companyName: selectedCompany.name,
      };
      await updatePayment(params.id, payload);
      toast({ title: "Success", description: "Payment request updated." });
      router.push(`/payments`);
    } catch (error) {
      toast({ variant: "destructive", title: "Error", description: "Failed to update payment request." });
      setIsLoading(false);
    }
  };

  const handleStatusChange = async (status: PaymentStatus) => {
    setIsLoading(true);
     try {
      await updatePayment(params.id, { status });
      form.setValue('status', status);
      toast({ title: "Success", description: `Payment marked as ${status}.` });
    } catch (error) {
      toast({ variant: "destructive", title: "Error", description: "Failed to update status." });
    }
    setIsLoading(false);
  }

  const handleExport = async (format: 'pdf' | 'xlsx') => {
    toast({ title: "Export", description: `Exporting to ${format} is not implemented yet.`});
    // In a real app, you would call the API route:
    // const response = await fetch(`/api/export/${format}`, {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify({ rows: [payment], title: `Payment ${payment?.invoiceNo}` })
    // });
    // ... handle download
  }

  if (isPageLoading) {
    return <PageSkeleton />;
  }
  
  if (!payment) {
      return null;
  }

  return (
    <div className="space-y-6">
       <div className="flex items-center justify-between">
            <h1 className="text-3xl font-bold">Edit Payment</h1>
            <div className="flex gap-2">
                <Button variant="outline" onClick={() => handleExport('pdf')}><Download className="mr-2 h-4 w-4" /> Export PDF</Button>
            </div>
       </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <Card>
            <CardHeader>
                <CardTitle>Payment Details</CardTitle>
                <CardDescription>
                    Created on {format(new Date(payment.createdAt), "PPP")} &bull; Last updated on {format(new Date(payment.updatedAt), "PPP")}
                </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField control={form.control} name="requesterName" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Requester Name</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="department" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Department</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="companyId" render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Company</FormLabel>
                     <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>{companies.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                      </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="description" render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Description</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="amount" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Amount (TRY)</FormLabel>
                    <FormControl><Input type="number" step="0.01" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                 <FormField control={form.control} name="dueDate" render={({ field }) => (
                  <FormItem className="flex flex-col pt-2">
                    <FormLabel>Due Date</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button variant={"outline"} className={cn("pl-3 text-left font-normal", !field.value && "text-muted-foreground")}>
                            {field.value ? format(field.value, "PPP") : <span>Pick a date</span>}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="invoiceNo" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Invoice No</FormLabel>
                    <FormControl><Input {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                 <FormField control={form.control} name="status" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                     <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                            <SelectItem value="pending">Pending</SelectItem>
                            <SelectItem value="approved">Approved</SelectItem>
                            <SelectItem value="paid">Paid</SelectItem>
                            <SelectItem value="rejected">Rejected</SelectItem>
                        </SelectContent>
                      </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                 <FormField control={form.control} name="bankName" render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Bank</FormLabel>
                     <Select onValueChange={field.onChange} defaultValue={field.value || ""}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Assign a bank" /></SelectTrigger></FormControl>
                        <SelectContent>
                            <SelectItem value="Akbank">Akbank</SelectItem>
                            <SelectItem value="Ziraat">Ziraat</SelectItem>
                            <SelectItem value="Vakıfbank">Vakıfbank</SelectItem>
                        </SelectContent>
                      </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
            </CardContent>
            <CardFooter className="flex justify-between">
                <div className="flex gap-2">
                    <Button type="submit" disabled={isLoading}>{isLoading ? 'Saving...' : 'Save Changes'}</Button>
                    <Button variant="ghost" asChild><Link href="/payments">Cancel</Link></Button>
                </div>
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
            <div className="flex items-center justify-between">
                <Skeleton className="h-10 w-48" />
                <Skeleton className="h-10 w-32" />
            </div>
            <Card>
                <CardHeader>
                    <Skeleton className="h-8 w-1/3" />
                    <Skeleton className="h-4 w-1/2" />
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2"><Skeleton className="h-4 w-1/4" /><Skeleton className="h-10 w-full" /></div>
                        <div className="space-y-2"><Skeleton className="h-4 w-1/4" /><Skeleton className="h-10 w-full" /></div>
                        <div className="md:col-span-2 space-y-2"><Skeleton className="h-4 w-1/6" /><Skeleton className="h-10 w-full" /></div>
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
