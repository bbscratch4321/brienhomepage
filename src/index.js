// Delivers the contact form. The addresses are put together here so that
// they never appear whole in the public code or on the page.
const at = user => [user, 'brienbrown.com'].join('@');

const reply = (ok, status = 200) => Response.json({ ok }, { status });
const oneLine = s => s.replace(/[\r\n\t]+/g, ' ').trim();

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/contact') return env.ASSETS.fetch(request);
    if (request.method !== 'POST') return reply(false, 405);
    if (request.headers.get('Origin') !== url.origin) return reply(false, 403);
    if (Number(request.headers.get('Content-Length')) > 50000) return reply(false, 413);

    const visitor = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (!(await env.LIMIT.limit({ key: visitor })).success) return reply(false, 429);

    let form;
    try { form = await request.formData(); } catch { return reply(false, 400); }
    const field = k => { const v = form.get(k); return typeof v === 'string' ? v.trim() : ''; };

    // Hidden field: people never see it, so anything in it came from a bot.
    if (field('website')) return reply(true);

    const name = oneLine(field('name')), email = field('email'), message = field('message');
    if (!name || name.length > 100 || !message || message.length > 6000) return reply(false, 400);
    if (email.length > 200 || !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(email)) return reply(false, 400);

    try {
      await env.EMAIL.send({
        from: { email: at('website'), name: 'brienbrown.com' },
        to: at('brien'),
        replyTo: email,
        subject: `Website message from ${name}`,
        text: `Name: ${name}\nEmail: ${email}\n\n${message}\n`,
      });
      return reply(true);
    } catch (e) {
      console.error('Contact form email failed:', e.code || e.name, e.message);
      return reply(false, 502);
    }
  },
};
