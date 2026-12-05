// A stateless, read-only Site MCP endpoint. The caller supplies the app's own lookup.
const protocolVersion = '2026-07-28';
const serviceInfo = { name: 'app-answers', version: '1.0.0' };
const privateCatalog = { ttlMs: 0, cacheScope: 'private' };

export function validQuery(value) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 80;
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasOnly(value, keys) {
  return isObject(value) && Object.keys(value).length === keys.length &&
    keys.every(key => Object.hasOwn(value, key));
}

function validAnswer(reply) {
  return hasOnly(reply, ['matches', 'message']) && typeof reply.message === 'string' &&
    Array.isArray(reply.matches) && reply.matches.every(row =>
      hasOnly(row, ['question', 'answer']) &&
      typeof row.question === 'string' && row.question.trim() &&
      typeof row.answer === 'string' && row.answer.trim()) &&
    (reply.matches.length > 0 || reply.message.trim().length > 0);
}

const tool = {
  name: 'lookup_answer',
  description: 'Find a published answer in this app. Use a short keyword from the question or answer.',
  inputSchema: {
    type: 'object',
    properties: { query: { type: 'string', minLength: 1, maxLength: 80 } },
    required: ['query'],
    additionalProperties: false
  },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false }
};

const rpcResponse = (id, field, value) => Response.json(
  { jsonrpc: '2.0', id, [field]: value }, { headers: { 'Cache-Control': 'no-store' } }
);
const rpcError = (id, code, message) => rpcResponse(id, 'error', { code, message });

export async function handleMcp(request, lookup) {
  if (request.method !== 'POST') return new Response('Use POST.', { status: 405, headers: { Allow: 'POST' } });
  let call;
  try {
    call = await request.json();
  } catch {
    return rpcError(null, -32700, 'Invalid JSON.');
  }
  if (!isObject(call) || call.jsonrpc !== '2.0' || typeof call.method !== 'string') {
    return rpcError(null, -32600, 'Invalid request.');
  }
  if (call.method === 'notifications/initialized' && !Object.hasOwn(call, 'id')) {
    return new Response(null, { status: 202 });
  }
  const { id, method, params } = call;
  if (typeof id !== 'string' && !Number.isSafeInteger(id)) return rpcError(null, -32600, 'A request ID is required.');
  const modern = method === 'server/discover' ||
    request.headers.get('MCP-Protocol-Version') === protocolVersion ||
    params?._meta?.['io.modelcontextprotocol/protocolVersion'] === protocolVersion;
  const result = value => rpcResponse(id, 'result', modern ? {
    resultType: 'complete',
    _meta: { 'io.modelcontextprotocol/serverInfo': serviceInfo },
    ...value
  } : value);

  if (method === 'server/discover') {
    return result({ supportedVersions: [protocolVersion], capabilities: { tools: {} }, ...privateCatalog });
  }
  if (method === 'initialize') {
    return result({
      protocolVersion: '2025-11-25', capabilities: { tools: {} }, serverInfo: serviceInfo
    });
  }
  if (method === 'tools/list') return result({ tools: [tool], ...(modern ? privateCatalog : {}) });
  if (method === 'ping') return result({});
  if (method !== 'tools/call') return rpcError(id, -32601, 'Unknown method.');
  if (params?.name !== tool.name) return rpcError(id, -32602, 'Unknown tool.');
  if (!hasOnly(params.arguments, ['query']) || !validQuery(params.arguments.query)) {
    return rpcError(id, -32602, 'Send only query, with 1 to 80 characters of text.');
  }

  try {
    const reply = await lookup(params.arguments.query);
    if (!validAnswer(reply)) throw new Error('Incomplete answer');
    const text = reply.matches.length
      ? reply.matches.map(row => row.question + ' — ' + row.answer).join('\n')
      : reply.message;
    return result({ content: [{ type: 'text', text }], structuredContent: reply });
  } catch {
    return result({ isError: true, content: [{ type: 'text', text: 'The lookup is unavailable. Try again.' }] });
  }
}
