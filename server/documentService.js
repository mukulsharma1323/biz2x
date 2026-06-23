import { mockOcrByEmployee } from './data.js';

const uploadedDocuments = new Map();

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

export function saveMockPayslip(employeeId, file, payroll) {
  const ocrData = mockOcrByEmployee[employeeId];
  if (!ocrData) throw new Error('Mock OCR data is unavailable for this employee');

  const document = {
    documentId: `doc-${employeeId}-${Date.now()}`,
    ownerEmployeeId: employeeId,
    originalName: file.originalname,
    mimeType: file.mimetype,
    uploadedAt: new Date().toISOString(),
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
