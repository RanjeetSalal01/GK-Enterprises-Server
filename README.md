# Backend

For an explanation of the project structure, controllers, services, invoice
workflow, idempotency, and PDF pipeline, see the
[Backend Codebase Guide](./BACKEND_CODEBASE_GUIDE.md).

## Setup

```powershell
npm install
Copy-Item .env.example .env
```

Set `MONGODB_URI` in `.env`, then run:

```powershell
npm run dev
```

The API starts on port `3000` by default. `GET /api/health` reports whether the
MongoDB connection is ready. Use `npm run build` to compile and `npm start` to
run the compiled server. `npm test` builds the backend and runs the invoice
calculation tests.

## API routes

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/invoice/getInvoices` | List invoices (supports `page`, `pageSize`, and `search`) |
| `GET` | `/api/invoice/getInvoiceById/:id` | Read one invoice |
| `DELETE` | `/api/invoice/deleteInvoice/:id` | Cancel an invoice without removing its record |
| `POST` | `/api/invoice/createAndUpdateInvoice` | Create an invoice |
| `GET` | `/api/health` | Check API and MongoDB status |
| `GET`, `PUT` | `/api/company` | Read/update the single-company profile |
| `GET` | `/api/customers?search=&page=1&pageSize=20` | Search and paginate customers |
| `GET` | `/api/products?search=&page=1&pageSize=20` | Search and paginate products |
| `POST` | `/api/invoices/preview` | Calculate an invoice without reserving a number |
| `POST` | `/api/invoices` | Issue invoice and generate its PDF |
| `GET` | `/api/invoices?page=1&pageSize=20` | Paginated invoice history; supports `search`, `status`, `from`, and `to` |
| `GET` | `/api/invoices/:invoiceId` | Read an invoice snapshot |
| `POST` | `/api/invoices/:invoiceId/revisions` | Issue a linked revision with a new number |
| `PATCH` | `/api/invoices/:invoiceId/cancel` | Cancel without deleting the invoice |
| `GET` | `/api/invoices/:invoiceId/pdf` | Download the PDF from GridFS |
| `POST` | `/api/invoices/:invoiceId/regenerate-pdf` | Regenerate PDF from the saved invoice snapshot |
| `PUT` | `/api/invoices/:invoiceId/pdf` | Upload an externally rendered PDF |

Set the company profile once with `PUT /api/company`:

```json
{
  "name": "GURUKRIPA ENTERPRISES",
  "businessDescription": "DEALS IN MINING & COMMERCIAL EQUIPMENTS",
  "address": "Udaipur, Rajasthan",
  "gstin": "08BDKPS9264E1Z0",
  "pan": "BDKPS9264E",
  "stateCode": "08"
}
```

### Create an invoice

Send `POST /api/invoice/createAndUpdateInvoice` with a unique `Idempotency-Key`
header. The customer and every product must already exist. Amounts and tax
totals are calculated by the backend; do not send invoice totals.

```json
{
  "customer": "CUSTOMER_OBJECT_ID",
  "invoiceDate": "2026-12-18",
  "buyerOrderNo": "PO-123",
  "buyerOrderDate": "2026-12-17",
  "transporter": "Carrier name",
  "destination": "Jaipur",
  "productInfo": [
    {
      "product": "PRODUCT_OBJECT_ID",
      "quantity": 2,
      "rate": 1500,
      "unit": "pcs",
      "gst": 18
    }
  ],
  "courierCharges": 0,
  "notes": []
}
```

The seller's state code is read from the first two digits of the company's
GSTIN, and the buyer's from the customer's GSTIN. Rajasthan GSTINs start with
`08`; deriving the code from GSTIN avoids a hardcoded state becoming incorrect
if the registered business state changes. Matching codes use CGST+SGST;
different codes use IGST. A retry with the same idempotency key and same body
returns the created invoice; reusing that key for different details returns a
conflict.

To edit an invoice, send the same request with its `_id`. The invoice is updated
in place, its invoice number is preserved, and totals are recalculated. The
`Idempotency-Key` header is required for creation but not for edits. Cancelled
invoices cannot be edited.

Invoice creation and updates save the invoice without generating a PDF. Generate
or refresh its PDF on demand with `POST /api/invoice/generateInvoicePdf/:id`;
the PDF is saved in the `invoicePdfs` GridFS bucket. Download a ready PDF with
`GET /api/invoice/getInvoicePdf/:id`. Editing an invoice invalidates its prior
PDF until the next generation request.

Invoice preview/create/revision bodies use customer and product IDs; quantities
are decimal strings to avoid binary floating-point inputs:

```json
{
  "customerId": "CUSTOMER_OBJECT_ID",
  "bankAccountId": "OPTIONAL_BANK_ACCOUNT_OBJECT_ID",
  "placeOfSupplyStateCode": "08",
  "items": [
    { "productId": "PRODUCT_OBJECT_ID", "quantity": "1.0" }
  ],
  "buyerOrderNo": "Telephonic",
  "transporter": "Carrier name",
  "destination": "Udaipur",
  "notes": ["Goods once sold will not be taken back"]
}
```

Include a unique `Idempotency-Key` header when issuing or revising an invoice.
Repeated requests with the same key and body return the original invoice.
The issue/revision response contains the invoice and its PDF metadata; download
the PDF separately from the `GET` endpoint.

The seller state defaults to Rajasthan (`08`). For a customer with a GSTIN, the
buyer state is taken from its first two digits; for an unregistered customer,
provide `placeOfSupplyStateCode`. Matching state codes calculate CGST+SGST;
other states calculate IGST. Taxable value and tax are rounded per line to two
decimal places, and the final total is rounded to the nearest rupee.

Company, customer, product, and bank-account documents must exist before
issuing invoices. This API outline includes customer/product search but does
not yet include catalog create/update endpoints.

## Invoice PDF storage

`PUT /api/invoices/:invoiceId/pdf` accepts a raw `application/pdf` request body
up to 20 MB and stores it in the `invoicePdfs` GridFS bucket. It validates the
PDF signature, calculates a SHA-256 checksum, and records the GridFS file ID and
metadata on the invoice. An optional `X-PDF-Template-Version` header records
the template version.

Issuing an invoice renders the A4 layout with Puppeteer and stores it in
GridFS. An explicit regeneration uses the saved invoice snapshots. The PDF
layout is based on the provided invoice reference; the GKE logo is currently a
text placeholder and needs the original logo asset for an exact match.

`GET /api/invoices/:invoiceId/pdf` streams a ready PDF back as a download.
`PUT /api/invoices/:invoiceId/pdf` is available for uploading a PDF created by
another renderer. The PDF endpoints do not include authentication; keep the
server on a trusted network until access control is added.

Puppeteer needs a compatible Chrome for Testing browser. Approve its install
script with `npm install-scripts approve puppeteer`, then run `npm install`, or
set `PUPPETEER_EXECUTABLE_PATH` to an installed Chrome/Chromium executable.

## Models

Controllers in `src/controllers` validate and translate HTTP requests;
business rules live in `src/services`; route files only map URLs to
controllers. Invoice amounts and rates use MongoDB `Decimal128`, with
`decimal.js` used for base-10 calculations. Products, customers, and bank
accounts are global records because this backend is scoped to one company.

The supplied `backend-model-schema.txt` is a partial schema fragment and does
not define all model fields. Confirm legal GST rules with an accountant before
using this system for statutory invoices.
