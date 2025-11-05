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
} from "firebase/firestore";
import { initializeFirebase } from "@/firebase";
import { decodeCursor, encodeCursor } from "./pagination";
import type { Payment, Company, Iban, PaymentStatus, BankAccount } from "./types";
import { setDocumentNonBlocking, addDocumentNonBlocking, updateDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase';


const { firestore: db } = initializeFirebase();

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
}) {
  const size = Math.min(Math.max(opts.size ?? 20, 1), 100);
  const paymentsRef = collection(db, "payments");

  const constraints = [
    orderBy("createdAt", "desc"),
    orderBy(documentId(), "desc"),
  ];

  const c = decodeCursor(opts.cursor);
  if (c) {
    constraints.push(startAfter(Timestamp.fromMillis(c.ts), c.id));
  }
  
  const q = query(paymentsRef, ...constraints, limit(size + 1));

  const snap = await getDocs(q.withConverter(paymentConverter));
  
  const items = snap.docs.map(doc => doc.data());

  const hasNextPage = snap.docs.length > size;
  const docsForCursor = hasNextPage ? items.slice(0, size) : items;
  const lastItem = docsForCursor.length > 0 ? docsForCursor[docsForCursor.length - 1] : null;

  const nextCursor = hasNextPage && lastItem ? encodeCursor(lastItem.createdAt.getTime(), lastItem.id) : null;

  // Client-side filtering as per instructions
  const filtered = items.slice(0, size).filter(p => {
    const hitQ = opts.q ? (
      (p.companyName ?? "").toLowerCase().includes(opts.q.toLowerCase()) ||
      (p.description ?? "").toLowerCase().includes(opts.q.toLowerCase()) ||
      (p.invoiceNo ?? "").toLowerCase().includes(opts.q.toLowerCase())
    ) : true;
    const hitS = opts.status ? p.status === opts.status : true;
    const hitB = opts.bank ? (p.bankName ?? "") === opts.bank : true;
    return hitQ && hitS && hitB;
  });

  return { items: filtered, nextCursor };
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
  updateDocumentNonBlocking(docRef, {
    ...data,
    updatedAt: Timestamp.now(),
  });
}

export async function listCompanies(opts: { size?: number; cursor?: string | null; q?: string }) {
  const size = Math.min(Math.max(opts.size ?? 20, 1), 100);
  const companiesRef = collection(db, "companies");

  const constraints = [
    orderBy("createdAt", "desc"),
    orderBy(documentId(), "desc"),
  ];

  const c = decodeCursor(opts.cursor);
  if (c) {
    constraints.push(startAfter(Timestamp.fromMillis(c.ts), c.id));
  }

  const q = query(companiesRef, ...constraints, limit(size + 1));
  const snap = await getDocs(q.withConverter(companyConverter));
  
  const items = snap.docs.map(doc => doc.data());
  
  const hasNextPage = snap.docs.length > size;
  const docsForCursor = hasNextPage ? items.slice(0, size) : items;
  const lastItem = docsForCursor.length > 0 ? docsForCursor[docsForCursor.length - 1] : null;

  const nextCursor = hasNextPage && lastItem ? encodeCursor(lastItem.createdAt.getTime(), lastItem.id) : null;
  
  const filtered = opts.q
    ? items.slice(0, size).filter(c => (c.name + c.code).toLowerCase().includes(opts.q!.toLowerCase()))
    : items.slice(0, size);

  return { items: filtered, nextCursor };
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


// Dashboard Functions
export async function getDashboardData() {
    const paymentsQuery = query(collection(db, "payments"), orderBy('createdAt', 'desc'), limit(500));
    const companiesQuery = query(collection(db, "companies"), orderBy('createdAt', 'desc'), limit(500));

    const [paymentsSnap, companiesSnap] = await Promise.all([
        getDocs(paymentsQuery.withConverter(paymentConverter)),
        getDocs(companiesQuery.withConverter(companyConverter))
    ]);

    const payments = paymentsSnap.docs.map(d => d.data());
    const companies = companiesSnap.docs.map(d => d.data());

    const kpi = payments.reduce((acc, p) => {
        acc.total += p.amount;
        if (p.status === "approved") acc.approved += p.amount;
        if (p.status === "pending") acc.pending += p.amount;
        if (p.status === "paid") acc.paid += p.amount;
        return acc;
    }, { total: 0, approved: 0, pending: 0, paid: 0 });

    const companyCount = new Set(payments.map(p => p.companyId)).size;

    const bankTotalsMap = new Map<string, { amount: number; count: number }>();
    payments.forEach(p => {
        if (!p.bankName) return;
        const entry = bankTotalsMap.get(p.bankName) || { amount: 0, count: 0 };
        entry.amount += p.amount;
        entry.count++;
        bankTotalsMap.set(p.bankName, entry);
    });
    const bankTotals = Array.from(bankTotalsMap.entries()).map(([name, data]) => ({ name, ...data }));

    const topCompaniesMap = new Map<string, number>();
    payments.forEach(p => {
        const total = topCompaniesMap.get(p.companyName) || 0;
        topCompaniesMap.set(p.companyName, total + p.amount);
    });
    const topCompanies = Array.from(topCompaniesMap.entries())
        .map(([name, amount]) => ({ name, amount }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5);

    return {
        kpi: { ...kpi, companies: companies.length },
        bankTotals,
        topCompanies
    };
}
