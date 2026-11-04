Loan enquiries
==============

The protected student Loans page includes a dedicated education loan enquiry form.
Contact fields and amount (whole INR) are required. Country and optional university
come from the Loans page selectors. Course, lender preference and questions are optional.
No bank account, income evidence or identity documents are collected.

POST /api/loan-enquiries requires a student/admin token. Student ownership is assigned
from the verified JWT, never from browser-supplied IDs. GET /api/loan-enquiries and
PATCH /api/loan-enquiries/:id require ADMIN or SUPER_ADMIN. Status accepts New,
In Progress or Replied and represents follow-up progress, not loan approval.

Admin header > Loan Enquiry Details opens /admin/loan-enquiries with full details,
search, automatic refresh, status updates, Gmail reply links and phone links.

Restart the backend to initialize loan_enquiries. schema.sql includes its definition
for separate migration workflows. The existing database account needs CREATE permission.

Run npm run build followed by node --test test/loan-enquiries.test.cjs from backend.
The test uses a mocked database, not a live Neon instance.
