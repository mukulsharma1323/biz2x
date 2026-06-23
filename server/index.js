import express from 'express';
import cors from 'cors';
import multer from 'multer';
import axios from 'axios';
import dotenv from 'dotenv';
import {
  mockPayrollHistory,
  mockOcrData,
  ALLOWED_USERS,
  AUDIT_LOG,
  proofChecklistRules
} from './data.js';

dotenv.config();

const app = express();
const upload = multer({ dest: 'uploads/' });
const PORT = process.env.PORT || 4000;
const LLM_URL = 'https://llm-wrapper-741152993481.asia-south1.run.app/llm/query';
const LLM_API_KEY = process.env.LLM_API_KEY || '';

app.use(cors());
app.use(express.json());

function requireAuth(req, res, next) {
  const token = req.header('authorization');
  if (!token || !ALLOWED_USERS[token]) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  req.employeeId = ALLOWED_USERS[token];
  req.isAdmin = token === 'admin-token-123';
  next();
}

function getPayrollHistory(employeeId) {
  return mockPayrollHistory.filter(record => record.employeeId === employeeId);
}

function getLatestPayroll(employeeId) {
  const history = getPayrollHistory(employeeId);
  return history[history.length - 1] || null;
}

function getPayrollComparison(employeeId) {
  const history = getPayrollHistory(employeeId);
  if (history.length < 2) {
    return null;
  }
  const latest = history[history.length - 1];
  const previous = history[history.length - 2];
  return {
    latestMonth: latest.month,
    previousMonth: previous.month,
    diff: {
      grossPay: latest.grossPay - previous.grossPay,
      netPay: latest.netPay - previous.netPay,
      incomeTax: latest.incomeTax - previous.incomeTax,
      hra: latest.hra - previous.hra,
      lta: latest.lta - previous.lta
    },
    latest,
    previous
  };
}

function buildProofChecklist(payroll) {
  return proofChecklistRules
    .filter(rule => rule.required(payroll))
    .map(rule => ({
      label: rule.label,
      required: true,
      provided: rule.provided(payroll),
      status: rule.provided(payroll) ? 'submitted' : 'missing'
    }));
}

function simulateTaxSaving(payroll, additional80C) {
  const max80C = 150000;
  const current80C = payroll.declared80C || 0;
  const remaining80C = Math.max(0, max80C - current80C);
  const amount = Math.min(additional80C, remaining80C);
  const taxRate = 0.2; // simplified assumption
  const estimatedTaxReduction = Math.round(amount * taxRate);
  return {
    currentDeclared80C: current80C,
    additional80C: amount,
    remaining80C,
    estimatedTaxReduction,
    note: amount > 0
      ? `If you invest ₹${amount} more under Section 80C, your tax could reduce by approximately ₹${estimatedTaxReduction} using a simplified 20% tax assumption.`
      : 'You have already reached the simplified assumed 80C limit of ₹150,000 for this example.'
  };
}

function recordAudit(employeeId, action, details = {}) {
  AUDIT_LOG.push({
    timestamp: new Date().toISOString(),
    employeeId,
    action,
    details
  });
}

function safePayrollResponse(employeeId) {
  const payroll = getLatestPayroll(employeeId);
  if (!payroll) return null;
  return { payroll, comparison: getPayrollComparison(employeeId), proofs: buildProofChecklist(payroll) };
}

app.get('/api/payroll', requireAuth, (req, res) => {
  const response = safePayrollResponse(req.employeeId);
  if (!response) {
    return res.status(404).json({ error: 'Payroll not found' });
  }
  recordAudit(req.employeeId, 'payroll_view');
  res.json(response);
});

app.get('/api/payroll-history', requireAuth, (req, res) => {
  const history = getPayrollHistory(req.employeeId);
  recordAudit(req.employeeId, 'history_view');
  res.json({ history });
});

app.get('/api/proof-checklist', requireAuth, (req, res) => {
  const payroll = getLatestPayroll(req.employeeId);
  if (!payroll) {
    return res.status(404).json({ error: 'Payroll not found' });
  }
  const checklist = buildProofChecklist(payroll);
  recordAudit(req.employeeId, 'proof_checklist_view');
  res.json({ checklist });
});

app.post('/api/tax-simulation', requireAuth, (req, res) => {
  const { additional80C } = req.body;
  if (typeof additional80C !== 'number' || additional80C < 0) {
    return res.status(400).json({ error: 'additional80C must be a non-negative number' });
  }
  const payroll = getLatestPayroll(req.employeeId);
  if (!payroll) {
    return res.status(404).json({ error: 'Payroll not found' });
  }
  const simulation = simulateTaxSaving(payroll, additional80C);
  recordAudit(req.employeeId, 'tax_simulation', { additional80C, simulation });
  res.json({ simulation });
});

app.post('/api/upload-payslip', requireAuth, upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }
  recordAudit(req.employeeId, 'upload_payslip', { fileName: req.file.originalname });
  res.json({
    message: 'Payslip uploaded successfully',
    ocrData: mockOcrData,
    fileName: req.file.originalname
  });
});

