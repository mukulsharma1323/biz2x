import { mockPayrollHistory, proofChecklistRules } from './data.js';

export function getPayrollHistory(employeeId) {
  return mockPayrollHistory.filter(record => record.employeeId === employeeId);
}

export function getLatestPayroll(employeeId) {
  const history = getPayrollHistory(employeeId);
  return history[history.length - 1] || null;
}

export function calculatePayroll(payroll) {
  const totalEarnings = payroll.basicSalary + payroll.hra + payroll.lta + payroll.specialAllowance;
  const totalDeductions = payroll.pf + payroll.professionalTax + payroll.incomeTax;
  const calculatedNetPay = totalEarnings - totalDeductions + payroll.reimbursements;

  return {
    totalEarnings,
    totalDeductions,
    calculatedNetPay,
    formula: `${totalEarnings} - ${totalDeductions} + ${payroll.reimbursements} = ${calculatedNetPay}`,
    matchesStoredNetPay: calculatedNetPay === payroll.netPay
  };
}

export function getPayrollComparison(employeeId) {
  const history = getPayrollHistory(employeeId);
  if (history.length < 2) return null;

  const latest = history[history.length - 1];
  const previous = history[history.length - 2];
  return {
    latestMonth: latest.month,
    previousMonth: previous.month,
    diff: {
      grossPay: latest.grossPay - previous.grossPay,
      netPay: latest.netPay - previous.netPay,
      totalDeductions: calculatePayroll(latest).totalDeductions - calculatePayroll(previous).totalDeductions,
      incomeTax: latest.incomeTax - previous.incomeTax,
      hra: latest.hra - previous.hra,
      reimbursements: latest.reimbursements - previous.reimbursements
    },
    latest,
    previous
  };
}

export function buildProofChecklist(payroll) {
  return proofChecklistRules
    .filter(rule => rule.required(payroll))
    .map(rule => {
      const provided = rule.provided(payroll);
      return {
        key: rule.key,
        label: rule.label,
        required: true,
        provided,
        status: provided ? 'submitted' : 'missing'
      };
    });
}

export function simulateTaxSaving(payroll, additional80C) {
  const max80C = 150000;
  const taxRate = 0.2;
  const current80C = payroll.declared80C || 0;
  const remainingBeforeInvestment = Math.max(0, max80C - current80C);
  const eligibleAdditional80C = Math.min(additional80C, remainingBeforeInvestment);
  const ignoredAmount = Math.max(0, additional80C - eligibleAdditional80C);
  const estimatedTaxReduction = Math.round(eligibleAdditional80C * taxRate);

  return {
    assumptions: {
      section80CLimit: max80C,
      simplifiedTaxRatePercent: taxRate * 100,
      cessAndSurchargeIncluded: false
    },
    currentDeclared80C: current80C,
    requestedAdditional80C: additional80C,
    eligibleAdditional80C,
    ignoredAmount,
    remainingAfterInvestment: remainingBeforeInvestment - eligibleAdditional80C,
    estimatedTaxReduction,
    calculation: `${eligibleAdditional80C} × ${taxRate * 100}% = ${estimatedTaxReduction}`,
    note: eligibleAdditional80C > 0
      ? `An additional eligible Section 80C investment of ₹${eligibleAdditional80C.toLocaleString('en-IN')} may reduce tax by about ₹${estimatedTaxReduction.toLocaleString('en-IN')} under the simplified assumption.`
      : 'The simplified Section 80C limit is already fully used, so this simulation shows no additional tax reduction.'
  };
}

export function getSafeEmployeeDirectory() {
  const latestByEmployee = new Map();
  for (const record of mockPayrollHistory) latestByEmployee.set(record.employeeId, record);
  return [...latestByEmployee.values()].map(record => ({
    employeeId: record.employeeId,
    employeeName: record.employeeName,
    latestPayrollMonth: record.month,
    proofItemsMissing: buildProofChecklist(record).filter(item => !item.provided).length
  }));
}
