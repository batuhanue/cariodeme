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

export const ExpenseReceiptInputSchema = z.object({
  receiptImage: z
    .string()
    .describe(
      "A photo of a receipt, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
});
export type ExpenseReceiptInput = z.infer<typeof ExpenseReceiptInputSchema>;

export const ExpenseReceiptOutputSchema = z.object({
  date: z.string().optional().describe('The date of the transaction in YYYY-MM-DD format.'),
  receiptNo: z.string().optional().describe('The receipt or invoice number (Fiş No).'),
  vat: z.number().optional().describe('The VAT (KDV) percentage.'),
  total: z.number().optional().describe('The final total amount of the receipt.'),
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
  
- Date: Find the transaction date.
- Receipt No: Find the receipt number ('Fiş No').
- VAT: Find the VAT percentage ('KDV %').
- Total: Find the total amount ('TOPLAM').

Return the data in the specified JSON format. If a field cannot be found, omit it.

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
