'use server';
/**
 * @fileOverview An AI flow for extracting structured data from expense receipts using OCR.
 *
 * - processExpenseReceipt - A function that handles the OCR process.
 * - ExpenseReceiptInput - The input type for the processExpenseReceipt function.
 * - ExpenseReceiptOutput - The return type for the processExpenseReceipt function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const ExpenseReceiptInputSchema = z.object({
  receiptImage: z
    .string()
    .describe(
      "A photo of a receipt, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
});
export type ExpenseReceiptInput = z.infer<typeof ExpenseReceiptInputSchema>;

const ExpenseReceiptOutputSchema = z.object({
  date: z.string().optional().describe('The date of the transaction in YYYY-MM-DD format.'),
  receiptNo: z.string().optional().describe('The receipt or invoice number (Fiş No).'),
  vat: z.number().optional().describe('The VAT (KDV) percentage. If not directly present, calculate it.'),
  vatAmount: z.number().optional().describe('The monetary amount of VAT (KDV Tutarı).'),
  total: z.number().optional().describe('The final total amount of the receipt (Genel Toplam or Toplam).'),
});
export type ExpenseReceiptOutput = z.infer<typeof ExpenseReceiptOutputSchema>;

export async function processExpenseReceipt(input: ExpenseReceiptInput): Promise<ExpenseReceiptOutput> {
  return expenseOcrFlow(input);
}

const expenseOcrPrompt = ai.definePrompt({
  name: 'expenseOcrPrompt',
  input: {schema: ExpenseReceiptInputSchema},
  output: {schema: ExpenseReceiptOutputSchema},
  prompt: `You are an expert OCR system for Turkish receipts. Analyze the provided receipt image and extract the following information.

- Date (Tarih): Find the transaction date.
- Receipt No (Fiş No): Find the receipt or invoice number.
- Total (Toplam / Genel Toplam): Find the final total amount.
- VAT Amount (KDV Tutarı): Find the monetary amount of the VAT.
- VAT Percentage (KDV %): Find the VAT percentage. It often has a '%' sign next to it.

**Calculation Logic:**
- If you can find the VAT percentage directly (e.g., "KDV %8"), use that value for the 'vat' field.
- If you CANNOT find the VAT percentage directly, but you can find the 'Total' and 'VAT Amount', you MUST calculate the percentage. The formula is: (vatAmount / (total - vatAmount)) * 100. Round the result to the nearest whole number and use it for the 'vat' field.

Return the data in the specified JSON format. If a field cannot be found or calculated, omit it.

Image to process: {{media url=receiptImage}}`,
});

const expenseOcrFlow = ai.defineFlow(
  {
    name: 'expenseOcrFlow',
    inputSchema: ExpenseReceiptInputSchema,
    outputSchema: ExpenseReceiptOutputSchema,
  },
  async input => {
    const {output} = await expenseOcrPrompt(input);
    return output!;
  }
);
