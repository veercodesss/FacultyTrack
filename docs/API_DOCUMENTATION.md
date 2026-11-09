# API documentation

All API routes use the `/api` prefix and JSON unless otherwise documented. M0 exposes only the liveness endpoint below; resource and authentication routes will be added in later milestones.

## `GET /api/health`

Returns HTTP 200 when the Express process can serve requests. This is a process liveness check and does not indicate database readiness.

```json
{
  "status": "ok",
  "service": "facultytrack-api"
}
```

Unknown routes return HTTP 404 with a stable `NOT_FOUND` error code. Unexpected request errors return a generic HTTP 500 response; details are logged server-side only.
