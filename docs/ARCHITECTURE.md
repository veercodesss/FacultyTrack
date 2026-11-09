# Architecture

FacultyTrack is a JavaScript monorepo with a React/Vite SPA in `client/` and an Express REST API in `server/`. The frontend calls the API through Axios. During local development Vite proxies `/api` to the API server; production deployments configure the client API URL and the backend CORS allowlist explicitly.

The API is a modular monolith. Planned server modules separate configuration, Mongoose models, controllers, routes, middleware, services, validators, and utilities. The root npm workspace provides a single development command for both applications.

## Runtime boundaries

- Client: React, React Router, Tailwind CSS v4, Axios, and Lucide React.
- API: Node.js ES modules, Express, Mongoose, and Zod.
- Database: MongoDB Atlas when M1 is implemented; M0 health checks do not require a database.
- Certificates: private external object storage; certificate files are not stored in MongoDB.

## Deployment target

The planned deployment is a Vercel frontend, Render API, and MongoDB Atlas database. Configure exact production origins and secrets only in deployment environment settings. Public deployment and paid service setup require separate approval.
