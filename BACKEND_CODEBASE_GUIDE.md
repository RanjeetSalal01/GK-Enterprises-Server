# Backend Codebase Guide

This guide explains how the backend is organized, what the API expects, and
what happens when it creates an invoice or PDF.

## 1. How the backend is organized

The backend uses Node.js, TypeScript, Express, MongoDB, Mongoose, and Typegoose.

An API request moves through these layers:

```text
Request -> route -> controller -> service -> model -> MongoDB
```

- A **route** chooses which controller handles a URL.
- A **controller** reads the request and sends the response.
- A **service** performs the app's business work.
- A **model** describes data stored in MongoDB.

### Main folders

| Location | What it contains |
| --- | --- |
| [`src/index.ts`](./src/index.ts) | Connects to MongoDB and starts the server. |
| [`src/app.ts`](./src/app.ts) | Express setup, route mounting, and error handling. |
| [`src/config/`](./src/config/) | Environment settings and database connection. |
| [`src/routes/`](./src/routes/) | URL-to-controller mappings. |
| [`src/controllers/`](./src/controllers/) | HTTP request and response handling. |
| [`src/services/`](./src/services/) | Invoice, calculation, PDF, and storage logic. |
| [`src/models/`](./src/models/) | MongoDB document definitions. |
| [`src/utils/`](./src/utils/) | Shared validation, errors, and formatting helpers. |

### Starting the server

Set `MONGODB_URI` in `.env`. `PORT` is optional and defaults to `3000`.
`src/index.ts` connects to MongoDB before accepting requests.

```powershell
npm run dev       # Run the development server
npm run build     # Compile TypeScript into dist/
npm run typecheck # Check types without compiling
npm test          # Build and run the focused tests
npm start         # Run the compiled server
```

## 2. API routes

All routes start with `/api`. Use a real MongoDB ID wherever a route says
`:invoiceId`.

| Method | Route | What to send / what it does |
| --- | --- | --- |
| `GET` | `/api/health` | No body. Reports whether MongoDB is connected. |
| `GET` | `/api/company` | No body. Reads the company profile. |
| `PUT` | `/api/company` | JSON company profile; saves or updates it. |
| `GET` | `/api/customers` | Query: `search`, `page`, `pageSize`. |
| `GET` | `/api/products` | Query: `search`, `page`, `pageSize`. |
| `POST` | `/api/invoices/preview` | JSON invoice body; calculates without saving. |
| `POST` | `/api/invoices` | JSON invoice body and `Idempotency-Key` header; creates an invoice. |
| `GET` | `/api/invoices` | Query: `search`, `status`, `from`, `to`, `page`, `pageSize`. |
| `GET` | `/api/invoices/:invoiceId` | Returns one invoice. |
| `POST` | `/api/invoices/:invoiceId/revisions` | JSON invoice body and `Idempotency-Key` header; creates a linked revision. |
| `PATCH` | `/api/invoices/:invoiceId/cancel` | Optional JSON body: `{ "reason": "..." }`. |
| `GET` | `/api/invoices/:invoiceId/pdf` | Streams the saved PDF as a download. |
| `POST` | `/api/invoices/:invoiceId/regenerate-pdf` | Creates a new PDF from the saved invoice. |
| `PUT` | `/api/invoices/:invoiceId/pdf` | Raw PDF bytes; `Content-Type: application/pdf`; maximum 20 MB. |

The older `POST /api/invoices/:invoiceId/pdf/generate` route is also available
as an alias for the regenerate endpoint.

List endpoints use `page=1` and `pageSize=20` by default. `pageSize` can be at
most `100`. Invoice `status` can be `issued` or `cancelled`; `from` and `to` are
date filters.

### Company request

Send JSON with `Content-Type: application/json` to `PUT /api/company`:

```json
{
  "name": "GURUKRIPA ENTERPRISES",
  "businessDescription": "Mining and commercial equipment",
  "address": "Udaipur, Rajasthan",
  "gstin": "08BDKPS9264E1Z0",
  "pan": "BDKPS9264E",
  "stateCode": "08"
}
```

`name` is required. Other fields are optional; `stateCode` defaults to
Rajasthan (`"08"`). If a GSTIN is supplied, its first two digits must match the
state code.

