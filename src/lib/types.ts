export type Role = "admin" | "approver" | "user";

export type Company = {
  id: string;
  code: string;
  name: string;
  taxId?: string;
  taxOffice?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  dueDay?: number;
  address?: string;
  budget?: number;
  createdAt: Date;
  updatedAt: Date;
};

export type Iban = {
  id: string;
  companyId: string;
  bankName: string;
  iban: string;
  accountNumber?: string;
  branch?: string;
  isDefault?: boolean;
  createdAt: Date;
};

export type PaymentStatus = "pending" | "approved" | "paid" | "rejected";

export type Payment = {
  id: string;
  requesterId?: string;
  requesterName: string;
  department?: string;
  companyId?: string; // Optional for expenses
  companyName: string; // For expenses, this could be the period like "Ocak 2024 Masraf"
  description?: string;
  amount: number;
  currency: "TRY";
  dueDate: Date;
  invoiceNo?: string;
  bankName?: string | null;
  status: PaymentStatus;
  createdAt: Date;
  updatedAt: Date;
  isExpense?: boolean; // Flag to identify expense reimbursement
  expenseReportId?: string; // Link to the original expense report
};

export type PaymentWithIdAndCompany = Payment & {
    id: string;
    company: Company;
};

export type PaymentTemplate = {
  id: string;
  templateName: string;
  companyId: string;
  companyName: string;
  description?: string;
  amount: number;
  currency: "TRY";
  invoiceNo?: string;
  department?: string;
  creatorId: string;
  createdAt: Date;
  reminderPeriod?: 'monthly' | 'weekly' | 'none';
  reminderDayOfMonth?: number; // 1-31
  reminderDayOfWeek?: number; // 0-6 (Sun-Sat)
};

export type UserProfile = {
  uid: string;
  email: string | null;
  displayName: string | null;
  role: Role;
};

export type BankAccount = {
    id: string;
    bankName: string;
    iban: string;
    accountNumber?: string;
    branch?: string;
    createdAt: Date;
}

export type Department = {
    id: string;
    name: string;
    budget: number;
    createdAt: Date;
}

export type BudgetHistory = {
    id: string;
    changedAt: Date;
    oldBudget: number;
    newBudget: number;
    changedBy: string; // User ID
}

export type ExpenseCategory = "Ulaşım" | "Yakıt" | "Yemek" | "Temsil" | "Otel" | "Diğer";

export type ExpenseItem = {
    id: string;
    date: Date;
    receiptNo: string;
    vat: number;
    description: string;
    category: ExpenseCategory;
    price: number;
}

export type ExpenseReport = {
    id: string;
    period: string; // e.g., "Ocak 2024"
    items: ExpenseItem[];
    totalAmount: number;
    status: PaymentStatus;
    requesterId: string;
    requesterName: string;
    createdAt: Date;
    updatedAt: Date;
}
