Enquiry form
============

/register submits POST /api/enquiries with name, email, phone, preferredCountry
(UK, Germany, Ireland) and optional preferredCollege. Enquiries are separate from
student accounts and do not create accounts or passwords.

The backend initializes the enquiries table at startup using the existing database
configuration. schema.sql also includes the definition. Restart the backend after
updating. VITE_API_URL in the frontend defaults to http://localhost:4000.

Submitting requires a student or admin Bearer token from login. Colleges and the enquiry
form are protected frontend routes. Informational pages remain public.

Admin Enquire Details loads GET /api/enquiries and saves counseling status using
PATCH /api/enquiries/:id with status New, In Progress or Replied. Both require an
ADMIN or SUPER_ADMIN bearer token. CSV export contains the current search results.

Run npm run build, then node --test test/*.test.cjs from backend for mocked-database
API checks. These do not verify live database connectivity.

Student Enquiry Results uses GET /api/enquiries/mine with a student login token.
New enquiries are linked to the verified token's student ID, independent of the
contact email entered on the form. Only that account can retrieve those enquiries.
Existing unlinked enquiries remain visible to admins only. The backend adds the
nullable student_id column at startup; restart it after this update.