app.post('/api/query', requireAuth, async (req, res) => {
  const { question, useOcr } = req.body;
  if (!question) {
    return res.status(400).json({ error: 'Question is required' });
  }
  const payroll = getLatestPayroll(req.employeeId);
  if (!payroll) {
    return res.status(404).json({ error: 'Payroll not found' });
  }

  const employeeData = {
    payroll,
    ocr: useOcr ? mockOcrData : null
  };
  const prompt = buildPrompt(employeeData, question);

  try {
    let answer;
    if (LLM_API_KEY) {
      const response = await axios.post(
        LLM_URL,
        {
          prompt,
          metadata: { client: 'employee-portal', traceId: 'trace-001' }
        },
        {
          headers: {
            Authorization: `Bearer ${LLM_API_KEY}`
          }
        }
      );
      answer = response.data?.response || response.data;
    } else {
      answer = localMockAnswer(question, employeeData);
    }
    recordAudit(req.employeeId, 'query', { question, useOcr, useMock: !LLM_API_KEY });
    res.json({ answer, prompt, useMock: !LLM_API_KEY });
  } catch (error) {
    res.status(502).json({ error: 'LLM request failed', details: error.message });
  }
});

app.get('/api/audit-log', requireAuth, (req, res) => {
  if (!req.isAdmin) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  res.json({ auditLog: AUDIT_LOG });
});

function localMockAnswer(question, { payroll, ocr }) {
  const lower = question.toLowerCase();
  if (lower.includes('net salary lower') || lower.includes('net pay lower') || lower.includes('lower this month')) {
    return 'Your net salary is lower because deductions like Provident Fund, professional tax, and income tax are subtracted from gross pay. In this payslip, the deductions are PF 6,000, professional tax 200, and income tax 7,000. The net pay is therefore 73,200 after these deductions and reimbursements.';
  }
  if (lower.includes('how much hra') || lower.includes('hra')) {
    return `Your HRA component is ₹${payroll.hra}. This is the housing rent allowance portion of your salary and can be used for tax benefit if you submit HRA proof.`;
  }
  if (lower.includes('what deductions') || lower.includes('deductions')) {
    return 'This payslip includes deductions for provident fund, professional tax, and income tax. Reimbursements are paid back to you and are not deducted from your net pay.';
  }
  if (lower.includes('proof') || lower.includes('document')) {
    const checklist = buildProofChecklist(payroll);
    const missing = checklist.filter(item => item.status === 'missing');
    if (missing.length === 0) {
      return 'Your payroll documents and proofs are in good shape for the sample checklist provided.';
    }
    return `You are missing proof for: ${missing.map(item => item.label).join(', ')}.`;
  }
  if (lower.includes('80c') || lower.includes('tax saving')) {
    const simulation = simulateTaxSaving(payroll, 10000);
    return simulation.note;
  }
  return 'I am using mocked AI logic because the LLM API key is not configured. I can answer simple payroll questions from the provided data, but for a real AI response you should set the API key and restart the server.';
}

function buildPrompt(data, question) {
  const dataLines = [];
  dataLines.push('Employee payroll data:');
  dataLines.push(`Month: ${data.payroll.month}`);
  dataLines.push(`Basic salary: ${data.payroll.basicSalary}`);
  dataLines.push(`HRA: ${data.payroll.hra}`);
  dataLines.push(`LTA: ${data.payroll.lta}`);
  dataLines.push(`Special allowance: ${data.payroll.specialAllowance}`);
  dataLines.push(`Provident Fund: ${data.payroll.pf}`);
  dataLines.push(`Professional Tax: ${data.payroll.professionalTax}`);
  dataLines.push(`Income Tax / TDS: ${data.payroll.incomeTax}`);
  dataLines.push(`Reimbursements: ${data.payroll.reimbursements}`);
  dataLines.push(`Gross Pay: ${data.payroll.grossPay}`);
  dataLines.push(`Net Pay: ${data.payroll.netPay}`);
  dataLines.push(`Year-to-date gross: ${data.payroll.yearToDate.gross}`);
  dataLines.push(`Year-to-date net: ${data.payroll.yearToDate.net}`);
  dataLines.push(`Declared 80C: ${data.payroll.declared80C}`);
  dataLines.push(`Proof status: HRA=${data.payroll.proofsSubmitted.hra}, LTA=${data.payroll.proofsSubmitted.lta}, Section80C=${data.payroll.proofsSubmitted.section80C}, Medical=${data.payroll.proofsSubmitted.medical}`);

  if (data.ocr) {
    dataLines.push('OCR extracted payslip values:');
    Object.entries(data.ocr.payslipFields).forEach(([key, value]) => {
      dataLines.push(`${key}: ${value}`);
    });
  }

  const grounding = [
    'Answer only using the information from the payroll data and OCR values provided above.',
    'If the answer cannot be determined from the data, say that the information is not available.',
    'Explain in simple employee-friendly language.',
    'Do not invent additional tax rules beyond the simplified payroll values.'
  ].join(' ');

  return `${grounding}\n\n${dataLines.join('\n')}\n\nQuestion: ${question}`;
}

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
