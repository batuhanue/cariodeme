# **App Name**: CariÖdeme

## Core Features:

- Company Management: Create and manage a list of companies, including their codes, names, tax information, contact details, and IBANs.  Store the data in Firestore.
- Payment Request Management: Create, view, edit, and manage payment requests, including assigning them to specific companies and banks. Allow marking requests as 'approved' or 'paid'. Store data in Firestore.
- Bank Instruction Export: Generate PDF bank instruction documents for payment requests.
- Data Export: Export payment data in Excel (xlsx) and CSV formats.
- Dashboard KPIs: Display key performance indicators on a dashboard, including total amount, approved amount, pending amount, company count, bank totals, and top companies by total amount.
- User Authentication and Roles: Implement user authentication using Firebase Auth (email/password) and assign roles (admin, approver, user) to control access to features. User data in Firestore.
- Search and Filtering: Add ability to filter results of queries by different criteria (invoice number, dates, etc.) Store search parameters and filtering criteria as tool inputs to refine query results and produce the expected output. Use the Firestore database.

## Style Guidelines:

- Primary color: Forest green (#16a34a) to align with the user's brand.  This is the single accent color that should be used, as specified.
- Background color: Very light desaturated green (#f0fdf4).
- Accent color: Medium lime green (#a3e635). This green tone is approximately 30 degrees from the primary hue and creates good contrast for highlights or calls to action.
- Body and headline font: 'Inter' (sans-serif) for a clean, quiet, and fast feel.
- Minimal icon usage; left-aligned if present, 16px size, 8px gap.
- 2-column forms on desktop (1-column on mobile). Max content width: 1280px.
- Subtle transitions for loading and state changes to maintain a fast and responsive user experience.