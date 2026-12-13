import { createServer } from 'node:http'
import { resolve } from 'node:path'
import sirv from 'sirv'

const port = Number(process.env.FRONTEND_PORT || 5173)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid frontend port')
const hosts = new Set(['pegawai.kodekita.id', 'localhost', '127.0.0.1'])
const assets = sirv(resolve('dist'), {
  single: true,
  dotfiles: false,
  ignores: [/\/\./],
  etag: true,
  maxAge: 0,
  setHeaders(response) {
    response.setHeader('Cache-Control', 'no-cache')
  },
})
const server = createServer((request, response) => {
  let host
  try { host = new URL(`http://${request.headers.host}`).hostname } catch { /* Invalid Host. */ }
  if (!hosts.has(host)) {
    response.writeHead(403).end('Forbidden')
    return
  }
  assets(request, response)
})
server.on('error', (error) => {
  console.error('Frontend server failed:', error.message)
  process.exitCode = 1
})
server.listen(port, '127.0.0.1', () => console.log(`Frontend ready at http://127.0.0.1:${port}`))
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => {
    server.close(() => process.exit(0))
    setTimeout(() => process.exit(1), 5000).unref()
  })
}
