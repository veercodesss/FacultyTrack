# FacultyTrack

FacultyTrack is a faculty development and MOOC management system for HODs/admins and faculty.

## M0 development setup

Requirements: Node.js 20.19+ (Node.js 24 LTS recommended) and npm.

1. Copy `server/.env.example` to `server/.env`. No database or production credentials are needed to run M0.
2. From the repository root, run `npm install`.
3. Run `npm run dev` to start the Vite client and Express API together.
4. Open <http://localhost:5173>. The page displays the API connection status.
5. Verify the API directly at <http://localhost:5000/api/health>.

The client uses a Vite development proxy for `/api` requests. Set `VITE_API_URL` in `client/.env` to the deployed API base URL, including `/api`, when configuring a non-local environment. Set `CLIENT_ORIGINS` on the server to the exact comma-separated frontend origins allowed to call the API.

Useful commands:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start client and API together |
| `npm run dev:client` | Start only the client |
| `npm run dev:server` | Start only the API |
| `npm run build` | Build the client for production |
| `npm run lint` | Lint client source |

## Milestones

- M0: Project structure, development tooling, API health endpoint, and setup documentation.
- M1: MongoDB connection, schemas, and backend foundation.
- M2: Authentication and role-based authorization.
- M3-M5: FDP/MOOC workflows, frontend features, reporting, testing, and deployment.

Business features and database connectivity have intentionally not been added in M0.
