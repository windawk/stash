import { handleApi } from '../../src/worker.js';

export async function onRequest(context) {
  const { request, env } = context;
  try {
    return await handleApi(request, env);
  } catch (err) {
    const status = err && err.status ? err.status : 500;
    const url = new URL(request.url);
    console.error(JSON.stringify({ event: 'api_error', path: url.pathname, method: request.method, status, message: err.message }));
    return new Response(JSON.stringify({ ok: false, error: err.message || '服务端异常' }), {
      status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      }
    });
  }
}
