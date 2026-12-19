import { handleRequest } from './handler'

const port = Number(process.env.PORT ?? '8787')

const server = Bun.serve({
  port,
  fetch: (request) => handleRequest(request),
})

console.log(`ekesti-alias listening on http://localhost:${server.port}`)
