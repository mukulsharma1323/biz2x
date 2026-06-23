import { useEffect, useState } from 'react';

const API_BASE = 'http://localhost:4000/api';
const AUTH_TOKEN = 'user-token-123';

function App() {
  const [payroll, setPayroll] = useState(null);
  const [comparison, setComparison] = useState(null);
  const [proofChecklist, setProofChecklist] = useState([]);
  const [question, setQuestion] = useState('Why is my net salary lower this month?');
  const [answer, setAnswer] = useState('');
  const [ocrData, setOcrData] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [useOcr, setUseOcr] = useState(true);
  const [loading, setLoading] = useState(false);
  const [additional80C, setAdditional80C] = useState(10000);
  const [simulationResult, setSimulationResult] = useState(null);
  const [uploadMessage, setUploadMessage] = useState('');

  useEffect(() => {
    fetchPayroll();
  }, []);

  async function fetchPayroll() {
    const response = await fetch(`${API_BASE}/payroll`, {
      headers: { authorization: AUTH_TOKEN }
    });
    const json = await response.json();
    setPayroll(json.payroll);
    setComparison(json.comparison);
    setProofChecklist(json.proofs || []);
  }

  async function handleUpload(e) {
    e.preventDefault();
    if (!selectedFile) return;
    const form = new FormData();
    form.append('file', selectedFile);
    const response = await fetch(`${API_BASE}/upload-payslip`, {
      method: 'POST',
      headers: { authorization: AUTH_TOKEN },
      body: form
    });
    const json = await response.json();
    setOcrData(json.ocrData);
    setUploadMessage(json.message || 'Upload completed.');
  }

  async function handleQuery(e) {
    e.preventDefault();
    setLoading(true);
    const response = await fetch(`${API_BASE}/query`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        authorization: AUTH_TOKEN
      },
      body: JSON.stringify({ question, useOcr })
    });
    const json = await response.json();
    setAnswer(json.answer || json.error || 'No response');
    setLoading(false);
  }

  async function handleTaxSimulation(e) {
    e.preventDefault();
    const response = await fetch(`${API_BASE}/tax-simulation`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        authorization: AUTH_TOKEN
      },
      body: JSON.stringify({ additional80C: Number(additional80C) })
    });
    const json = await response.json();
    setSimulationResult(json.simulation || { error: json.error });
  }

  return (
    <div style={{ fontFamily: 'Arial, sans-serif', padding: 24, maxWidth: 980, margin: 'auto' }}>
      <h1>Personalized Financial Wellness AI</h1>
      <p>Web UI prototype for employee payroll query, payslip upload, AI-grounded explanation, and basic tax guidance.</p>

      <section style={{ marginBottom: 24 }}>
        <h2>Payroll summary</h2>
        {!payroll && <p>Loading payroll data...</p>}
        {payroll && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              {[
                ['Month', payroll.month],
                ['Basic salary', payroll.basicSalary],
                ['HRA', payroll.hra],
                ['LTA', payroll.lta],
                ['Special allowance', payroll.specialAllowance],
                ['Provident Fund', payroll.pf],
                ['Professional tax', payroll.professionalTax],
                ['Income tax', payroll.incomeTax],
                ['Reimbursements', payroll.reimbursements],
                ['Gross pay', payroll.grossPay],
                ['Net pay', payroll.netPay],
                ['YTD gross', payroll.yearToDate?.gross],
                ['YTD net', payroll.yearToDate?.net]
              ].map(([label, value]) => (
                <div key={label} style={{ padding: 12, border: '1px solid #ddd', borderRadius: 8 }}>
                  <strong>{label}</strong>
                  <div>{value}</div>
                </div>
              ))}
            </div>

            {comparison && (
              <div style={{ marginTop: 24, padding: 16, border: '1px solid #cbd5e1', borderRadius: 8 }}>
                <h3>Payroll comparison: {comparison.previousMonth} → {comparison.latestMonth}</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
                  {Object.entries(comparison.diff).map(([label, value]) => (
                    <div key={label} style={{ padding: 12, background: '#f8fafc', borderRadius: 8 }}>
                      <strong>{label}</strong>
                      <div>{value >= 0 ? `+${value}` : value}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {proofChecklist.length > 0 && (
              <div style={{ marginTop: 24, padding: 16, border: '1px solid #cbd5e1', borderRadius: 8 }}>
                <h3>Investment proof checklist</h3>
                <ul>
                  {proofChecklist.map(item => (
                    <li key={item.label} style={{ marginBottom: 8 }}>
                      <strong>{item.label}</strong>: {item.status === 'submitted' ? 'Submitted' : 'Missing'}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </section>

      <section style={{ marginBottom: 24 }}>
        <h2>Payslip upload / mock OCR</h2>
        <form onSubmit={handleUpload} style={{ display: 'grid', gap: 12 }}>
          <input type="file" onChange={e => setSelectedFile(e.target.files?.[0] || null)} />
          <button type="submit">Upload Payslip</button>
        </form>
        {uploadMessage && <p>{uploadMessage}</p>}
        {ocrData && (
          <div style={{ marginTop: 16, padding: 16, border: '1px solid #ddd', borderRadius: 8 }}>
            <h3>Mock OCR data</h3>
            <pre>{JSON.stringify(ocrData, null, 2)}</pre>
          </div>
        )}
      </section>

      <section style={{ marginBottom: 24 }}>
        <h2>Tax-saving simulation</h2>
        <form onSubmit={handleTaxSimulation} style={{ display: 'grid', gap: 12, maxWidth: 360 }}>
          <label>
            Additional Section 80C investment
            <input
              type="number"
              value={additional80C}
              onChange={e => setAdditional80C(e.target.value)}
              style={{ width: '100%', padding: 8, border: '1px solid #d1d5db', borderRadius: 8 }}
            />
          </label>
          <button type="submit">Estimate savings</button>
        </form>
        {simulationResult && (
          <div style={{ marginTop: 16, padding: 16, border: '1px solid #ddd', borderRadius: 8 }}>
            <h3>Simulation result</h3>
            {simulationResult.error ? (
              <p>{simulationResult.error}</p>
            ) : (
              <div>
                <p>{simulationResult.note}</p>
                <p>Remaining 80C capacity: ₹{simulationResult.remaining80C}</p>
                <p>Estimated tax reduction: ₹{simulationResult.estimatedTaxReduction}</p>
              </div>
            )}
          </div>
        )}
      </section>

      <section style={{ marginBottom: 24 }}>
        <h2>Ask the AI</h2>
        <form onSubmit={handleQuery} style={{ display: 'grid', gap: 12, maxWidth: 640 }}>
          <textarea value={question} rows={4} onChange={e => setQuestion(e.target.value)} />
          <label>
            <input type="checkbox" checked={useOcr} onChange={e => setUseOcr(e.target.checked)} />
            Include OCR data in the answer grounding
          </label>
          <button type="submit">Ask</button>
        </form>
        {loading && <p>Querying AI...</p>}
        {answer && (
          <div style={{ marginTop: 16, padding: 16, border: '1px solid #ddd', borderRadius: 8 }}>
            <h3>AI response</h3>
            <p>{answer}</p>
          </div>
        )}
      </section>
    </div>
  );
}

export default App;
