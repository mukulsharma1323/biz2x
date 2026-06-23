export const mockPayrollHistory = [
  {
    employeeId: 'emp-001',
    month: 'May 2026',
    basicSalary: 50000,
    hra: 19000,
    lta: 2000,
    specialAllowance: 10000,
    grossPay: 81000,
    pf: 6000,
    professionalTax: 200,
    incomeTax: 6500,
    reimbursements: 2500,
    netPay: 73000,
    yearToDate: {
      gross: 412500,
      net: 345800,
      pf: 30000,
      incomeTax: 35000
    },
    declared80C: 145000,
    proofsSubmitted: {
      hra: true,
      lta: false,
      section80C: false,
      medical: true
    }
  },
  {
    employeeId: 'emp-001',
    month: 'June 2026',
    basicSalary: 50000,
    hra: 20000,
    lta: 2500,
    specialAllowance: 10000,
    grossPay: 82500,
    pf: 6000,
    professionalTax: 200,
    incomeTax: 7000,
    reimbursements: 3000,
    netPay: 73200,
    yearToDate: {
      gross: 495000,
      net: 438000,
      pf: 36000,
      incomeTax: 42000
    },
    declared80C: 150000,
    proofsSubmitted: {
      hra: true,
      lta: false,
      section80C: false,
      medical: true
    }
  }
];

export const mockOcrData = {
  employeeId: 'emp-001',
  month: 'June 2026',
  payslipFields: {
    basicSalary: 50000,
    hra: 20000,
    lta: 2500,
    specialAllowance: 10000,
    pf: 6000,
    professionalTax: 200,
    incomeTax: 7000,
    reimbursements: 3000,
    grossPay: 82500,
    netPay: 73200
  }
};

export const ALLOWED_USERS = {
  'user-token-123': 'emp-001',
  'admin-token-123': 'admin'
};

export const AUDIT_LOG = [];

export const proofChecklistRules = [
  {
    key: 'hra',
    label: 'HRA proof (rent receipts or rental agreement)',
    required: payroll => payroll.hra > 0,
    provided: payroll => payroll.proofsSubmitted.hra
  },
  {
    key: 'lta',
    label: 'LTA proof (travel bills)',
    required: payroll => payroll.lta > 0,
    provided: payroll => payroll.proofsSubmitted.lta
  },
  {
    key: 'section80C',
    label: 'Section 80C investment proof (EPF/PPF/LIC/ELSS)',
    required: payroll => payroll.declared80C > 0,
    provided: payroll => payroll.proofsSubmitted.section80C
  },
  {
    key: 'medical',
    label: 'Medical insurance premium proof',
    required: payroll => payroll.proofsSubmitted.medical !== undefined,
    provided: payroll => payroll.proofsSubmitted.medical
  }
];
