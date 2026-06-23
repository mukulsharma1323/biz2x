export const mockPayrollHistory = [
  {
    employeeId: 'emp-001',
    employeeName: 'Aarav Sharma',
    month: 'May 2026',
    basicSalary: 50000,
    hra: 19000,
    lta: 2000,
    specialAllowance: 10000,
    gratuityEmployerContribution: 2404,
    grossPay: 81000,
    pf: 6000,
    professionalTax: 200,
    incomeTax: 6500,
    reimbursements: 2500,
    netPay: 70800,
    taxableComponents: ['Basic salary', 'HRA (subject to exemption)', 'LTA (subject to proof)', 'Special allowance'],
    yearToDate: {
      gross: 412500,
      net: 345800,
      pf: 30000,
      incomeTax: 35000
    },
    declared80C: 120000,
    proofsSubmitted: {
      hra: true,
      lta: false,
      section80C: false,
      medical: true
    }
  },
  {
    employeeId: 'emp-001',
    employeeName: 'Aarav Sharma',
    month: 'June 2026',
    basicSalary: 50000,
    hra: 20000,
    lta: 2500,
    specialAllowance: 10000,
    gratuityEmployerContribution: 2404,
    grossPay: 82500,
    pf: 6000,
    professionalTax: 200,
    incomeTax: 10000,
    reimbursements: 3000,
    netPay: 69300,
    taxableComponents: ['Basic salary', 'HRA (subject to exemption)', 'LTA (subject to proof)', 'Special allowance'],
    yearToDate: {
      gross: 495000,
      net: 415100,
      pf: 36000,
      incomeTax: 45000
    },
    declared80C: 120000,
    proofsSubmitted: {
      hra: true,
      lta: false,
      section80C: false,
      medical: true
    }
  },
  {
    employeeId: 'emp-002',
    employeeName: 'Meera Iyer',
    month: 'June 2026',
    basicSalary: 42000,
    hra: 16000,
    lta: 2000,
    specialAllowance: 8000,
    gratuityEmployerContribution: 2020,
    grossPay: 68000,
    pf: 5040,
    professionalTax: 200,
    incomeTax: 5000,
    reimbursements: 1500,
    netPay: 59260,
    taxableComponents: ['Basic salary', 'HRA (subject to exemption)', 'LTA (subject to proof)', 'Special allowance'],
    yearToDate: {
      gross: 408000,
      net: 355560,
      pf: 30240,
      incomeTax: 30000
    },
    declared80C: 90000,
    proofsSubmitted: {
      hra: false,
      lta: true,
      section80C: true,
      medical: false
    }
  }
];

export const mockOcrByEmployee = {
  'emp-001': {
    employeeId: 'emp-001',
    month: 'June 2026',
    payslipFields: {
      basicSalary: 50000,
      hra: 20000,
      lta: 2500,
      specialAllowance: 10000,
      gratuityEmployerContribution: 2404,
      pf: 6000,
      professionalTax: 200,
      incomeTax: 10000,
      reimbursements: 3000,
      grossPay: 82500,
      netPay: 69300,
      yearToDateGross: 495000,
      yearToDateNet: 415100
    }
  },
  'emp-002': {
    employeeId: 'emp-002',
    month: 'June 2026',
    payslipFields: {
      basicSalary: 42000,
      hra: 16000,
      lta: 2000,
      specialAllowance: 8000,
      gratuityEmployerContribution: 2020,
      pf: 5040,
      professionalTax: 200,
      incomeTax: 5000,
      reimbursements: 1500,
      grossPay: 68000,
      netPay: 59260,
      yearToDateGross: 408000,
      yearToDateNet: 355560
    }
  }
};

export const SESSIONS = {
  'user-token-123': { employeeId: 'emp-001', role: 'employee' },
  'user-token-456': { employeeId: 'emp-002', role: 'employee' },
  'admin-token-123': { employeeId: null, role: 'payroll-admin' }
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
