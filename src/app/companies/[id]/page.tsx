'use client';
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { getCompany, updateCompany, listCompanyIbans, createCompanyIban, deleteCompanyIban } from "@/lib/firestore";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Card, CardContent, CardHeader, CardTitle, CardFooter, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Company, Iban } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlusCircle, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const CompanySchema = z.object({
  code: z.string().min(1, "Company code is required."),
  name: z.string().min(1, "Company name is required."),
  taxId: z.string().optional(),
  taxOffice: z.string().optional(),
  contactName: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email("Invalid email address.").optional().or(z.literal('')),
  dueDay: z.coerce.number().min(1).max(31).optional(),
  address: z.string().optional(),
});
type CompanyFormValues = z.infer<typeof CompanySchema>;

const IbanSchema = z.object({
  bankName: z.string().min(1, "Bank name is required."),
  iban: z.string().min(26, "IBAN must be valid.").max(34),
});
type IbanFormValues = z.infer<typeof IbanSchema>;


export default function CompanyDetailPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { toast } = useToast();
  const [company, setCompany] = useState<Company | null>(null);
  const [ibans, setIbans] = useState<Iban[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isPageLoading, setIsPageLoading] = useState(true);
  const [isIbanDialogOpen, setIbanDialogOpen] = useState(false);

  const companyForm = useForm<CompanyFormValues>({
    resolver: zodResolver(CompanySchema),
  });

  const ibanForm = useForm<IbanFormValues>({
    resolver: zodResolver(IbanSchema),
    defaultValues: { bankName: "", iban: "" },
  });

  const fetchCompanyData = async () => {
    const companyData = await getCompany(params.id);
    if (companyData) {
      setCompany(companyData);
      companyForm.reset(companyData);
    } else {
      toast({ variant: "destructive", title: "Error", description: "Company not found." });
      router.push('/companies');
    }
  };

  const fetchIbans = async () => {
    const ibanData = await listCompanyIbans(params.id);
    setIbans(ibanData);
  };
  
  useEffect(() => {
    setIsPageLoading(true);
    Promise.all([fetchCompanyData(), fetchIbans()]).finally(() => setIsPageLoading(false));
  }, [params.id]);

  const onCompanySubmit = async (values: CompanyFormValues) => {
    setIsLoading(true);
    try {
      await updateCompany(params.id, values);
      toast({ title: "Success", description: "Company updated." });
      fetchCompanyData(); // re-fetch to get updatedAt
    } catch (error) {
      toast({ variant: "destructive", title: "Error", description: "Failed to update company." });
    }
    setIsLoading(false);
  };
  
  const onIbanSubmit = async (values: IbanFormValues) => {
    setIsLoading(true);
    try {
        await createCompanyIban(params.id, values);
        toast({ title: "Success", description: "IBAN added." });
        ibanForm.reset();
        setIbanDialogOpen(false);
        fetchIbans();
    } catch(error) {
        toast({ variant: "destructive", title: "Error", description: "Failed to add IBAN." });
    }
    setIsLoading(false);
  }

  const handleDeleteIban = async (ibanId: string) => {
    if (confirm("Are you sure you want to delete this IBAN?")) {
        try {
            await deleteCompanyIban(params.id, ibanId);
            toast({ title: "Success", description: "IBAN deleted." });
            fetchIbans();
        } catch(error) {
            toast({ variant: "destructive", title: "Error", description: "Failed to delete IBAN." });
        }
    }
  }

  if (isPageLoading) return <PageSkeleton />;
  if (!company) return null;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{company.name}</h1>
      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">Company Details</TabsTrigger>
          <TabsTrigger value="ibans">IBANs</TabsTrigger>
        </TabsList>
        <TabsContent value="details">
          <Form {...companyForm}>
            <form onSubmit={companyForm.handleSubmit(onCompanySubmit)}>
              <Card>
                <CardHeader>
                  <CardTitle>Company Information</CardTitle>
                  <CardDescription>Created on {company.createdAt.toLocaleDateString()}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Form fields here */}
                    <FormField control={companyForm.control} name="name" render={({ field }) => ( <FormItem><FormLabel>Company Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={companyForm.control} name="code" render={({ field }) => ( <FormItem><FormLabel>Company Code</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={companyForm.control} name="taxId" render={({ field }) => ( <FormItem><FormLabel>Tax ID</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={companyForm.control} name="taxOffice" render={({ field }) => ( <FormItem><FormLabel>Tax Office</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={companyForm.control} name="contactName" render={({ field }) => ( <FormItem><FormLabel>Contact Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={companyForm.control} name="phone" render={({ field }) => ( <FormItem><FormLabel>Phone</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={companyForm.control} name="email" render={({ field }) => ( <FormItem><FormLabel>Email</FormLabel><FormControl><Input type="email" {...field} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={companyForm.control} name="dueDay" render={({ field }) => ( <FormItem><FormLabel>Due Day</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>)} />
                    <FormField control={companyForm.control} name="address" render={({ field }) => ( <FormItem className="md:col-span-2"><FormLabel>Address</FormLabel><FormControl><Textarea {...field} /></FormControl><FormMessage /></FormItem>)} />
                  </div>
                </CardContent>
                <CardFooter className="flex gap-2">
                  <Button type="submit" disabled={isLoading}>{isLoading ? 'Saving...' : 'Save Changes'}</Button>
                  <Button variant="ghost" asChild><Link href="/companies">Back to List</Link></Button>
                </CardFooter>
              </Card>
            </form>
          </Form>
        </TabsContent>
        <TabsContent value="ibans">
          <Card>
            <CardHeader>
                <div className="flex justify-between items-center">
                    <CardTitle>Bank Accounts (IBAN)</CardTitle>
                    <Dialog open={isIbanDialogOpen} onOpenChange={setIbanDialogOpen}>
                        <DialogTrigger asChild>
                            <Button size="sm"><PlusCircle className="mr-2 h-4 w-4"/> Add IBAN</Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader><DialogTitle>New IBAN</DialogTitle></DialogHeader>
                            <Form {...ibanForm}>
                                <form onSubmit={ibanForm.handleSubmit(onIbanSubmit)} className="space-y-4">
                                    <FormField control={ibanForm.control} name="bankName" render={({ field }) => ( <FormItem><FormLabel>Bank Name</FormLabel><FormControl><Input placeholder="Akbank" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                    <FormField control={ibanForm.control} name="iban" render={({ field }) => ( <FormItem><FormLabel>IBAN</FormLabel><FormControl><Input placeholder="TR..." {...field} /></FormControl><FormMessage /></FormItem>)} />
                                    <Button type="submit" disabled={isLoading}>{isLoading ? 'Adding...' : 'Add IBAN'}</Button>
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
                    <TableHead>Bank Name</TableHead>
                    <TableHead>IBAN</TableHead>
                    <TableHead><span className="sr-only">Actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ibans.length > 0 ? ibans.map(iban => (
                    <TableRow key={iban.id}>
                      <TableCell>{iban.bankName}</TableCell>
                      <TableCell className="font-mono">{iban.iban}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => handleDeleteIban(iban.id)}>
                            <Trash2 className="h-4 w-4" />
                            <span className="sr-only">Delete</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  )) : (
                    <TableRow><TableCell colSpan={3} className="h-24 text-center">No IBANs added yet.</TableCell></TableRow>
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
