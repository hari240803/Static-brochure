/**
 * @fileoverview brightpath-contact -- the Brightpath Studio contact-form endpoint.
 *
 * Its only job in testing: prove, from the server side, whether a form was really submitted.
 * A test that drives the site can then confirm on the server whether a send really happened.
 *
 * Endpoints
 *   POST /contact          Form post (application/x-www-form-urlencoded). Valid -> stored, 303 to
 *                          SITE_URL/thanks.html. Invalid -> 400 HTML page. Honeypot filled -> 303,
 *                          nothing stored.
 *   GET  /log?key=LOG_KEY  JSON list of stored submissions, newest first (max 100).
 *   GET  /health           "ok"
 *
 * Bindings / vars
 *   SUBMISSIONS  KV namespace
 *   SITE_URL     Base URL of the static site, no trailing slash (var)
 *   LOG_KEY      Secret for /log (secret in production, --var locally)
 */

const MAX_BODY_BYTES = 16 * 1024;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BUDGETS = ['under-5k', '5k-15k', '15k-40k', 'over-40k'];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/health') return new Response('ok');

    if (url.pathname === '/contact' && request.method === 'POST') {
      return handleContact(request, env);
    }

    if (url.pathname === '/log' && request.method === 'GET') {
      return handleLog(url, env);
    }

    return new Response('Not found', { status: 404 });
  }
};

/**
 * Validate and store one contact-form submission.
 * @param {Request} request
 * @param {{SUBMISSIONS: KVNamespace, SITE_URL: string}} env
 * @returns {Promise<Response>} 303 to the thanks page, or 400 / 413 / 415 HTML
 */
async function handleContact(request, env) {
  const type = request.headers.get('content-type') || '';
  if (!type.startsWith('application/x-www-form-urlencoded')) {
    return page(415, 'Unsupported form', 'This endpoint accepts a standard HTML form post only.', env);
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) {
    return page(413, 'Message too long', 'Please shorten your message and try again.', env);
  }

  const form = new URLSearchParams(raw);
  const field = (name) => (form.get(name) || '').trim();

  // Spam trap: real visitors never see the "website" field.
  if (field('website') !== '') return redirect(env);

  const errors = [];
  if (!field('name')) errors.push('Enter your name');
  if (!EMAIL.test(field('email'))) errors.push('Enter a valid email address');
  if (!BUDGETS.includes(field('budget'))) errors.push('Choose a budget range');
  if (field('message').length < 20) errors.push('Tell us about your project in at least 20 characters');
  if (field('consent') !== 'yes') errors.push('Agree that we may store your details');

  if (errors.length) {
    return page(400, 'Please check your message', errors.join('. ') + '.', env);
  }

  const receivedAt = new Date().toISOString();
  const record = {
    receivedAt,
    name: field('name'),
    email: field('email'),
    company: field('company'),
    budget: field('budget'),
    message: field('message'),
    userAgent: request.headers.get('user-agent') || '',
    referer: request.headers.get('referer') || ''
  };
  // Key sorts newest-last; /log reverses. Random suffix avoids collisions within one millisecond.
  const key = `sub:${receivedAt}:${crypto.randomUUID()}`;
  await env.SUBMISSIONS.put(key, JSON.stringify(record));

  return redirect(env);
}

/**
 * List stored submissions when the key matches.
 * @param {URL} url
 * @param {{SUBMISSIONS: KVNamespace, LOG_KEY?: string}} env
 * @returns {Promise<Response>} 200 JSON {count, submissions}, or 401
 */
async function handleLog(url, env) {
  if (!env.LOG_KEY || url.searchParams.get('key') !== env.LOG_KEY) {
    return new Response('Unauthorized', { status: 401 });
  }
  const listed = await env.SUBMISSIONS.list({ prefix: 'sub:', limit: 1000 });
  const keys = listed.keys.map((k) => k.name).sort().reverse().slice(0, 100);
  const submissions = [];
  for (const name of keys) {
    const value = await env.SUBMISSIONS.get(name);
    if (value) submissions.push(JSON.parse(value));
  }
  return Response.json({ count: listed.keys.length, submissions }, {
    headers: { 'cache-control': 'no-store' }
  });
}

function redirect(env) {
  return Response.redirect(`${env.SITE_URL}/thanks.html`, 303);
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function page(status, title, message, env) {
  const back = `${env.SITE_URL}/contact.html`;
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)} | Brightpath Studio</title>
<style>body{font-family:system-ui,sans-serif;color:#1d2433;max-width:640px;margin:80px auto;padding:0 20px;line-height:1.55}a{color:#1f5fd1}</style>
</head><body><main><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p>
<p><a href="${escapeHtml(back)}">Back to the contact form</a></p></main></body></html>`;
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8' } });
}
