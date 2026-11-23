import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const dataFile = resolve(dirname(fileURLToPath(import.meta.url)), 'data', 'card-tracking.json')
const emptyTracking = { version: 1, legends: {} }
let writeQueue = Promise.resolve()

function isTrackingFile(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || value.version !== 1 || !value.legends || typeof value.legends !== 'object'
    || Array.isArray(value.legends)) return false

  return Object.values(value.legends).every((cards) =>
    cards && typeof cards === 'object' && !Array.isArray(cards)
    && Object.values(cards).every((record) =>
      record && typeof record === 'object' && !Array.isArray(record)
      && Number.isInteger(record.hidden) && record.hidden >= 0
      && Number.isInteger(record.reactions) && record.reactions >= 0
      && typeof record.favorite === 'boolean',
    ),
  )
}

function trackingApi() {
  const middleware = (request, response, next) => {
    const pathname = new URL(request.url ?? '/', 'http://localhost').pathname
    if (pathname !== '/api/tracking') {
      next()
      return
    }

    response.setHeader('Cache-Control', 'no-store')
    response.setHeader('Content-Type', 'application/json; charset=utf-8')

    if (request.method === 'GET') {
      void (async () => {
        await writeQueue
        let contents
        try {
          contents = await readFile(dataFile, 'utf8')
        } catch (error) {
          if (error?.code !== 'ENOENT') throw error
          contents = JSON.stringify(emptyTracking)
        }
        response.statusCode = 200
        response.end(contents)
      })().catch((error) => {
        console.error('Could not read the local card-tracking file.', error)
        response.statusCode = 500
        response.end(JSON.stringify({ error: 'Could not read local tracking data.' }))
      })
      return
    }

    if (request.method !== 'PUT') {
      response.setHeader('Allow', 'GET, PUT')
      response.statusCode = 405
      response.end(JSON.stringify({ error: 'Method not allowed.' }))
      return
    }

    void (async () => {
      const chunks = []
      let size = 0
      for await (const chunk of request) {
        size += chunk.length
        if (size > 1024 * 1024) {
          response.statusCode = 413
          response.end(JSON.stringify({ error: 'Tracking data exceeds the 1 MB limit.' }))
          return
        }
        chunks.push(chunk)
      }

      let tracking
      try {
        tracking = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      } catch {
        response.statusCode = 400
        response.end(JSON.stringify({ error: 'Request body must be valid JSON.' }))
        return
      }

      if (!isTrackingFile(tracking)) {
        response.statusCode = 400
        response.end(JSON.stringify({ error: 'Tracking data has an invalid format.' }))
        return
      }

      const contents = `${JSON.stringify(tracking, null, 2)}\n`
      const write = writeQueue.then(async () => {
        await mkdir(dirname(dataFile), { recursive: true })
        const temporaryFile = `${dataFile}.${randomUUID()}.tmp`
        await writeFile(temporaryFile, contents, 'utf8')
        await rename(temporaryFile, dataFile)
      })
      writeQueue = write.then(() => undefined, () => undefined)
      await write
      response.statusCode = 200
      response.end(JSON.stringify({ saved: true }))
    })().catch((error) => {
      console.error('Could not save the local card-tracking file.', error)
      response.statusCode = 500
      response.end(JSON.stringify({ error: 'Could not save local tracking data.' }))
    })
  }

  return {
    name: 'local-card-tracking-file',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

export default defineConfig({
  plugins: [trackingApi()],
})
