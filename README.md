# FacultyTrack

FacultyTrack is a faculty development and MOOC management system for HODs/admins and faculty.

## Local setup

Requirements: Node.js 20.19+ (Node.js 24 LTS recommended) and npm.

1. Copy `server/.env.example` to `server/.env`.
2. Set `JWT_SECRET` to a unique random value of at least 32 characters. For example, run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` and put the result in `server/.env`.
3. Set `MONGODB_URI` to your MongoDB Atlas connection string to enable database-backed authentication. The API can start without it for frontend/API shell development, but database-backed endpoints return HTTP 503.
4. Keep all real credentials in local `.env` files. Never commit them.
5. From the repository root, run `npm install`.
6. Run `npm run dev` to start the Vite client and Express API together.
7. Open <http://localhost:5173>. The page displays the API connection and sign-in state.
8. Verify the API directly at <http://localhost:5000/api/health>.

The client uses a Vite development proxy for `/api` requests. Set `VITE_API_URL` in `client/.env` to the deployed backend API base URL (including `/api`) when configuring a non-local environment. Set `CLIENT_ORIGINS` on the server to the exact comma-separated frontend origins allowed to call the API.

The health endpoint returns HTTP 200 with the API status and current MongoDB connection state. When `MONGODB_URI` is configured, the server connects to MongoDB before accepting requests and reports startup connection failures explicitly. Real account, authentication, and department operations require a connected database.

## Day 1 foundation

The backend includes Mongoose models for users, departments, FDP records, achievement records, faculty/student MOOC records, and audit logs. FDP, achievement and MOOC certificate fields store Cloudinary URL and metadata only; raw file bytes are not persisted in MongoDB.

Cloudinary stores uploaded certificates and supporting documents; MongoDB stores their Cloudinary metadata, not file bytes. Configure `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` to enable uploads. FDP and achievement endpoints accept PDF files up to 10 MB and validate both the declared MIME type and PDF file signature. Documents use authenticated Cloudinary delivery and the API returns short-lived download URLs only after checking record access.

## Initial administrator

The first administrator is created through a one-time CLI bootstrap; there is no public registration or setup endpoint.

1. Configure `MONGODB_URI`, then temporarily set `INITIAL_ADMIN_EMAIL=admin@facultytrack.com` and a unique `INITIAL_ADMIN_PASSWORD` (12–72 characters) in `server/.env`.
2. Run `npm run bootstrap:admin --workspace @facultytrack/server`.
3. Remove the `INITIAL_ADMIN_*` values from `server/.env`, then start the application and sign in at <http://localhost:5173/login>.
4. The bootstrap creates or reuses the active Computer Science and Engineering department. Create FACULTY and HOD accounts from the admin dashboard and assign them to that department.

Authentication uses an HttpOnly session cookie. The backend reloads the account and role from MongoDB on every authenticated request; client-supplied roles or department IDs never grant access. HOD user listings are constrained to the HOD's assigned department.
State-changing requests that include the session cookie must include an allowed `Origin`; missing or untrusted origins are rejected. Cookies are HttpOnly and Secure in production, and every account activation, deactivation, or password reset invalidates existing sessions.

## M2 API endpoints

| Method | Endpoint | Access |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Public, rate-limited |
| `POST` | `/api/auth/logout` | Public |
| `GET` | `/api/auth/me` | Signed-in user |
| `PATCH` | `/api/auth/me` | Signed-in user; update own profile or change password |
| `GET` | `/api/users` | ADMIN: all users; HOD: faculty in own department |
| `POST` | `/api/users` | ADMIN: create FACULTY or HOD |
| `PATCH` | `/api/users/:userId` | ADMIN: edit account, reset password, activate/deactivate |
| `DELETE` | `/api/users/:userId` | ADMIN: deactivate account |
| `GET` | `/api/departments` | ADMIN |
| `GET` | `/api/departments/options` | Signed-in roles; active department names and codes for contribution forms |
| `POST` | `/api/departments` | ADMIN |
| `PATCH` | `/api/departments/:departmentId` | ADMIN |

## FDP and achievement modules

FDP and achievement records are scoped to a faculty member and the department assigned to that faculty account. FACULTY can manage their own records; HOD access is restricted to their department; ADMIN access is institution-wide. The backend derives ownership and department values from the authenticated account (or the selected active faculty account for ADMIN-created records).

| Method | Endpoint | Access |
| --- | --- | --- |
| `GET` | `/api/fdps` | All roles; own, departmental, or institution-wide results |
| `POST` | `/api/fdps` | FACULTY creates own record; ADMIN creates for an active faculty member |
| `GET` | `/api/fdps/:fdpId` | Authorized record owner, HOD in its department, or ADMIN |
| `PATCH` | `/api/fdps/:fdpId` | Same record access as GET |
| `DELETE` | `/api/fdps/:fdpId` | Same record access as GET |
| `GET` | `/api/fdps/:fdpId/certificate` | Authorized record owner, HOD in its department, or ADMIN |
| `GET` | `/api/achievements` | All roles; own, departmental, or institution-wide results |
| `GET` | `/api/achievements/summary` | All roles; database-backed totals, category counts, recent records and faculty overview |
| `POST` | `/api/achievements` | FACULTY creates own record; ADMIN creates for an active faculty member |
| `GET` | `/api/achievements/:achievementId` | Authorized record owner, HOD in its department, or ADMIN |
| `PATCH` | `/api/achievements/:achievementId` | Same record access as GET |
| `DELETE` | `/api/achievements/:achievementId` | Same record access as GET |
| `GET` | `/api/achievements/:achievementId/document` | Authorized record owner, HOD in its department, or ADMIN |

List endpoints support `q`, `page`, and `limit`. FDP lists also support `programmeType`, `facultyId`, `departmentId` (ADMIN), `startDateFrom`, and `startDateTo`. Achievement lists support `category`, `facultyId`, `departmentId` (ADMIN), `dateFrom`, and `dateTo`. Achievement categories are `RESOURCE_PERSON`, `REVIEWER`, `BOS`, `BOE`, `AWARDS_AND_RECOGNITION`, `PUBLICATIONS`, `PATENTS`, `FDP_RESOURCE_CONTRIBUTIONS`, and `OTHER_ACHIEVEMENTS`. Create/update forms use `multipart/form-data` when attaching a PDF; achievement category details are provided as a JSON `categoryDetails` field.

## MOOC, dashboards, and reports

MOOC records share `/api/moocs` and have independent `FACULTY` and `STUDENT` types. Student records include a student-department reference and are associated with the authenticated submitting faculty member and that faculty member's department. Only FACULTY may submit student records; HOD can manage records in their department, and ADMIN can manage institution-wide records. ADMIN can create faculty MOOC records on behalf of an active faculty member.

| Method | Endpoint | Access |
| --- | --- | --- |
| `GET` | `/api/moocs?type=FACULTY` | All roles; scoped faculty MOOC records |
| `GET` | `/api/moocs?type=STUDENT` | All roles; scoped student MOOC records |
| `POST` | `/api/moocs` | FACULTY creates own records; ADMIN creates faculty MOOC for an active faculty member |
| `GET` | `/api/moocs/:moocId` | Record owner, HOD in its department, or ADMIN |
| `PATCH` | `/api/moocs/:moocId` | Same record access as GET |
| `DELETE` | `/api/moocs/:moocId` | Same record access as GET |
| `GET` | `/api/moocs/:moocId/certificate` | Authorized record owner, HOD, or ADMIN |
| `GET` | `/api/moocs/summary` | Role-scoped Faculty/Student MOOC totals and recent records |
| `GET` | `/api/dashboard` | Role-specific database-backed dashboard totals and recent contributions |
| `GET` | `/api/reports?type=FDP` | Scoped FDP report |
| `GET` | `/api/reports?type=ACHIEVEMENT` | Scoped achievement report |
| `GET` | `/api/reports?type=FACULTY_MOOC` | Scoped faculty MOOC report |
| `GET` | `/api/reports?type=STUDENT_MOOC` | Scoped student MOOC report |
| `GET` | `/api/reports?type=COMBINED` | Scoped combined contribution report |

MOOC lists support type, platform, course, completion-date, faculty, and department filters. Student MOOC lists additionally support student name, USN, semester, and student department. Reports accept role-scoped faculty/department filters, dates, and module-specific filters. Reports are currently rendered in the app; PDF and Excel exports have not been added.

Run the backend tests with `npm test`; run the client checks with `npm run lint` and `npm run build`.

Useful commands:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start client and API together |
| `npm run dev:client` | Start only the client |
| `npm run dev:server` | Start only the API |
| `npm start --workspace @facultytrack/server` | Start the API without watch mode |
| `npm run bootstrap:admin --workspace @facultytrack/server` | Create the first administrator from local environment variables |
| `npm run build` | Build the client for production |
| `npm run lint` | Lint client source |
| `npm test` | Run backend tests |

## Milestones

- M0: Project structure, development tooling, API health endpoint, and setup documentation.
- M1: MongoDB connection lifecycle and backend foundation.
- M2: Authentication and role-based authorization.
- M3: FDP records and private PDF certificate handling.
- M4: Nine-category achievements, scoped CRUD, and achievement summaries.
- M5: Faculty and student MOOC records, scoped CRUD, search, filters, and private PDF handling.
- M6: Role-specific dashboards, contribution reports, integrated navigation, and access review.
- M7: Frontend and API deployed; database-backed production verification is pending.

## Production deployment

The repository includes a Vercel configuration for the client and a Render Blueprint for the API. The current deployments are:

- Frontend: https://facultytrack-nine.vercel.app
- API: https://facultytrack-api-wt2z.onrender.com

These configuration files support deployment; they do not create provider projects or configure third-party credentials.

### Vercel client

1. Import this repository into Vercel and use the repository root as the project root.
2. Set `VITE_API_URL` to the Render API base URL ending in `/api` (for example, `https://<render-service>.onrender.com/api`).
3. Deploy. The Vercel configuration builds the client workspace and serves the React routes through the SPA fallback.

