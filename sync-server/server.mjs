// Keeps one Automerge document, the book's annotations, and syncs it between
// the devices that hold the key. Adapted from Enai's sync server: the same
// repo, storage and WebSocket transport, with one shared key in place of
// accounts and one document in place of many.
import http from 'node:http'
import { createHash, timingSafeEqual } from 'node:crypto'
import { WebSocketServer } from 'ws'
import { Repo, parseAutomergeUrl } from '@automerge/automerge-repo'
import { WebSocketServerAdapter } from '@automerge/automerge-repo-network-websocket'
import { NodeFSStorageAdapter } from '@automerge/automerge-repo-storage-nodefs'

const PORT = Number(process.env.PORT || 3030)
const DATA_DIR = process.env.DATA_DIR || './data'
const { SYNC_KEY, DOCUMENT } = process.env
// Below Fly Proxy's 60-second idle timeout.
const KEEP_ALIVE_MS = 25_000
// A whole book's annotations are a few hundred kilobytes at most.
const MAX_MESSAGE_BYTES = 16 * 1024 * 1024
// The close code the reader takes to mean its key is not known here.
const REFUSED = 4401

if (!SYNC_KEY || SYNC_KEY.length < 32) throw new Error('SYNC_KEY must be set to a secret of 32 characters or more')
if (!DOCUMENT) throw new Error('DOCUMENT must be set to the annotations document, as automerge:…')
const { documentId } = parseAutomergeUrl(DOCUMENT)

const digest = value => createHash('sha256').update(value).digest()
const expected = digest(SYNC_KEY)
const authorized = key => typeof key === 'string' && timingSafeEqual(digest(key), expected)

const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES })
const repo = new Repo({
  network: [new WebSocketServerAdapter(wss, KEEP_ALIVE_MS)],
  storage: new NodeFSStorageAdapter(DATA_DIR),
  // Answer for the annotations document alone, and only when a device asks:
  // a message about any other document is refused before it is read or stored.
  shareConfig: {
    announce: async () => false,
    access: async (_peer, id) => id === documentId,
  },
})

const server = http.createServer((request, response) => {
  response.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive')
  if (request.method === 'GET' && request.url === '/health') {
    response.writeHead(200, { 'Content-Type': 'application/json' })
    response.end(JSON.stringify({ status: 'ok', uptime: Math.floor(process.uptime()), connections: wss.clients.size }))
  } else if (request.method === 'GET' && request.url === '/robots.txt') {
    response.writeHead(200, { 'Content-Type': 'text/plain' })
    response.end('User-agent: *\nDisallow: /\n')
  } else {
    response.writeHead(404).end()
  }
})

// Browsers cannot set headers on a WebSocket, so the key arrives in the URL.
// Nor can they read a refused handshake, so a device without the key gets a
// socket that closes at once with the reason, and stops asking.
server.on('upgrade', (request, socket, head) => {
  const key = new URL(request.url || '/', 'http://localhost').searchParams.get('key')
  wss.handleUpgrade(request, socket, head, ws => {
    if (authorized(key)) return wss.emit('connection', ws, request)
    console.log('[sync] Refused a connection without the key')
    ws.on('error', () => {})
    ws.close(REFUSED, 'Unknown key')
    setTimeout(() => ws.terminate(), 2000).unref()
  })
})

wss.on('connection', socket => {
  console.log(`[sync] Device connected (${wss.clients.size} open)`)
  socket.on('close', () => console.log(`[sync] Device disconnected (${wss.clients.size} open)`))
  socket.on('error', error => console.error('[sync] Socket error:', error.message))
})

let stopping = false
async function shutdown() {
  if (stopping) return
  stopping = true
  console.log('[sync] Shutting down')
  setTimeout(() => process.exit(1), 4000).unref()
  server.close()
  // Closes every socket and writes what storage has not yet saved.
  await repo.shutdown()
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
process.on('unhandledRejection', reason => console.error('[sync] Unhandled rejection:', reason))

server.listen(PORT, () => console.log(`[sync] Listening on ${PORT}, storing in ${DATA_DIR}`))
