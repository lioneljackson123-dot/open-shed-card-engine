import { readFile } from 'node:fs/promises';

const localConfig = new URL('./connection.local.json', import.meta.url);

function isPublicKey(value) {
  if (typeof value !== 'string') return false;
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(value)) return true;
  const parts = value.split('.');
  if (parts.length !== 3) return false;
  try {
    return JSON.parse(Buffer.from(parts[1], 'base64url')).role === 'anon';
  } catch {
    return false;
  }
}

async function connection() {
  let projectUrl = process.env.SUPABASE_URL;
  let publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!projectUrl && !publishableKey) {
    try {
      ({ projectUrl, publishableKey } = JSON.parse(await readFile(localConfig, 'utf8')));
    } catch (error) {
      if (error.code === 'ENOENT') throw Error('Connect the classroom Supabase project before loading questions.');
      throw Error('Check the format of connection.local.json.');
    }
  }
  if (!isPublicKey(publishableKey)) throw Error('Connect with the classroom project’s publishable key.');
  let url;
  try { url = new URL(projectUrl); } catch { throw Error('Check the classroom project URL.'); }
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(loopback && url.protocol === 'http:')) ||
      url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw Error('Use the project URL shown in the Supabase Connect dialog.');
  }
  return { origin: url.origin, publishableKey };
}

export async function readTable() {
  const { origin, publishableKey } = await connection();
  const endpoint = new URL('/rest/v1/session6_questions', origin);
  endpoint.search = new URLSearchParams({ select: 'id,question,answer', order: 'id.asc', limit: '101' });
  let response;
  try {
    response = await fetch(endpoint, {
      method: 'GET',
      headers: { apikey: publishableKey, Accept: 'application/json' },
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(9000)
    });
  } catch {
    throw Error('The website could not reach Supabase. Check the connection and refresh.');
  }
  if (!response.ok) {
    if ([401,403].includes(response.status)) throw Error('Supabase refused the read. Check the project, publishable key and table’s read access.');
    if (response.status === 404) throw Error('Supabase could not find session6_questions. Check the project and prepare the classroom table.');
    throw Error('Supabase could not read the classroom table. Check its Data API and refresh.');
  }
  let rows;
  try { rows = await response.json(); } catch { throw Error('The classroom table returned unreadable data.'); }
  if (!Array.isArray(rows) || !rows.every(row => row && ['id','question','answer'].every(k => typeof row[k] === 'string' && row[k].trim()))) {
    throw Error('Check the id, question and answer columns in the classroom table.');
  }
  if (rows.length > 100) throw Error('This practice reader supports up to 100 rows. Use a small classroom table.');
  return rows.map(({id,question,answer}) => ({id,question,answer}));
}

export async function lookupAnswer(query) {
  const word = query.trim().toLowerCase();
  const rows = await readTable();
  const matches = rows.filter(row => row.question.toLowerCase().includes(word) || row.answer.toLowerCase().includes(word))
    .map(({question,answer}) => ({question,answer}));
  return { matches, message: matches.length ? '' : 'No matching answer. Ask your team.' };
}