### Render API

1. Create a Blueprint deployment from this repository and review the service plan and costs before deploying.
2. Add the required values for `MONGODB_URI`, `CLIENT_ORIGINS`, and all three Cloudinary variables when prompted. Set `CLIENT_ORIGINS` to the exact Vercel origin, including `https://` and without a trailing slash. Do not paste credentials into source files or commit them.
3. Keep the generated `JWT_SECRET`; Render supplies `PORT`.
4. In MongoDB Atlas, allow connections from the Render service's outbound IP addresses (or use an appropriately secured network access policy), create a production database user, and use its URI as `MONGODB_URI`.
5. After setting the production environment variables, verify dependencies from the Render Shell with `npm run verify:production --workspace @facultytrack/server`. This checks the database connection and Cloudinary API. The Render health check at `/api/health/ready` returns success only when MongoDB is connected and Cloudinary is configured.
6. After Atlas is connected, temporarily set `INITIAL_ADMIN_EMAIL=admin@facultytrack.com` and a unique `INITIAL_ADMIN_PASSWORD` (12–72 characters) in Render. Run `npm run bootstrap:admin --workspace @facultytrack/server` in the Render Shell, then remove both variables. The command refuses to run if an administrator or account with that email already exists, hashes the password, creates or reuses the active Computer Science and Engineering department, and leaves the administrator institution-wide.
7. Sign in as the administrator and create the HOD and faculty accounts from the admin dashboard. Assign both to Computer Science and Engineering, use a unique temporary password for each, and deliver it through an approved private channel. The administrator can rotate a password from the account list.

