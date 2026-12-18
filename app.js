// The agree page. Email links from Next Play open it with "#agree=<token>" or "#cancel=<token>".
// The part after "#" never reaches any server, including GitHub's. This page posts the token to
// Next Play's `consent` server function (next-play repo: supabase/functions/consent), which checks
// it and records the parent's answer. Opening the page does nothing by itself: the parent has to
// tap the button, so email security scanners that open links can't agree or cancel by accident.
//
// Nothing secret lives here. The function address is public, and every route checks its caller.

export const FUNCTION_URL = 'https://ngbqcjmssvcpazfanqew.supabase.co/functions/v1/consent';

/** Reads "#agree=<token>" or "#cancel=<token>". Anything else is null. */
export function parseHash(hash) {
  const m = /^#(agree|cancel)=([A-Za-z0-9_-]{43})$/.exec(hash || '');
  return m ? { mode: m[1], token: m[2] } : null;
}

/** A short message for a failed request: the server's own words, or a general one. */
export async function errorMessage(res) {
  try {
    const body = await res.json();
    if (body && typeof body.error === 'string') return body.error;
  } catch {
    // Not JSON.
  }
  return 'Something went wrong. Try again in a minute, or email coaching@nextplaybaseball.com.';
}

// ---- Page ----------------------------------------------------------------------------------------

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else node.setAttribute(k, v);
  }
  for (const c of children) node.append(c);
  return node;
}

function show(...nodes) {
  const page = document.getElementById('page');
  page.replaceChildren(...nodes);
  window.scrollTo(0, 0);
}

/**
 * The notice for this link. Asks with the token first, so a parent agreeing again after the notice
 * changed sees what's new (`changes`); falls back to the plain notice if that doesn't work.
 */
export async function loadNotice(token, fetcher = fetch) {
  try {
    const res = await fetcher(`${FUNCTION_URL}/notice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    if (res.ok) return await res.json();
  } catch {
    // Try the plain notice below.
  }
  const res = await fetcher(`${FUNCTION_URL}/notice`);
  if (!res.ok) throw new Error(String(res.status));
  return await res.json();
}

/** What changed since the parent last agreed, or null for a first-time parent. */
export function changesOf(notice) {
  return Array.isArray(notice?.changes) && notice.changes.length > 0 ? notice.changes : null;
}

async function post(route, token) {
  return fetch(`${FUNCTION_URL}/${route}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });
}

function noticeNodes(notice, withTitle = true) {
  const nodes = withTitle ? [el('h1', {}, notice.title), el('p', {}, notice.intro)] : [el('p', {}, notice.intro)];
  for (const s of notice.sections) {
    const list = el('ul');
    for (const item of s.items) list.append(el('li', {}, item));
    nodes.push(el('div', { class: 'card' }, el('h2', {}, s.heading), list));
  }
  nodes.push(
    el('p', {}, 'The full privacy policy is at ', el('a', { href: notice.policyUrl }, notice.policyUrl), '.'),
  );
  return nodes;
}

async function agreePage(token) {
  let notice;
  try {
    notice = await loadNotice(token);
  } catch {
    show(el('h1', {}, 'We couldn’t load this page'), el('p', { class: 'error' }, 'Check your internet connection and reload.'));
    return;
  }

  const status = el('p', { role: 'status' });
  const button = el('button', { type: 'button' }, notice.agreeLabel);
  button.addEventListener('click', async () => {
    button.disabled = true;
    status.className = 'muted';
    status.textContent = 'Saving…';
    try {
      const res = await post('agree', token);
      if (res.ok) {
        show(
          el('h1', {}, 'Thank you'),
          el('p', { class: 'done' }, 'You’ve agreed. Go back to the Next Play app: it moves on by itself.'),
          el(
            'p',
            { class: 'muted' },
            'Tomorrow we’ll email you this notice once more, with a link to withdraw if you ever change your mind.',
          ),
        );
        return;
      }
      status.className = 'error';
      status.textContent = await errorMessage(res);
    } catch {
      status.className = 'error';
      status.textContent = 'Check your internet connection and try again.';
    }
    button.disabled = false;
  });

  const changes = changesOf(notice);
  if (!changes) {
    show(...noticeNodes(notice), button, status);
    return;
  }
  // Agreeing again: what changed first, then the button, with the full notice one tap away.
  const list = el('ul');
  for (const c of changes) list.append(el('li', {}, c));
  const full = el('details', { class: 'full' }, el('summary', {}, 'Show the full notice'), ...noticeNodes(notice, false));
  show(
    el('h1', {}, notice.changedTitle),
    el('p', {}, notice.changedIntro),
    el('div', { class: 'card changes' }, el('h2', {}, notice.changesHeading), list),
    full,
    button,
    status,
  );
}

function cancelPage(token) {
  const status = el('p', { role: 'status' });
  const button = el('button', { type: 'button', class: 'danger' }, 'Yes, withdraw and delete everything');
  button.addEventListener('click', async () => {
    button.disabled = true;
    status.className = 'muted';
    status.textContent = 'Deleting…';
    try {
      const res = await post('cancel', token);
      if (res.ok) {
        show(
          el('h1', {}, 'Done'),
          el(
            'p',
            { class: 'done' },
            'We’ve withdrawn your permission and deleted your player’s information and your Next Play account.',
          ),
          el('p', { class: 'muted' }, 'You can delete the Next Play app from your phone.'),
        );
        return;
      }
      status.className = 'error';
      status.textContent = await errorMessage(res);
    } catch {
      status.className = 'error';
      status.textContent = 'Check your internet connection and try again.';
    }
    button.disabled = false;
  });

  show(
    el('h1', {}, 'Withdraw and delete everything'),
    el(
      'p',
      {},
      'This withdraws your permission for Next Play to collect your player’s information. We’ll delete your player’s profile, training history, and swing videos, and your Next Play account.',
    ),
    el('p', { class: 'error' }, 'This can’t be undone.'),
    button,
    status,
    el('p', { class: 'muted' }, 'Want to keep using Next Play? Just close this page.'),
  );
}

function start() {
  const link = parseHash(window.location.hash);
  // Take the token out of the address bar, so it isn't copied or bookmarked by mistake.
  if (window.location.hash) history.replaceState(null, '', window.location.pathname);
  if (!link) {
    show(
      el('h1', {}, 'Next Play Baseball'),
      el(
        'p',
        {},
        'This page opens from a link in a Next Play email. If you got here from an email, try tapping the link again. Links work for 7 days; the Next Play app can send you a new one.',
      ),
    );
    return;
  }
  if (link.mode === 'agree') agreePage(link.token);
  else cancelPage(link.token);
}

if (typeof document !== 'undefined') start();