### Create invoice request

Send this JSON body to `POST /api/invoices`. Preview and revision endpoints use
the same body. Replace the ID placeholders with IDs of existing database
records.

```json
{
  "customerId": "CUSTOMER_MONGODB_ID",
  "bankAccountId": "BANK_ACCOUNT_MONGODB_ID",
  "invoiceDate": "2026-05-01",
  "placeOfSupplyStateCode": "08",
  "items": [
    { "productId": "PRODUCT_MONGODB_ID", "quantity": "2.5" }
  ],
  "buyerOrderNo": "PO-123",
  "buyerOrderDate": "2026-04-30",
  "eWayBillNo": "EWB-123",
  "transporter": "Carrier name",
  "buyerName": "Buyer contact",
  "destination": "Udaipur",
  "lrNo": "LR-123",
  "subject": "Supply of equipment",
  "notes": ["Optional invoice note"]
}
```

| Field | Meaning |
| --- | --- |
| `customerId` | Required. ID of the customer to bill. |
| `bankAccountId` | Optional. ID of the seller bank account to print on the PDF. |
| `invoiceDate` | Optional date string. Defaults to the current date. |
| `placeOfSupplyStateCode` | Two-digit state code. Required if the customer has no GSTIN; otherwise it is taken from the GSTIN. |
| `items` | Required. Between 1 and 100 invoice lines. |
| `items[].productId` | Required. ID of an existing product. |
| `items[].quantity` | Required. Positive decimal **string**, for example `"2.5"`; do not send a JSON number. |
| `buyerOrderNo` | Optional purchase-order number. |
| `buyerOrderDate` | Optional purchase-order date. |
| `eWayBillNo` | Optional e-way bill number. |
| `transporter` | Optional transporter or carrier name. |
| `buyerName` | Optional buyer/contact name to show on the invoice. |
| `destination` | Optional delivery destination. |
| `lrNo` | Optional lorry receipt number. |
| `subject` | Optional invoice subject. |
| `notes` | Optional list of up to 10 notes. Each note can be at most 500 characters. |

Prices and GST rates come from saved products. The backend calculates tax,
totals, invoice number, and amount in words; do not send those values.

#### Idempotency-Key

For `POST /api/invoices` and `POST /api/invoices/:invoiceId/revisions`, include
an `Idempotency-Key` header:

```text
Idempotency-Key: invoice-action-123
```

Use a new key for each new invoice action. If the request times out and you
retry that same action, reuse its key. The server then returns the invoice it
already created instead of creating a duplicate. Reusing the key with different
request data returns `409 Conflict`. Keys must be 1–128 characters using
letters, numbers, `.`, `_`, `:`, or `-`.

## 3. Controllers and routes

Route files only connect URLs to controller functions. The routes are mounted
in [`app.ts`](./src/app.ts), which also handles unknown URLs and errors.

### Company and catalog

- [`companyController.ts`](./src/controllers/companyController.ts):
  `getCompanyController` reads the single company profile.
  `saveCompanyController` validates and upserts it.
- [`catalogController.ts`](./src/controllers/catalogController.ts):
  `listCustomersController` searches name, email, and GSTIN.
  `listProductsController` searches name, HSN, and part number.
  Both sort and paginate results. These routes do not create or edit records.

### Invoice

[`invoiceController.ts`](./src/controllers/invoiceController.ts) handles:

- **Preview:** validates the invoice body and returns calculated values without
  saving or assigning a number.
- **Create:** validates the body and idempotency key, asks the service to save
  the invoice, then attempts PDF generation.
- **List and get:** validates filters or ID, then returns invoice records.
- **Revision:** checks the original invoice is still issued, then creates a
  separately numbered invoice linked to it.
- **Cancel:** validates an optional reason and changes the status; it does not
  delete the invoice.

If saving succeeds but PDF generation fails, the API returns `503` and the
invoice ID. The invoice remains saved. Use the regenerate endpoint to retry.

### Invoice PDFs

[`invoicePdfController.ts`](./src/controllers/invoicePdfController.ts) handles
PDF upload, download, and regeneration. Uploads require PDF content type and
can include the optional `X-PDF-Template-Version` header.

