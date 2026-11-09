# Security baseline and setup

## M0 controls

- Helmet sets standard HTTP security headers.
- CORS allows only origins listed in `CLIENT_ORIGINS`; credentials are enabled for future HttpOnly-cookie authentication.
- A global rate limit and JSON request-size limit apply to API requests.
- Environment configuration used by the server is parsed with Zod; invalid values stop startup.
- Errors use a centralized handler and do not return exception details to clients.
- `.env` files are ignored by Git; commit only `.env.example` templates.

## Planned controls

- Hash passwords with bcrypt. Sign authentication tokens server-side and deliver them only in appropriately `HttpOnly`, `Secure` (outside local HTTP development), and `SameSite` cookies.
- Validate request bodies, parameters, and query values with Zod; use allowlisted query options rather than arbitrary client-provided MongoDB operators.
- Enforce role checks and faculty ownership in backend middleware/service queries.
- Protect cookie-authenticated state-changing requests against CSRF (for example, a vetted double-submit token pattern with strict origin checks).
- Store certificates in private Cloudinary storage, authorize access per faculty record, and avoid public asset URLs.
- Minimize audit metadata and never log credentials, tokens, certificate content, or secret configuration.

## Credentials and external services

M0 does not require Atlas, Cloudinary, JWT, or production credentials. When M1/M2/M4 are approved, provide:

1. `MONGODB_URI`: the Atlas database user connection string, with a least-privilege database user and network access restricted to the required application environment.
2. `JWT_SECRET`: a newly generated high-entropy secret stored only in local ignored environment files or deployment secret settings.
3. Cloudinary cloud name, API key, and API secret only after private storage configuration is approved.
4. Exact local/deployed frontend origin values in `CLIENT_ORIGINS`; never use a wildcard with credentialed CORS.

Do not paste production secrets into source files, commits, logs, or chat. Public deployment and paid service/account setup are outside M0 and require explicit approval.
