Admin dashboard
===============

GET /api/dashboard requires an ADMIN or SUPER_ADMIN bearer token.
The dashboard reads students, enquiries and contacts from the existing database.
It does not introduce a new table or sample records.

Metrics: registered student count; New + In Progress enquiries; unanswered contacts;
and enquiries marked Replied. Follow-ups show up to six oldest New enquiries and
unanswered contacts. The pipeline returns full stage counts and the latest three
enquiries per stage. Destination percentages use all registered students as the
denominator, including other/unspecified destinations. No growth percentages or
visa approval figures are invented.

The frontend refreshes every two seconds while visible and on tab focus/reconnect.
The dashboard labels times in Asia/Kolkata. If refresh fails, previously fetched
data stays visible with an error and Retry button.

Validation: npm run build, then node --test test/dashboard.test.cjs in backend.
The API test uses a mocked database; live database verification is separate.
