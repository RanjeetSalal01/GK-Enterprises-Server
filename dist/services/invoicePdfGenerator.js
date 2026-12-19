"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateAndStoreInvoicePdf = generateAndStoreInvoicePdf;
const mongoose_1 = __importDefault(require("mongoose"));
const decimal_js_1 = __importDefault(require("decimal.js"));
const models_1 = require("../models");
const HttpError_1 = require("../utils/HttpError");
const invoicePdfStorage_1 = require("./invoicePdfStorage");
const node_stream_1 = require("node:stream");
const templateVersion = 'gke-invoice-v1';
function escapeHtml(value) {
    return (value ?? '').replace(/[&<>"']/g, (character) => {
        const entities = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
        };
        return entities[character];
    });
}
function expandDecimal(value) {
    const match = /^([+-]?)(\d+)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(value);
    if (!match) {
        return value;
    }
    const sign = match[1];
    const integer = match[2];
    const fraction = match[3] ?? '';
    const exponent = Number(match[4] ?? '0');
    const digits = `${integer}${fraction}`;
    const decimalPosition = integer.length + exponent;
    if (decimalPosition <= 0) {
        return `${sign}0.${'0'.repeat(-decimalPosition)}${digits}`;
    }
    if (decimalPosition >= digits.length) {
        return `${sign}${digits}${'0'.repeat(decimalPosition - digits.length)}`;
    }
    return `${sign}${digits.slice(0, decimalPosition)}.${digits.slice(decimalPosition)}`;
}
function formatDecimal(value, minFractionDigits = 2) {
    if (!value) {
        return '0.00';
    }
    const expanded = expandDecimal(value.toString());
    const match = /^([+-]?)(\d+)(?:\.(\d*))?$/.exec(expanded);
    if (!match) {
        return expanded;
    }
    const sign = match[1] === '-' ? '-' : '';
    const integer = match[2].replace(/^0+(?=\d)/, '');
    const fractional = (match[3] ?? '').replace(/0+$/, '');
    const lastThree = integer.slice(-3);
    const preceding = integer.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    const groupedInteger = preceding ? `${preceding},${lastThree}` : lastThree;
    const displayedFraction = fractional.padEnd(minFractionDigits, '0');
    return `${sign}${groupedInteger || '0'}${displayedFraction ? `.${displayedFraction}` : ''}`;
}
function formatDate(value) {
    if (!value || Number.isNaN(value.getTime())) {
        return '-';
    }
    return new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'Asia/Kolkata',
    }).format(value);
}
function lineRows(lines) {
    return lines
        .map((line, index) => `
        <tr class="item-row">
          <td class="center">${index + 1}</td>
          <td>${escapeHtml(line.description)}</td>
          <td class="center">${escapeHtml(line.hsnSac)}</td>
          <td class="center">${escapeHtml(formatDecimal(line.gstRate, 0))}%</td>
          <td class="center">${escapeHtml(line.partNumber)}</td>
          <td class="center">${escapeHtml(formatDecimal(line.quantity, 1))}</td>
          <td class="center">${escapeHtml(line.unit)}</td>
          <td class="number">${escapeHtml(formatDecimal(line.unitRate))}</td>
          <td class="number">${escapeHtml(formatDecimal(line.taxableAmount))}</td>
        </tr>`)
        .join('');
}
function buildInvoiceHtml(invoice) {
    const seller = invoice.sellerSnapshot;
    const buyer = invoice.customerSnapshot;
    const bank = invoice.bankSnapshot;
    if (!seller || !buyer) {
        throw new HttpError_1.HttpError(409, 'Invoice party snapshots are required to generate a PDF.');
    }
    const groupedTaxes = new Map();
    for (const line of invoice.lines) {
        const rate = new decimal_js_1.default(line.gstRate.toString());
        const key = rate.toString();
        const group = groupedTaxes.get(key) ?? { rate, amount: new decimal_js_1.default(0) };
        const lineTax = invoice.taxMode === 'IGST'
            ? line.igstAmount
            : new decimal_js_1.default(line.cgstAmount.toString()).plus(line.sgstAmount.toString());
        group.amount = group.amount.plus(lineTax.toString());
        groupedTaxes.set(key, group);
    }
    const taxRows = [...groupedTaxes.values()]
        .sort((left, right) => left.rate.comparedTo(right.rate))
        .map(({ rate, amount }) => {
        const displayedRate = invoice.taxMode === 'IGST'
            ? rate
            : rate.div(2).toDecimalPlaces(2, decimal_js_1.default.ROUND_HALF_UP);
        const label = invoice.taxMode === 'IGST'
            ? `IGST @ ${displayedRate.toFixed(2)}%`
            : `CGST @ ${displayedRate.toFixed(2)}% + SGST @ ${displayedRate.toFixed(2)}%`;
        return `<div class="summary-row"><span>${escapeHtml(label)}:</span><span>${escapeHtml(formatDecimal(mongoose_1.default.Types.Decimal128.fromString(amount.toFixed())))}</span></div>`;
    })
        .join('');
    const notes = invoice.notes
        .map((note, index) => `<div>${index + 1}. ${escapeHtml(note)}</div>`)
        .join('');
    return `<!doctype html>
  <html>
    <head>
      <meta charset="utf-8">
      <style>
        @page { size: A4 portrait; margin: 14mm 12mm; }
        * { box-sizing: border-box; }
        body { margin: 0; color: #111; font-family: Arial, Helvetica, sans-serif; font-size: 9pt; }
        .title { margin: 0 0 6mm; text-align: center; font-size: 16pt; }
        .invoice { border: 1.5px solid #111; }
        .seller { position: relative; min-height: 39mm; padding: 5mm 2mm 2mm; text-align: center; }
        .logo { position: absolute; top: 9mm; left: 5mm; color: #07508a; font-size: 20pt; font-weight: bold; font-style: italic; }
        .seller-name { margin: 0 0 5mm; font-size: 15pt; }
        .seller-description { margin: 0 0 3mm; font-size: 10pt; font-weight: bold; }
        .seller-address { margin: 0 0 4mm; font-size: 8pt; font-weight: bold; }
        .company-meta, .invoice-meta { display: flex; justify-content: space-between; gap: 5mm; padding: 2mm; border-top: 1px solid #111; font-weight: bold; }
        .buyer-grid { display: grid; grid-template-columns: 1.1fr 1fr; min-height: 39mm; border-top: 1px solid #111; }
        .buyer, .delivery { padding: 2mm; line-height: 1.55; }
        .buyer { border-right: 1px solid #111; }
        .label { font-weight: bold; }
        table { width: 100%; border-collapse: collapse; table-layout: fixed; }
        th, td { padding: 1.5mm 1mm; border: 1px solid #111; vertical-align: top; overflow-wrap: anywhere; }
        th { text-align: center; font-weight: bold; }
        .items th:nth-child(1) { width: 8%; }
        .items th:nth-child(2) { width: 27%; }
        .items th:nth-child(3) { width: 10%; }
        .items th:nth-child(4) { width: 7%; }
        .items th:nth-child(5) { width: 11%; }
        .items th:nth-child(6) { width: 7%; }
        .items th:nth-child(7) { width: 9%; }
        .items th:nth-child(8), .items th:nth-child(9) { width: 10.5%; }
        .item-row { height: 23mm; }
        .center { text-align: center; }
        .number { text-align: right; white-space: nowrap; }
        .bottom-grid { display: grid; grid-template-columns: 1.65fr 1fr; min-height: 37mm; border-top: 1px solid #111; }
        .bank { padding: 2mm; line-height: 1.55; }
        .summary { border-left: 1px solid #111; padding: 1mm 2mm; }
        .summary-row { display: flex; justify-content: space-between; gap: 4mm; padding: .6mm 0; }
        .grand-total { font-weight: bold; font-size: 10pt; }
        .words { padding: 2mm; border-top: 1px solid #111; font-weight: bold; }
        .notes { display: grid; grid-template-columns: 1fr 1fr; min-height: 34mm; padding: 2mm; border-top: 1px solid #111; }
        .notes-list { line-height: 1.55; }
        .signature { display: flex; flex-direction: column; justify-content: space-between; align-items: flex-end; padding: 8mm 4mm 2mm 0; text-align: center; font-weight: bold; }
        .signature-name { width: 65mm; }
        tr, .bottom-grid, .notes { break-inside: avoid; }
      </style>
    </head>
    <body>
      <h1 class="title">Tax Invoice</h1>
      <main class="invoice">
        <header class="seller">
          <div class="logo">GKE</div>
          <h2 class="seller-name">${escapeHtml(seller.name)}</h2>
          <p class="seller-description">${escapeHtml(seller.businessDescription)}</p>
          <p class="seller-address">${escapeHtml(seller.address)}</p>
        </header>
        <div class="company-meta">
          <span>GST NO:- ${escapeHtml(seller.gstin || '-')}</span>
          <span>PAN:- ${escapeHtml(seller.pan || '-')}</span>
        </div>
        <div class="invoice-meta">
          <span>GST INVOICE NO:- ${escapeHtml(invoice.invoiceNumber)}</span>
          <span>DATE:- ${escapeHtml(formatDate(invoice.invoiceDate))}</span>
        </div>
        <section class="buyer-grid">
          <div class="buyer">
            <div><span class="label">Buyer:-</span> &nbsp; ${escapeHtml(buyer.name)}</div>
            <div>${escapeHtml(buyer.address)}</div>
            <div><span class="label">GST No:-</span> ${escapeHtml(buyer.gstin || '-')}</div>
            <div><span class="label">PAN No:-</span> ${escapeHtml(buyer.pan || '-')}</div>
          </div>
          <div class="delivery">
            <div><span class="label">Buyer Order No:-</span> &nbsp; ${escapeHtml(invoice.buyerOrderNo || '-')}</div>
            <div><span class="label">Order Date :-</span> &nbsp; ${escapeHtml(formatDate(invoice.buyerOrderDate))}</div>
            <div><span class="label">E-Way Bill No:-</span> &nbsp; ${escapeHtml(invoice.eWayBillNo || '-')}</div>
            <div><span class="label">Transporter:-</span> &nbsp; ${escapeHtml(invoice.transporter || '-')}</div>
            <div><span class="label">Buyer Name:-</span> &nbsp; ${escapeHtml(invoice.buyerName || '-')}</div>
            <div><span class="label">Destination:-</span> &nbsp; ${escapeHtml(invoice.destination || '-')}
              &nbsp; <span class="label">LR No:-</span> ${escapeHtml(invoice.lrNo || '-')}</div>
          </div>
        </section>
        <table class="items">
          <thead><tr>
            <th>S.no.</th><th>Particulars</th><th>HSN/SAC</th><th>GST%</th>
            <th>Part No</th><th>Qty</th><th>Unit</th><th>Rate</th><th>Amount</th>
          </tr></thead>
          <tbody>${lineRows(invoice.lines)}</tbody>
        </table>
        <section class="bottom-grid">
          <div class="bank">
            <div>${escapeHtml(invoice.subject || 'Subject to UDAIPUR Jurisdiction only')}</div>
            <div><span class="label">Our Bank Details:</span> ${escapeHtml(bank?.bankName || bank?.name)}</div>
            <div><span class="label">Account No:</span> ${escapeHtml(bank?.accountNumber)}</div>
            <div><span class="label">Branch:</span> ${escapeHtml(bank?.branchName)}</div>
            <div><span class="label">IFSC/RTGS/NEFT CODE:</span> ${escapeHtml(bank?.ifscCode)}</div>
          </div>
          <div class="summary">
            <div class="summary-row"><span>Net Sale:</span><span>${escapeHtml(formatDecimal(invoice.taxableAmount))}</span></div>
            ${taxRows}
            <div class="summary-row"><span>Rounded Off:</span><span>${escapeHtml(formatDecimal(invoice.roundedOff))}</span></div>
            <div class="summary-row grand-total"><span>Bill Amount:</span><span>₹ ${escapeHtml(formatDecimal(invoice.totalAmount))}</span></div>
          </div>
        </section>
        <div class="words">Amount in words:- ${escapeHtml(invoice.amountInWords)}.</div>
        <section class="notes">
          <div class="notes-list"><div class="label">Notes:-</div>${notes}</div>
          <div class="signature">
            <div class="signature-name">For ${escapeHtml(seller.name)}</div>
            <div class="signature-name">Authorised Signatory</div>
          </div>
        </section>
      </main>
    </body>
  </html>`;
}
async function loadInvoiceForPdf(invoiceId) {
    const invoice = await models_1.InvoiceModel.findById(invoiceId)
        .populate('customer bankAccount')
        .exec();
    if (!invoice) {
        throw new HttpError_1.HttpError(404, 'Invoice not found.');
    }
    let changed = false;
    if (!invoice.sellerSnapshot) {
        const sellerProfile = await models_1.CompanyModel.findOne({ singletonKey: 'primary' }).exec();
        if (!sellerProfile) {
            throw new HttpError_1.HttpError(409, 'Set up the company profile before generating invoice PDFs.');
        }
        invoice.sellerSnapshot = {
            name: sellerProfile.name,
            businessDescription: sellerProfile.businessDescription,
            address: sellerProfile.address,
            gstin: sellerProfile.gstin,
            pan: sellerProfile.pan,
        };
        changed = true;
    }
    if (!invoice.customerSnapshot) {
        if (!invoice.customer || invoice.customer instanceof mongoose_1.default.Types.ObjectId) {
            throw new HttpError_1.HttpError(409, 'The invoice customer record is missing.');
        }
        invoice.customerSnapshot = {
            name: invoice.customer.name,
            address: invoice.customer.address,
            gstin: invoice.customer.gstin,
            pan: invoice.customer.pan,
        };
        changed = true;
    }
    if (!invoice.bankSnapshot && invoice.bankAccount && !(invoice.bankAccount instanceof mongoose_1.default.Types.ObjectId)) {
        invoice.bankSnapshot = {
            name: invoice.bankAccount.name,
            bankName: invoice.bankAccount.bankName,
            accountNumber: invoice.bankAccount.accountNumber,
            branchName: invoice.bankAccount.branchName,
            ifscCode: invoice.bankAccount.ifscCode,
        };
        changed = true;
    }
    if (changed) {
        await invoice.save();
    }
    return invoice;
}
async function generateAndStoreInvoicePdf(invoiceId) {
    const invoice = await loadInvoiceForPdf(invoiceId);
    const html = buildInvoiceHtml(invoice);
    const { default: puppeteer } = await import('puppeteer');
    const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
    const browser = await puppeteer.launch({
        headless: true,
        ...(executablePath ? { executablePath } : {}),
    });
    let pdf;
    try {
        const page = await browser.newPage();
        await page.setJavaScriptEnabled(false);
        await page.setContent(html, { waitUntil: 'load' });
        pdf = await page.pdf({
            format: 'A4',
            printBackground: true,
            preferCSSPageSize: true,
        });
    }
    finally {
        await browser.close();
    }
    return (0, invoicePdfStorage_1.storeInvoicePdf)(invoiceId, node_stream_1.Readable.from(Buffer.from(pdf)), templateVersion);
}
