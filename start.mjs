import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { handleMcp, validQuery } from './mcp.mjs';
import { readTable, lookupAnswer } from './read-table.mjs';
import { createPracticeReview } from './review.mjs';
import { askChatbot } from './chatbot.mjs';

const review = createPracticeReview();
const reviewerCode = randomUUID();

const staticFiles = new Map([
  ['/', ['index.html','text/html; charset=utf-8']],
  ['/page.mjs', ['page.mjs','text/javascript; charset=utf-8']],
  ['/practice/index.html', ['practice/index.html', 'text/html; charset=utf-8']],
  ['/practice/app.mjs', ['practice/app.mjs', 'text/javascript; charset=utf-8']],
  ['/practice/evidence-files.mjs', ['practice/evidence-files.mjs', 'text/javascript; charset=utf-8']],
  ['/practice/runtime.mjs', ['practice/runtime.mjs', 'text/javascript; charset=utf-8']],
  ['/practice/style.css', ['practice/style.css', 'text/css; charset=utf-8']],
  ['/practice/chatbot.html', ['practice/chatbot.html', 'text/html; charset=utf-8']],
  ['/practice/chatbot-ui.mjs', ['practice/chatbot-ui.mjs', 'text/javascript; charset=utf-8']],
  ['/practice/review.html', ['practice/review.html', 'text/html; charset=utf-8']],
  ['/practice/review-ui.mjs', ['practice/review-ui.mjs', 'text/javascript; charset=utf-8']]
]);

const practicePagePolicy =
  "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; " +
  "img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

async function site(req) {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/chatbot' && req.method === 'POST') {
    if (req.headers.origin !== 'http://' + req.headers.host || !req.headers['content-type']?.startsWith('application/json')) {
      return new Response('Same-origin JSON required.', { status: 403 });
    }
    let body = '';
    for await (const chunk of req) {
      body += chunk;
      if (Buffer.byteLength(body) > 4096) return new Response('Request too large.', { status: 413 });
    }
    let input;
    try { input = JSON.parse(body); } catch { return new Response('Invalid JSON.', { status: 400 }); }
    const question = typeof input?.question === 'string' ? input.question.trim() : '';
    if (!question || question.length > 240 || !['practice', 'local-model', 'live'].includes(input?.mode)) {
      return new Response('Enter a question up to 240 characters and choose a mode.', { status: 400 });
    }
    const result = await askChatbot(question, input.mode);
    return Response.json(result, { status: result.status === 'unavailable' ? 503 : 200 });
  }
  if (url.pathname === '/api/practice-review' && req.method === 'GET') {
    const id = url.searchParams.get('proposal');
    return Response.json(id ? review.getProposal(id) : review.snapshot());
  }
  if (url.pathname === '/api/practice-review' && req.method === 'POST') {
    if (req.headers.origin !== 'http://' + req.headers.host || !req.headers['content-type']?.startsWith('application/json')) {
      return new Response('Same-origin JSON required.', { status: 403 });
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 4096) return new Response('Request too large.', { status: 413 });
      chunks.push(chunk);
    }
    let input;
    try { input = JSON.parse(Buffer.concat(chunks).toString()); } catch { return new Response('Invalid JSON.', { status: 400 }); }
    if (!input || typeof input !== 'object' || Array.isArray(input)) return new Response('Expected an object.', { status: 400 });
    const { operation, ...payload } = input;
    if (operation === 'propose') return Response.json(review.propose(payload));
    if (operation === 'decide') return Response.json(review.decide(payload, req.headers['x-reviewer-code'] === reviewerCode));
    return new Response('Unknown operation.', { status: 400 });
  }
  if (url.pathname === '/mcp' && req.method === 'POST') {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 32_768) return new Response('Request too large.', {status:413});
      chunks.push(chunk);
    }
    const request = new Request(url,{method:'POST', headers:req.headers, body:Buffer.concat(chunks)});
    return handleMcp(request, lookupAnswer);
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Read only.', {status:405});
  if (url.pathname === '/api/questions') return Response.json(await readTable());
  if (url.pathname === '/api/answers') {
    const q = url.searchParams.get('q');
    if (!validQuery(q)) return Response.json({message:'Supply a word of up to 80 characters.'},{status:400});
    return Response.json(await lookupAnswer(q));
  }
  const file = staticFiles.get(url.pathname);
  if (!file) return new Response('Page not found.', {status:404});
  const [filename, contentType] = file;
  const headers = { 'Content-Type': contentType };
  if (filename === 'practice/index.html' || filename === 'practice/review.html' || filename === 'practice/chatbot.html') {
    headers['Content-Security-Policy'] = practicePagePolicy;
  }
  return new Response(await readFile(new URL(filename, import.meta.url)), { headers });
}

const server = createServer(async (req, res) => {
  let reply;
  try { reply = await site(req); }
  catch (error) { reply = Response.json({message:error.message},{status:503}); }
  res.writeHead(reply.status, {...Object.fromEntries(reply.headers), 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff'});
  res.end(req.method === 'HEAD' ? undefined : Buffer.from(await reply.arrayBuffer()));
});

const port = Number(process.env.APP_PORT || 4866);
if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('Choose a valid app port.');
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? 'That preview port is in use. Reuse your running classroom preview or set APP_PORT to a free port.' : 'The classroom preview could not start.');
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => {
  const origin = 'http://127.0.0.1:' + server.address().port;
  console.log('First-day questions: ' + origin + '/');
  console.log('Local proposal review: ' + origin + '/practice/review.html');
  console.log('Private reviewer code for this run: ' + reviewerCode);
});
