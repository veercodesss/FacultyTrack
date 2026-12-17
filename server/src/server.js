import app from './app.js'
import { connectToDatabase, disconnectFromDatabase } from './config/database.js'
import { env } from './config/env.js'

async function startServer() {
  await connectToDatabase()

  const server = app.listen(env.port, () => {
    console.log(`FacultyTrack API listening on port ${env.port}`)
  })

  async function shutdown(signal) {
    console.log(`${signal} received; shutting down.`)
    server.close(async (error) => {
      if (error) {
        console.error('Failed to close the HTTP server:', error)
        process.exitCode = 1
      }

      try {
        await disconnectFromDatabase()
      } catch (disconnectError) {
        console.error('Failed to disconnect from MongoDB:', disconnectError)
        process.exitCode = 1
      }
    })
  }

  process.once('SIGINT', () => shutdown('SIGINT'))
  process.once('SIGTERM', () => shutdown('SIGTERM'))
}

startServer().catch((error) => {
  console.error('Failed to start FacultyTrack API:', error)
  process.exitCode = 1
})
