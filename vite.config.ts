import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import type { IncomingMessage } from 'node:http';

function readRequestBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer | string) => {
      chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function localApiPlugin(mode: string): Plugin {
  return {
    name: 'local-vercel-api',
    configureServer(server) {
      const env = loadEnv(mode, process.cwd(), '');
      for (const [key, value] of Object.entries(env)) {
        if (process.env[key] === undefined) {
          process.env[key] = value;
        }
      }

      server.middlewares.use(async (req, res, next) => {
        const urlPath = (req.url || '').split('?')[0];
        if (!urlPath.startsWith('/api/')) {
          next();
          return;
        }

        const routeName = urlPath.slice('/api/'.length).replace(/[^a-zA-Z0-9_-]/g, '');
        if (!routeName) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: 'API route not found' }));
          return;
        }

        try {
          const mod = await server.ssrLoadModule(`/api/${routeName}.ts`);
          const method = (req.method || 'GET').toUpperCase();
          const handler = mod[method] as ((request: Request) => Promise<Response>) | undefined;

          if (typeof handler !== 'function') {
            res.statusCode = 405;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: `Method ${method} not allowed` }));
            return;
          }

          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (Array.isArray(v)) {
              for (const item of v) headers.append(k, item);
            } else if (typeof v === 'string') {
              headers.set(k, v);
            }
          }

          const bodyBuffer =
            method === 'GET' || method === 'HEAD' ? undefined : await readRequestBody(req);
          const origin = `http://${req.headers.host || 'localhost:5173'}`;
          const webRequest = new Request(`${origin}${req.url || urlPath}`, {
            method,
            headers,
            body: bodyBuffer && bodyBuffer.length > 0 ? bodyBuffer : undefined,
          });

          const webResponse = await handler(webRequest);
          res.statusCode = webResponse.status;
          webResponse.headers.forEach((value, key) => {
            res.setHeader(key, value);
          });
          const text = await webResponse.text();
          res.end(text);
        } catch (err) {
          console.error(`[local-vercel-api] Error handling ${urlPath}:`, err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              error: err instanceof Error ? err.message : 'Local API execution error',
            })
          );
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), localApiPlugin(mode)],
  server: {
    port: 5173,
  },
}));
