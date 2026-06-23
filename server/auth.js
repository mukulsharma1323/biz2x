import { SESSIONS } from './data.js';

export function requireAuth(req, res, next) {
  const session = SESSIONS[req.header('authorization')];
  if (!session) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  req.user = session;
  next();
}

export function requireEmployee(req, res, next) {
  if (req.user.role !== 'employee' || !req.user.employeeId) {
    return res.status(403).json({ error: 'Employee access required' });
  }
  next();
}

export function requirePayrollAdmin(req, res, next) {
  if (req.user.role !== 'payroll-admin') {
    return res.status(403).json({ error: 'Payroll admin access required' });
  }
  next();
}
