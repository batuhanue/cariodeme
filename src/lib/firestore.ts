import {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  startAfter,
  Timestamp,
  documentId,
  where,
  writeBatch,
  collectionGroup,
  QueryConstraint,
  setDoc,
} from "firebase/firestore";
import { initializeFirebase, errorEmitter, FirestorePermissionError } from "@/firebase";
import { decodeCursor, encodeCursor } from "./pagination";
import type { Payment, Company, Iban, PaymentStatus, BankAccount, PaymentTemplate, UserProfile, Role, Department, BudgetHistory, ExpenseReport } from "./types";
import { setDocumentNonBlocking, addDocumentNonBlocking, updateDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase';
import { getAuth, createUserWithEmailAndPassword } from "firebase/auth";


const { firestore: db } = initializeFirebase();
const auth = getAuth();


const toDate = (timestamp: any): Date => {
    if (timestamp instanceof Timestamp) {
        return timestamp.toDate();
    }
    if (typeof timestamp === 'string') {
        return new Date(timestamp);
    }
    // Fallback for serialized data or other formats
    return new Date(timestamp);
};

// Generic converter for documents with timestamps
const createConverter = <T>() => ({
  toFirestore: (data: Partial<T>) => data,
  fromFirestore: (snapshot, options): T => {
    const data = snapshot.data(options);
    const convertedData = { ...data };
    for (const key in convertedData) {
      if (convertedData[key] instanceof Timestamp) {
        convertedData[key] = convertedData[key].toDate();
      }
    }
    return {
      ...convertedData,
      id: snapshot.id,
    } as T;
  },
});

const companyConverter = createConverter<Company>();
const ibanConverter = createConverter<Iban>();
const paymentConverter = createConverter<Payment>();
const bankAccountConverter = createConverter<BankAccount>();
const paymentTemplateConverter = createConverter<PaymentTemplate>();
const userProfileConverter = createConverter<UserProfile>();
const departmentConverter = createConverter<Department>();
const budgetHistoryConverter = createConverter<BudgetHistory>();
const expenseReportConverter = createConverter<ExpenseReport>();


// Payment Functions
export async function createPayment(p: Omit<Payment, "id" | "createdAt" | "updatedAt">) {
  const ref = collection(db, "payments");
  const promise = addDocumentNonBlocking(ref, {
    ...p,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
  const doc = await promise;
  return doc.id;
}

export async function getPayment(id: string): Promise<Payment | null> {
  const docRef = doc(db, "payments", id).withConverter(paymentConverter);
  const snap = await getDoc(docRef);
  return snap.exists() ? snap.data() : null;
}

export async function updatePayment(id: string, data: Partial<Omit<Payment, 'id'>>) {
  const docRef = doc(db, 'payments', id);
  updateDocumentNonBlocking(docRef, {
    ...data,
    updatedAt: Timestamp.now(),
  });
}


export async function listPayments(opts: {
  size?: number;
  cursor?: string | null;
  q?: string;
  status?: PaymentStatus;
  bank?: string;
  companyId?: string;
  requesterName?: string;
  department?: string;
}) {
  const size = Math.min(Math.max(opts.size ?? 20, 1), 100);
  const paymentsRef = collection(db, "payments");

  const constraints: QueryConstraint[] = [
    orderBy("createdAt", "desc"),
  ];

  if(opts.status) constraints.push(where("status", "==", opts.status));
  if(opts.bank) constraints.push(where("bankName", "==", opts.bank));
  if(opts.companyId) constraints.push(where("companyId", "==", opts.companyId));
  if(opts.requesterName) constraints.push(where("requesterName", "==", opts.requesterName));
  if(opts.department) constraints.push(where("department", "==", opts.department));
  
  // Note: Firestore requires the first orderBy field to be the same as the where field if you have an inequality filter.
  // We don't have one here, but it's good to keep in mind.
  // For client-side text search on 'q', we fetch and then filter.
  // For a more scalable solution, a dedicated search service like Algolia or Elasticsearch would be needed.

  const c = decodeCursor(opts.cursor);
  if (c) {
    constraints.push(startAfter(Timestamp.fromMillis(c.ts), c.id));
  }
  
  constraints.push(limit(size + 1));
  
  const finalQuery = query(paymentsRef, ...constraints);

  const snap = await getDocs(finalQuery.withConverter(paymentConverter));
  
  let items = snap.docs.map(doc => doc.data());

  const hasNextPage = items.length > size;
  if(hasNextPage) items.pop();

  // Client-side text search for 'q' after fetching
  if (opts.q) {
      items = items.filter(p => 
        (p.companyName ?? "").toLowerCase().includes(opts.q!.toLowerCase()) ||
        (p.description ?? "").toLowerCase().includes(opts.q!.toLowerCase()) ||
        (p.invoiceNo ?? "").toLowerCase().includes(opts.q!.toLowerCase())
      );
  }

  const lastItem = items.length > 0 ? items[items.length - 1] : null;

  const nextCursor = hasNextPage && lastItem ? encodeCursor(lastItem.createdAt.getTime(), lastItem.id) : null;

  return { items, nextCursor };
}


// Company Functions
export async function createCompany(c: Omit<Company, "id" | "createdAt" | "updatedAt">) {
  const ref = collection(db, "companies");
  const promise = addDocumentNonBlocking(ref, {
    ...c,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
  const doc = await promise;
  return doc.id;
}

export async function getCompany(id: string): Promise<Company | null> {
  const docRef = doc(db, "companies", id).withConverter(companyConverter);
  const snap = await getDoc(docRef);
  return snap.exists() ? snap.data() : null;
}

export async function updateCompany(id: string, data: Partial<Omit<Company, 'id'>>) {
  const docRef = doc(db, 'companies', id);
  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error("Kullanıcı girişi yapılmamış.");
  }
  
  const batch = writeBatch(db);
  
  // Get the current document to compare budget
  const currentDocSnap = await getDoc(docRef);
  if (!currentDocSnap.exists()) {
    throw new Error("Firma bulunamadı.");
  }
  const oldBudget = currentDocSnap.data().budget ?? 0;

  const updateData = { ...data, updatedAt: Timestamp.now() };
  batch.update(docRef, updateData);
  
  // If budget was changed, create a history record
  let historyData: Omit<BudgetHistory, 'id'> | null = null;
  const newBudget = data.budget ?? 0;
  if (data.budget !== undefined && newBudget !== oldBudget) {
    const historyRef = doc(collection(db, 'companies', id, 'history'));
    historyData = {
      changedAt: Timestamp.now(),
      oldBudget: oldBudget,
      newBudget: newBudget,
      changedBy: currentUser.uid,
    };
    batch.set(historyRef, historyData);
  }
  
  batch.commit().catch(serverError => {
    // This assumes if the batch fails, it's most likely due to permissions.
    // A more robust implementation might inspect the error code.
    const permissionError = new FirestorePermissionError({
        // Even if the history write is the one failing, report the primary action path.
        path: docRef.path,
        operation: 'update',
        requestResourceData: updateData,
    });
    errorEmitter.emit('permission-error', permissionError);
  });
}

export async function listCompanies(opts: { size?: number; cursor?: string | null; q?: string }) {
  const size = Math.min(Math.max(opts.size ?? 20, 1), 100);
  const companiesRef = collection(db, "companies");

  const constraints: QueryConstraint[] = [
    orderBy("name", "asc"),
  ];

  if (opts.q) {
    constraints.push(where('name', '>=', opts.q));
    constraints.push(where('name', '<=', opts.q + '\uf8ff'));
  }

  const c = decodeCursor(opts.cursor);
  if (c) {
    // This cursor logic might need adjustment if sorting by name
    // For simplicity, we'll keep the timestamp cursor but it may not be perfectly accurate with name sorting
    constraints.push(startAfter(Timestamp.fromMillis(c.ts), c.id));
  }
  
  constraints.push(limit(size + 1));

  const q = query(companiesRef, ...constraints);
  const snap = await getDocs(q.withConverter(companyConverter));
  
  const items = snap.docs.map(doc => doc.data());
  
  const hasNextPage = snap.docs.length > size;
  if(hasNextPage) items.pop();
  
  const lastItem = items.length > 0 ? items[items.length - 1] : null;

  const nextCursor = hasNextPage && lastItem ? encodeCursor(lastItem.createdAt.getTime(), lastItem.id) : null;
  
  return { items, nextCursor };
}

// IBAN Functions
export async function createCompanyIban(companyId: string, ibanData: Omit<Iban, 'id' | 'createdAt' | 'companyId'>) {
    const ibanRef = collection(db, 'companies', companyId, 'ibans');
    addDocumentNonBlocking(ibanRef, {
        ...ibanData,
        companyId,
        createdAt: Timestamp.now()
    });
}

export async function listCompanyIbans(companyId: string): Promise<Iban[]> {
    const ibansRef = collection(db, 'companies', companyId, 'ibans');
    const q = query(ibansRef, orderBy('createdAt', 'desc'));
    const snap = await getDocs(q.withConverter(ibanConverter));
    return snap.docs.map(doc => doc.data());
}

export async function deleteCompanyIban(companyId: string, ibanId: string) {
    const docRef = doc(db, 'companies', companyId, 'ibans', ibanId);
    deleteDocumentNonBlocking(docRef);
}

// Bank Account Functions
export async function createBankAccount(data: Omit<BankAccount, 'id' | 'createdAt'>) {
  const ref = collection(db, 'bankAccounts');
  const promise = addDocumentNonBlocking(ref, {
    ...data,
    createdAt: Timestamp.now()
  });
  const doc = await promise;
  return doc.id;
}

export async function listBankAccounts(): Promise<BankAccount[]> {
  const bankAccountsRef = collection(db, 'bankAccounts');
  const q = query(bankAccountsRef, orderBy('bankName', 'asc'));
  const snap = await getDocs(q.withConverter(bankAccountConverter));
  return snap.docs.map(doc => doc.data());
}

export async function deleteBankAccount(id: string) {
  const docRef = doc(db, 'bankAccounts', id);
  deleteDocumentNonBlocking(docRef);
}


// Payment Template Functions
export async function createPaymentTemplate(template: Omit<PaymentTemplate, "id" | "createdAt">): Promise<string> {
  const ref = collection(db, "paymentTemplates");
  const docRef = await addDoc(ref, {
    ...template,
    createdAt: Timestamp.now(),
  });
  return docRef.id;
}

export async function getPaymentTemplate(id: string): Promise<PaymentTemplate | null> {
    const docRef = doc(db, "paymentTemplates", id).withConverter(paymentTemplateConverter);
    const snap = await getDoc(docRef);
    return snap.exists() ? snap.data() : null;
}

export async function updatePaymentTemplate(id: string, data: Partial<Omit<PaymentTemplate, 'id'>>) {
    const docRef = doc(db, 'paymentTemplates', id);
    // Note: We don't update 'createdAt' but we could add an 'updatedAt' field if needed.
    await updateDoc(docRef, data);
}

export async function deletePaymentTemplate(id: string) {
    const docRef = doc(db, 'paymentTemplates', id);
    await deleteDoc(docRef);
}

export async function listPaymentTemplates(): Promise<PaymentTemplate[]> {
  const templatesRef = collection(db, "paymentTemplates");
  const q = query(templatesRef, orderBy("templateName", "asc"));
  const snap = await getDocs(q.withConverter(paymentTemplateConverter));
  return snap.docs.map(doc => doc.data());
}

export async function createPaymentFromTemplate(template: PaymentTemplate, requesterId: string, requesterName: string): Promise<string> {
    const paymentData = {
        requesterId,
        requesterName,
        department: template.department,
        companyId: template.companyId,
        companyName: template.companyName,
        description: template.description,
        amount: template.amount,
        currency: template.currency,
        dueDate: new Date(), // Set due date to today, can be adjusted
        invoiceNo: template.invoiceNo,
        status: 'pending' as PaymentStatus,
        bankName: null,
    };
    return createPayment(paymentData);
}


// Dashboard Functions
export async function getDashboardData() {
    const paymentsQuery = query(collection(db, "payments"), orderBy('createdAt', 'desc'), limit(500));
    const companiesQuery = query(collection(db, "companies"), orderBy('createdAt', 'desc'), limit(500));

    const [paymentsSnap, companiesSnap] = await Promise.all([
        getDocs(paymentsQuery.withConverter(paymentConverter)),
        getDocs(companiesQuery.withConverter(companyConverter))
    ]);

    const allPayments = paymentsSnap.docs.map(d => d.data());
    const companies = companiesSnap.docs.map(d => d.data());

    const kpi = allPayments.reduce((acc, p) => {
        acc.total += p.amount;
        if (p.status === "approved") acc.approved += p.amount;
        if (p.status === "pending") acc.pending += p.amount;
        if (p.status === "paid") acc.paid += p.amount;
        return acc;
    }, { total: 0, approved: 0, pending: 0, paid: 0 });


    return {
        allPayments,
        kpi: { ...kpi, companies: companies.length },
    };
}

// User Management Functions
export async function createUser(data: { displayName: string, email: string, password: string, role: Role }) {
    const auth = getAuth();
    
    // Create the user in Firebase Auth
    const userCredential = await createUserWithEmailAndPassword(auth, data.email, data.password);
    const user = userCredential.user;

    // Prepare data for Firestore
    const userProfileData = {
        uid: user.uid,
        displayName: data.displayName,
        email: data.email,
        role: data.role
    };

    // Create the user profile in Firestore and handle potential permission errors
    const userDocRef = doc(db, 'users', user.uid);
    
    setDoc(userDocRef, userProfileData)
        .catch((serverError) => {
            const permissionError = new FirestorePermissionError({
                path: userDocRef.path,
                operation: 'create',
                requestResourceData: userProfileData,
            });
            errorEmitter.emit('permission-error', permissionError);
            
            throw serverError;
        });

    return user.uid;
}

export async function listUsers(): Promise<UserProfile[]> {
    const usersRef = collection(db, "users");
    const q = query(usersRef);
    const snap = await getDocs(q);
    
    return snap.docs.map(doc => ({
        uid: doc.id,
        ...doc.data()
    } as UserProfile));
}

export async function deleteUser(uid: string) {
    // Deleting a user should be done from a trusted server environment.
    // This is a client-side simulation for the prototype.
    const userDocRef = doc(db, 'users', uid);
    await deleteDoc(userDocRef);
}


// Department Functions
export async function createDepartment(data: Omit<Department, 'id' | 'createdAt'>) {
    const ref = collection(db, 'departments');
    const promise = addDocumentNonBlocking(ref, {
        ...data,
        createdAt: Timestamp.now()
    });
    const doc = await promise;
    return doc.id;
}

export async function listDepartments(): Promise<Department[]> {
    const departmentsRef = collection(db, 'departments');
    const q = query(departmentsRef, orderBy('name', 'asc'));
    const snap = await getDocs(q.withConverter(departmentConverter));
    return snap.docs.map(doc => doc.data());
}

export async function updateDepartment(id: string, data: Partial<Omit<Department, 'id' | 'createdAt'>>) {
  const docRef = doc(db, 'departments', id);
  const currentUser = auth.currentUser;
  
  if (!currentUser) {
    throw new Error("Kullanıcı girişi yapılmamış.");
  }
  
  const batch = writeBatch(db);
  
  // Get the current budget to save in history
  const currentDocSnap = await getDoc(docRef);
  if (!currentDocSnap.exists()) {
    throw new Error("Departman bulunamadı.");
  }
  const oldBudget = currentDocSnap.data().budget;

  // Update department document
  batch.update(docRef, data);
  
  // If budget was changed, create a history record
  if (data.budget !== undefined && data.budget !== oldBudget) {
    const historyRef = doc(collection(db, 'departments', id, 'history'));
    const historyData: Omit<BudgetHistory, 'id'> = {
      changedAt: Timestamp.now(),
      oldBudget: oldBudget,
      newBudget: data.budget,
      changedBy: currentUser.uid,
    };
    batch.set(historyRef, historyData);
  }
  
  await batch.commit();
}

export async function deleteDepartment(id: string) {
    const docRef = doc(db, 'departments', id);
    deleteDocumentNonBlocking(docRef);
}

export async function listBudgetHistory(departmentId: string): Promise<BudgetHistory[]> {
    const historyRef = collection(db, 'departments', departmentId, 'history');
    const q = query(historyRef, orderBy('changedAt', 'desc'));
    const snap = await getDocs(q.withConverter(budgetHistoryConverter));
    return snap.docs.map(doc => doc.data());
}

export async function listCompanyBudgetHistory(companyId: string): Promise<BudgetHistory[]> {
    const historyRef = collection(db, 'companies', companyId, 'history');
    const q = query(historyRef, orderBy('changedAt', 'desc'));
    const snap = await getDocs(q.withConverter(budgetHistoryConverter));
    return snap.docs.map(doc => doc.data());
}

// Expense Report Functions
export async function createExpenseReport(report: Omit<ExpenseReport, 'id' | 'createdAt' | 'updatedAt' | 'status'>): Promise<string> {
    const batch = writeBatch(db);

    // 1. Create the ExpenseReport document
    const expenseReportRef = doc(collection(db, 'expenseReports'));
    const newReportData = {
        ...report,
        status: 'pending' as PaymentStatus,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
    };
    batch.set(expenseReportRef, newReportData);

    // 2. Create a corresponding Payment document
    const paymentRef = doc(collection(db, 'payments'));
    const paymentData: Omit<Payment, 'id'| 'createdAt' | 'updatedAt'> = {
        requesterId: report.requesterId,
        requesterName: report.requesterName,
        companyName: `${report.period} Masrafları`,
        description: `${report.requesterName} - ${report.period} masraf bildirimi`,
        amount: report.totalAmount,
        currency: 'TRY',
        dueDate: new Date(), // Due immediately
        status: 'pending',
        isExpense: true,
        expenseReportId: expenseReportRef.id,
    };
    batch.set(paymentRef, {
        ...paymentData,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
    });

    await batch.commit();
    return expenseReportRef.id;
}


export async function listExpenseReports(opts: { userId?: string, isAdmin: boolean }): Promise<ExpenseReport[]> {
    const reportsRef = collection(db, 'expenseReports');
    const constraints: QueryConstraint[] = [orderBy('createdAt', 'desc')];

    if (!opts.isAdmin && opts.userId) {
        constraints.push(where('requesterId', '==', opts.userId));
    }

    const q = query(reportsRef, ...constraints);
    const snap = await getDocs(q.withConverter(expenseReportConverter));
    return snap.docs.map(doc => doc.data());
}
