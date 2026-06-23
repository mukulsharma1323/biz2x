import express from 'express';
import cors from 'cors';
import multer from 'multer';
import axios from 'axios';
import dotenv from 'dotenv';
import { AUDIT_LOG } from './data.js';
import { requireAuth, requireEmployee, requirePayrollAdmin } from './auth.js';
import {
  buildProofChecklist,
  calculatePayroll,
  getLatestPayroll,
  getPayrollComparison,
  getPayrollHistory,
  getSafeEmployeeDirectory,
  simulateTaxSaving
} from './payrollService.js';
import { getEmployeePayslip, processPayslip } from './documentService.js';
import { buildPrompt, localGroundedAnswer, selectSources } from './aiService.js';

dotenv.config();

const app = express();
const allowedMimeTypes = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp']);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (!allowedMimeTypes.has(file.mimetype)) {
      return callback(new Error('Only PDF, PNG, JPEG, and WebP payslips are allowed'));
    }
    callback(null, true);
  }
});

app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:3000' }));
app.use(express.json({ limit: '100kb' }));

function recordAudit(req, action, details = {}) {
  AUDIT_LOG.push({
    timestamp: new Date().toISOString(),
    actorRole: req.user.role,
    employeeId: req.user.employeeId,
    action,
    details
  });
}

function latestPayrollOr404(req, res) {
  const payroll = getLatestPayroll(req.user.employeeId);
  if (!payroll) res.status(404).json({ error: 'Payroll not found' });
  return payroll;
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/payroll', requireAuth, requireEmployee, (req, res) => {
  const payroll = latestPayrollOr404(req, res);
  if (!payroll) return;

  recordAudit(req, 'payroll_view');
  res.json({
    payroll,
    calculation: calculatePayroll(payroll),
    comparison: getPayrollComparison(req.user.employeeId),
    proofs: buildProofChecklist(payroll)
  });
});

app.get('/api/payroll-history', requireAuth, requireEmployee, (req, res) => {
  recordAudit(req, 'history_view');
  res.json({ history: getPayrollHistory(req.user.employeeId) });
});

app.get('/api/proof-checklist', requireAuth, requireEmployee, (req, res) => {
  const payroll = latestPayrollOr404(req, res);
  if (!payroll) return;

  recordAudit(req, 'proof_checklist_view');
  res.json({ checklist: buildProofChecklist(payroll) });
});

app.post('/api/tax-simulation', requireAuth, requireEmployee, (req, res) => {
  const { additional80C } = req.body;
  if (!Number.isFinite(additional80C) || additional80C < 0) {
    return res.status(400).json({ error: 'additional80C must be a non-negative number' });
  }

  const payroll = latestPayrollOr404(req, res);
  if (!payroll) return;

  const simulation = simulateTaxSaving(payroll, additional80C);
  recordAudit(req, 'tax_simulation', { additional80C });
  res.json({
    simulation,
    sources: [{ type: 'structured_payroll', reference: `${payroll.month} payroll record`, fields: ['declared80C'] }]
  });
});

app.post('/api/upload-payslip', requireAuth, requireEmployee, upload.single('file'), async (req, res, next) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  const payroll = latestPayrollOr404(req, res);
  if (!payroll) return;

  try {
    const document = await processPayslip(req.user.employeeId, req.file, payroll);
    recordAudit(req, 'upload_payslip', {
      documentId: document.documentId,
      fileName: document.originalName,
      extractionMethod: document.extractionMethod,
      validationStatus: document.validation.status
    });
    res.status(201).json({
      message: 'Payslip uploaded and text extraction completed',
      document
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/payslip', requireAuth, requireEmployee, (req, res) => {
  const document = getEmployeePayslip(req.user.employeeId);
  if (!document) return res.status(404).json({ error: 'No payslip uploaded for this employee' });

  recordAudit(req, 'document_view', { documentId: document.documentId });
  res.json({ document });
});

app.post('/api/query', requireAuth, requireEmployee, async (req, res) => {
  const question = typeof req.body.question === 'string' ? req.body.question.trim() : '';
  const useOcr = req.body.useOcr === true;
  if (!question) return res.status(400).json({ error: 'Question is required' });
  if (question.length > 500) return res.status(400).json({ error: 'Question must be 500 characters or fewer' });

  const payroll = latestPayrollOr404(req, res);
  if (!payroll) return;

  const document = useOcr ? getEmployeePayslip(req.user.employeeId) : null;
  if (useOcr && !document) {
    return res.status(400).json({ error: 'Upload your payslip before using OCR grounding' });
  }

  const comparison = getPayrollComparison(req.user.employeeId);
  const prompt = buildPrompt({ payroll, document, comparison }, question);
  const llmApiKey = process.env.LLM_API_KEY;

  try {
    let result;
    if (llmApiKey && process.env.LLM_URL) {
      const response = await axios.post(
        process.env.LLM_URL,
        { prompt, metadata: { client: 'employee-portal' } },
        { headers: { Authorization: `Bearer ${llmApiKey}` }, timeout: 15000 }
      );
      result = {
        answer: response.data?.response || response.data,
        sources: selectSources(question, payroll, document)
      };
    } else {
      result = localGroundedAnswer(question, { payroll, document });
    }

    const usedMockAI = !(llmApiKey && process.env.LLM_URL);
    recordAudit(req, 'query', { useOcr, usedMockAI });
    res.json({ ...result, usedMockAI });
  } catch (error) {
    res.status(502).json({ error: 'AI service request failed', details: error.message });
  }
});

app.get('/api/admin/employees', requireAuth, requirePayrollAdmin, (req, res) => {
  recordAudit(req, 'admin_employee_directory_view');
  res.json({
    employees: getSafeEmployeeDirectory(),
    privacyNote: 'This support view intentionally excludes salary amounts and uploaded document contents.'
  });
});

app.get('/api/admin/audit-log', requireAuth, requirePayrollAdmin, (_req, res) => {
  res.json({ auditLog: AUDIT_LOG });
});

app.use((error, _req, res, _next) => {
  if (error instanceof multer.MulterError) {
    return res.status(400).json({ error: error.code === 'LIMIT_FILE_SIZE' ? 'File must be 5 MB or smaller' : error.message });
  }
  res.status(400).json({ error: error.message || 'Request failed' });
});

export default app;
