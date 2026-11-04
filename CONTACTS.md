Contact form and admin inbox
============================

Configure DATABASE_URL (or the existing DB_* settings) and JWT_SECRET in backend/.env.
Start the backend with `npm run start:dev` and the frontend with `npm run dev` in Frontend.
Frontend VITE_API_URL defaults to http://localhost:4000.

The backend creates the contacts table if absent during startup. The same table definition
is included in schema.sql for environments where migrations run separately. The database
user needs table creation permission for automatic initialization.

POST /api/contacts accepts name, email, message, optional phone and optional subject.
GET /api/contacts returns all submissions, newest first, with full details.
PATCH /api/contacts/:id accepts { "replied": true } or { "replied": false }.
GET and PATCH require an admin Bearer token from the existing admin login.
The admin guard accepts ADMIN and SUPER_ADMIN roles, case-insensitively.

Admin Contact Replies includes full messages, contact links, submission timestamps,
reply status and the time a message was marked replied. Refresh loads new submissions.
Send Email Reply opens a mail client; it does not send mail from the backend or automatically
mark a message replied.

Run `npm run test:contacts` for API checks with a mocked database. This covers validation,
authentication, role checks, field retrieval and reply status transitions. It does not
verify connectivity to a live PostgreSQL/Neon instance.
