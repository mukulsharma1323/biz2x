import pdf from 'pdf-parse/lib/pdf-parse.js';
import { createWorker } from 'tesseract.js';

const uploadedDocuments = new Map();

const fieldDefinitions = {
  basicSalary: ['basic salary', 'basic pay', 'basic'],
  hra: ['house rent allowance', 'hra'],
  lta: ['leave travel allowance', 'leave travel assistance', 'lta'],
  specialAllowance: ['special allowance'],
  gratuityEmployerContribution: ['gratuity employer contribution', 'gratuity contribution', 'gratuity'],
  pf: ['provident fund', 'employee pf', 'epf', 'pf'],
  professionalTax: ['professional tax', 'prof tax', 'pt'],
  incomeTax: ['income tax / tds', 'income tax tds', 'income tax', 'tds'],
  reimbursements: ['reimbursements', 'reimbursement'],
  grossPay: ['gross pay', 'gross earnings', 'gross salary'],
  netPay: ['net pay', 'net salary', 'take home'],
  yearToDateGross: ['ytd gross', 'year to date gross'],
  yearToDateNet: ['ytd net', 'year to date net']
};

const comparableFields = [
  'basicSalary',
  'hra',
  'lta',
  'specialAllowance',
  'pf',
  'professionalTax',
  'incomeTax',
  'reimbursements',
  'grossPay',
  'netPay'
];

function hasValidFileSignature(file) {
  const buffer = file.buffer;
  if (file.mimetype === 'application/pdf') {
    return buffer.subarray(0, 5).toString() === '%PDF-';
  }
  if (file.mimetype === 'image/png') {
    return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (file.mimetype === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (file.mimetype === 'image/webp') {
    return buffer.length >= 12
      && buffer.subarray(0, 4).toString() === 'RIFF'
      && buffer.subarray(8, 12).toString() === 'WEBP';
  }
  return false;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseAmount(value) {
  if (!value) return undefined;
  const amount = Number(value.replace(/[₹,\s]/g, ''));
  return Number.isFinite(amount) ? amount : undefined;
}

function findAmount(text, labels) {
  for (const label of labels) {
    const escapedLabel = escapeRegex(label);
    const afterLabel = new RegExp(
      `(?:^|\\n)\\s*${escapedLabel}\\s*(?:[:\\-]|rs\\.?|inr)?\\s*₹?\\s*([0-9][0-9,]*(?:\\.\\d{1,2})?)`,
      'im'
    );
    const beforeLabel = new RegExp(
      `(?:^|\\n)\\s*₹?\\s*([0-9][0-9,]*(?:\\.\\d{1,2})?)\\s+${escapedLabel}(?:\\s|$)`,
      'im'
    );
    const match = text.match(afterLabel) || text.match(beforeLabel);
    const amount = parseAmount(match?.[1]);
    if (amount !== undefined) return amount;
  }
  return undefined;
}

export function parsePayslipText(rawText) {
  const normalizedText = rawText
    .replace(/\r/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();

  const payslipFields = {};
  for (const [field, labels] of Object.entries(fieldDefinitions)) {
    const amount = findAmount(normalizedText, labels);
    if (amount !== undefined) payslipFields[field] = amount;
  }

  const monthMatch = normalizedText.match(
    /(?:pay\s*period|salary\s*month|month)\s*[:\-]?\s*((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{4})/i
  );

  return {
    month: monthMatch?.[1] || null,
    payslipFields,
    extractedFieldCount: Object.keys(payslipFields).length
  };
}

async function extractPayslipText(file) {
  if (!hasValidFileSignature(file)) {
    throw new Error('File content does not match the declared PDF or image type');
  }

  if (file.mimetype === 'application/pdf') {
    const result = await pdf(file.buffer);
    const text = result.text?.trim();
    if (!text) {
      throw new Error('No text was found in this PDF. For a scanned payslip, upload the page as a PNG or JPEG.');
    }
    return { text, extractionMethod: 'pdf_text' };
  }

  const worker = await createWorker('eng');
  try {
    const result = await worker.recognize(file.buffer);
    const text = result.data.text?.trim();
    if (!text) throw new Error('OCR could not read any text from this image');
    return {
      text,
      extractionMethod: 'tesseract_ocr',
      confidence: Math.round(result.data.confidence)
    };
  } finally {
    await worker.terminate();
  }
}

export function validateOcr(ocrData, payroll) {
  const fields = ocrData?.payslipFields || {};
  const missingFields = comparableFields.filter(field => fields[field] === undefined || fields[field] === null);
  const inconsistencies = comparableFields
    .filter(field => fields[field] !== undefined && payroll[field] !== undefined && fields[field] !== payroll[field])
    .map(field => ({
      field,
      payrollValue: payroll[field],
      ocrValue: fields[field]
    }));

  return {
    status: missingFields.length || inconsistencies.length ? 'review_required' : 'matched',
    missingFields,
    inconsistencies
  };
}

export async function processPayslip(employeeId, file, payroll) {
  const extraction = await extractPayslipText(file);
  const parsed = parsePayslipText(extraction.text);
  if (parsed.extractedFieldCount === 0) {
    throw new Error('Text was extracted, but no supported payroll fields were recognized');
  }

  const ocrData = {
    month: parsed.month,
    payslipFields: parsed.payslipFields
  };
  const document = {
    documentId: `doc-${employeeId}-${Date.now()}`,
    ownerEmployeeId: employeeId,
    originalName: file.originalname,
    mimeType: file.mimetype,
    uploadedAt: new Date().toISOString(),
    extractionMethod: extraction.extractionMethod,
    confidence: extraction.confidence ?? null,
    extractedText: extraction.text,
    ocrData,
    validation: validateOcr(ocrData, payroll)
  };
  uploadedDocuments.set(employeeId, document);
  return document;
}

export function saveExtractedPayslip(employeeId, file, payroll, extractedText) {
  const parsed = parsePayslipText(extractedText);
  const ocrData = { month: parsed.month, payslipFields: parsed.payslipFields };
  const document = {
    documentId: `doc-${employeeId}-${Date.now()}`,
    ownerEmployeeId: employeeId,
    originalName: file.originalname,
    mimeType: file.mimetype,
    uploadedAt: new Date().toISOString(),
    extractionMethod: 'test_text',
    confidence: null,
    extractedText,
    ocrData,
    validation: validateOcr(ocrData, payroll)
  };
  uploadedDocuments.set(employeeId, document);
  return document;
}

export function getEmployeePayslip(employeeId) {
  return uploadedDocuments.get(employeeId) || null;
}

export function clearUploadedDocuments() {
  uploadedDocuments.clear();
}
