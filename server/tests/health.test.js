import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import app from '../src/app.js'

let server
let healthUrl

before(async () => {
  server = app.listen(0)
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })

  const { port } = server.address()
  healthUrl = `http://127.0.0.1:${port}/api/health`
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  })
})

test('health endpoint reports API and MongoDB status', async () => {
  const response = await fetch(healthUrl)
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.status, 'ok')
  assert.equal(body.service, 'facultytrack-api')
  assert.equal(body.database, 'disconnected')
  assert.equal(body.storage, 'not-configured')
})

test('readiness endpoint rejects traffic until required services are configured', async () => {
  const response = await fetch(`${healthUrl}/ready`)
  const body = await response.json()

  assert.equal(response.status, 503)
  assert.equal(body.status, 'not-ready')
  assert.equal(body.database, 'disconnected')
  assert.equal(body.storage, 'not-configured')
})
