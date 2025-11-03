'use server';

/**
 * @fileOverview Implements AI-powered search and filtering for payments based on various criteria.
 *
 * - searchAndFilterPayments - A function that handles the payment search and filter process.
 * - PaymentSearchAndFilterInput - The input type for the searchAndFilterPayments function.
 * - PaymentSearchAndFilterOutput - The return type for the searchAndFilterPayments function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const PaymentSearchAndFilterInputSchema = z.object({
  invoiceNo: z.string().optional().describe('The invoice number to search for.'),
  startDate: z.string().optional().describe('The start date for the payment date range (ISO format).'),
  endDate: z.string().optional().describe('The end date for the payment date range (ISO format).'),
  minAmount: z.number().optional().describe('The minimum amount for the payment amount range.'),
  maxAmount: z.number().optional().describe('The maximum amount for the payment amount range.'),
  searchTerm: z.string().optional().describe('A general search term to match against payment details.'),
});

export type PaymentSearchAndFilterInput = z.infer<typeof PaymentSearchAndFilterInputSchema>;

const PaymentSearchAndFilterOutputSchema = z.object({
  criteriaExplanation: z.string().describe('A detailed explanation of the applied search and filter criteria.'),
});

export type PaymentSearchAndFilterOutput = z.infer<typeof PaymentSearchAndFilterOutputSchema>;

export async function searchAndFilterPayments(input: PaymentSearchAndFilterInput): Promise<PaymentSearchAndFilterOutput> {
  return searchAndFilterPaymentsFlow(input);
}

const paymentSearchAndFilterPrompt = ai.definePrompt({
  name: 'paymentSearchAndFilterPrompt',
  input: {schema: PaymentSearchAndFilterInputSchema},
  output: {schema: PaymentSearchAndFilterOutputSchema},
  prompt: `You are an AI assistant specializing in explaining payment search and filter criteria.

  Based on the provided criteria, generate a human-readable explanation of the search and filter settings.

  Invoice Number: {{#if invoiceNo}}{{{invoiceNo}}}{{else}}Any{{/if}}
  Start Date: {{#if startDate}}{{{startDate}}}{{else}}Any{{/if}}
  End Date: {{#if endDate}}{{{endDate}}}{{else}}Any{{/if}}
  Minimum Amount: {{#if minAmount}}{{{minAmount}}}{{else}}Any{{/if}}
  Maximum Amount: {{#if maxAmount}}{{{maxAmount}}}{{else}}Any{{/if}}
  Search Term: {{#if searchTerm}}{{{searchTerm}}}{{else}}Any{{/if}}

  Explanation:`, 
});

const searchAndFilterPaymentsFlow = ai.defineFlow(
  {
    name: 'searchAndFilterPaymentsFlow',
    inputSchema: PaymentSearchAndFilterInputSchema,
    outputSchema: PaymentSearchAndFilterOutputSchema,
  },
  async input => {
    const {output} = await paymentSearchAndFilterPrompt(input);
    return output!;
  }
);