## 4. Services

### Invoice service

[`invoiceService.ts`](./src/services/invoiceService.ts) contains invoice
validation and business rules:

1. `parseInvoiceDraft` checks IDs, items, quantities, dates, and optional text.
2. `calculate` loads the company, customer, optional bank account, and products.
   It chooses the tax mode, calculates line values, and saves snapshots of the
   parties and line descriptions for the invoice.
3. `allocateInvoiceNumber` increments a MongoDB counter and creates numbers
   like `INV-2026-001`, based on the calendar year in the `Asia/Kolkata`
   timezone.
4. `createInvoice` checks the idempotency key, then saves the invoice. For a
   revision it also saves the original invoice reference and revision number.
5. `listInvoices`, `getInvoice`, `cancelInvoice`, and `findRevisionBase` handle
   reading, searching, cancellation, and revision checks.

### Tax calculator

[`invoiceCalculator.ts`](./src/services/invoiceCalculator.ts) uses
`decimal.js` so money is calculated without JavaScript floating-point errors:

- Same seller and buyer state: CGST plus SGST.
- Different states: IGST.
- Each line's taxable value and tax are rounded to two decimal places.
- The final total is rounded to a whole rupee; the difference is `roundedOff`.

[`amountToWords.ts`](./src/utils/amountToWords.ts) writes the final amount in
words using Indian number names such as lakh and crore.

### PDF generation and storage

[`invoicePdfGenerator.ts`](./src/services/invoicePdfGenerator.ts) builds the
invoice HTML, escapes text for HTML safety, uses Puppeteer to render an A4 PDF,
then passes it to storage. It uses saved invoice snapshots. For older invoices
without snapshots, it tries to load the current company, customer, and bank
details.

[`invoicePdfStorage.ts`](./src/services/invoicePdfStorage.ts) stores PDFs in
MongoDB GridFS bucket `invoicePdfs`. It streams files, enforces the 20 MB limit,
checks the `%PDF-` signature, calculates a SHA-256 checksum, and saves the file
ID and metadata on the invoice. When downloading, it streams the PDF; if the
GridFS file is missing, it marks the invoice PDF as missing and returns `404`.

Puppeteer uses its installed Chrome for Testing browser, or the executable in
`PUPPETEER_EXECUTABLE_PATH`. The current GKE logo is text; the original logo
image is needed for an exact match.

## 5. Models and shared utilities

Models use Typegoose and are registered in [`models/index.ts`](./src/models/index.ts).

| Model | What it stores |
| --- | --- |
| [`Company`](./src/models/Company.ts) | One seller profile, enforced by a unique `primary` key. |
| [`Customer`](./src/models/Customer.ts) | Buyer details. |
| [`Product`](./src/models/Product.ts) | Product name, HSN, unit, price, and GST rate. |
| [`BankAccount`](./src/models/BankAccount.ts) | Optional seller bank details. |
| [`Invoice`](./src/models/Invoice.ts) | Invoice details, snapshots, totals, status, revisions, and PDF metadata. |
| [`InvoiceCounter`](./src/models/InvoiceCounter.ts) | Yearly invoice-number sequence. |

Invoice amounts and rates use MongoDB Decimal128. Snapshots preserve seller,
buyer, bank, and product details as they were when an invoice was issued.

Shared utilities:

- [`requestValidation.ts`](./src/utils/requestValidation.ts) checks IDs, query
  values, dates, pagination, and JSON objects.
- [`decimalValidation.ts`](./src/utils/decimalValidation.ts) checks decimal
  amounts and GST-rate limits.
- [`HttpError.ts`](./src/utils/HttpError.ts) represents an expected API error
  with an HTTP status code.

## 6. Important notes

- There is no authentication yet. Keep the API on a trusted network until
  access control is added.
- Customer, product, and bank-account write endpoints are not implemented;
  those records must already exist.
- `backend-model-schema.txt` is a partial schema reference.
- GST place-of-supply rules can have exceptions. Confirm them with an
  accountant before using the system for statutory invoices.
- PDF generation requires Chrome/Chromium. Exact visual matching requires the
  original logo asset.
