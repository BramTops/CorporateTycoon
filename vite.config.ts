import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** `npm run dev` also serves /api/room, with rooms in memory. On Vercel api/room.ts uses Redis. */
const devRooms: Plugin = {
  name: 'dev-rooms',
  configureServer(server) {
    let store: unknown;
    server.middlewares.use('/api/room', async (req, res) => {
      const { handle, memoryStore } = await server.ssrLoadModule('/api/room.ts');
      store ??= memoryStore();
      const chunks: Buffer[] = []; for await (const c of req) chunks.push(c);
      const r: Response = await handle(new Request('http://dev/api/room', { method: 'POST', body: Buffer.concat(chunks) }), store);
      res.statusCode = r.status; res.setHeader('Content-Type', 'application/json'); res.end(await r.text());
    });
  },
};
export default defineConfig({
  plugins: [react(), devRooms],
  // Thousands of generated terrain tiles: watching them delays the first page load by seconds
  server: { watch: { ignored: ['**/data-raw/**', '**/public/data/world/**'] } },
});