### Production verification and status

The ordinary `/api/health` endpoint is a liveness check; `/api/health/ready` is the readiness check. The readiness check confirms database connection and that Cloudinary credentials are configured. Run the dependency verification command to confirm Cloudinary connectivity as well.

The deployed API's `/api/health` endpoint returns HTTP 200, but reports MongoDB as disconnected and Cloudinary as not configured. `/api/health/ready` currently returns HTTP 503. The production `VITE_API_URL` points to the Render API and its Vercel redeployment is ready, but authentication, database-backed records, uploads, role isolation, and end-to-end flows have not been verified in production. Configure `MONGODB_URI` and all three Cloudinary variables in Render, allow the Render service to connect through Atlas Network Access, and run the dependency verification command before treating the service as production-ready. Never send credentials through chat or commit them.

The authentication cookie is `Secure`, `HttpOnly`, and `SameSite=None` in production, and state-changing requests require a trusted `Origin`. Configure CORS with only the exact deployed frontend origin. Because Vercel and Render default domains are cross-site, browser third-party-cookie restrictions may prevent sessions in some environments; using custom frontend and API hostnames under the same registrable domain is recommended.

The Render Free instance can spin down when idle, delaying requests during wake-up. No production test accounts or end-to-end production tests are claimed as complete. PDF and Excel report exports are also not implemented.
