# Database schema plan

These are planned Mongoose collections for M1/M3. No database connection or model is created in M0.

| Collection | Planned fields and relationships |
| --- | --- |
| `users` | Name, normalized unique email, password hash, role (`admin` or `faculty`), active status, timestamps. |
| `fdps` | Title, provider, date range, mode, description, optional private certificate reference, faculty `User` ObjectId owner, timestamps. |
| `moocs` | Course title, platform, enrollment/completion dates, status, optional private certificate reference, faculty `User` ObjectId owner, timestamps. |
| `importlogs` | Importing admin `User` reference, source filename, row counts, outcome summary, timestamps; never store uploaded file contents or secrets. |
| `auditlogs` | Actor `User` reference, action, resource type and ID, timestamp, and minimized metadata. Avoid credentials and certificate contents. |

Use schema-level validation, ObjectId references, and indexes for normalized unique user email, faculty ownership/date queries, and audit/import chronology. Authorization must enforce ownership in the API query itself; a frontend role check is not an access control.

Certificates remain in private external storage. Persist only provider identifiers and safe metadata in the relevant FDP/MOOC record. Use short-lived authorized access rather than public certificate URLs.
