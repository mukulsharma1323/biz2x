#!/usr/bin/env bash
set -e

API_BASE=http://localhost:4000/api
AUTH_TOKEN=user-token-123

echo "1. Payroll summary"
curl -sS -H "authorization: $AUTH_TOKEN" "$API_BASE/payroll" | python3 -m json.tool

echo "\n2. Payslip upload (mock OCR)"
# Use any local file path here if you want to test actual upload behavior.
# curl -sS -H "authorization: $AUTH_TOKEN" -F "file=@/path/to/pay-slip.pdf" "$API_BASE/upload-payslip" | python3 -m json.tool

echo "\n3. Proof checklist"
curl -sS -H "authorization: $AUTH_TOKEN" "$API_BASE/proof-checklist" | python3 -m json.tool

echo "\n4. Payroll history"
curl -sS -H "authorization: $AUTH_TOKEN" "$API_BASE/payroll-history" | python3 -m json.tool

echo "\n5. Tax-saving simulation"
echo '{"additional80C": 10000}' | curl -sS -H "authorization: $AUTH_TOKEN" -H "Content-Type: application/json" -d @- "$API_BASE/tax-simulation" | python3 -m json.tool

echo "\n6. AI query"
echo '{"question":"Why is my net salary lower this month?","useOcr":true}' | curl -sS -H "authorization: $AUTH_TOKEN" -H "Content-Type: application/json" -d @- "$API_BASE/query" | python3 -m json.tool
