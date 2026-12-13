import { api, element, escape, message, setBusy, setFeedback, useStorage } from './common';

const avatars = { initial: '', star: '⭐', tree: '🎄', robin: '🐦', snow: '❄️', bell: '🔔' } as const;
type Avatar = keyof typeof avatars | 'photo';
type Guest = { id: string; name: string; avatar: Avatar; photoVersion: number };
type Profile = Guest & { acceptsMessages: boolean; stats: { orders: number; drinksServed: number; songsQueued: number } };
type Peer = Guest & { unread: number };
type Directory = { enabled: boolean; optedIn: boolean; guests: Peer[] };
type DirectMessage = { id: number; from: string; to: string; body: string; created: string };
type Identity = {
  initialize(config: { client_id: string; nonce: string; callback: (result: { credential: string }) => void }): void;
  renderButton(node: HTMLElement, options: { theme: string; size: string; text: string; width: number; shape: string }): void;
};
const identityWindow = window as Window & { google?: { accounts: { id: Identity } } };

function googleScript(): Promise<Identity> {
  const current = identityWindow.google?.accounts.id;
  if (current) return Promise.resolve(current);
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    const timer = window.setTimeout(fail, 9000);
    function fail() {
      clearTimeout(timer);
      script.remove();
      reject(new Error('Google sign-in could not load. Try again.'));
    }
    script.addEventListener('error', fail, { once: true });
    script.addEventListener('load', () => {
      clearTimeout(timer);
      const identity = identityWindow.google?.accounts.id;
      if (identity) resolve(identity);
      else fail();
    }, { once: true });
    document.head.append(script);
  });
}

function avatarMarkup(guest: Guest, endpoint: string) {
  return guest.avatar === 'photo'
    ? `<img class="guest-avatar" src="/christmas/api${endpoint}/account/photo/${encodeURIComponent(guest.id)}?v=${guest.photoVersion}" alt="">`
    : `<span class="guest-avatar" aria-hidden="true">${escape(avatars[guest.avatar] || Array.from(guest.name)[0]?.toUpperCase())}</span>`;
}

async function encodeImage(file: File): Promise<string> {
  if (file.size > 12_000_000) throw new Error('Choose a photo under 12 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 320 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('This browser could not prepare that photo.');
    context.fillStyle = '#f4ead8';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', .84).split(',', 2)[1];
  } finally { URL.revokeObjectURL(url); }
}

export function guestProfile(root: HTMLElement, endpoint: string, signedIn: boolean, canSignIn: boolean,
                             refresh: () => Promise<void>) {
  let opened = false;
  const feedback = element<HTMLElement>(root, '.feedback');
  const content = element<HTMLElement>(root, '[data-account-content]');
  async function signIn() {
    content.innerHTML = '<p class="muted">Loading Google sign-in…</p>';
    setFeedback(feedback, '');
    try {
      const [config, google] = await Promise.all([
        api<{ clientId: string; nonce: string }>(endpoint + '/account/challenge', 'POST'), googleScript(),
      ]);
      content.innerHTML = '<div data-google-button></div><button class="btn quiet" type="button" data-retry>Reload sign-in</button>';
      element(content, '[data-retry]').addEventListener('click', () => void signIn());
      google.initialize({
        client_id: config.clientId, nonce: config.nonce,
        callback: async ({ credential }) => {
          setFeedback(feedback, 'Signing in…');
          try {
            await api(endpoint + '/account/login', 'POST', { credential });
            location.reload();
          } catch (error) { setFeedback(feedback, message(error), true); }
        },
      });
      google.renderButton(element(content, '[data-google-button]'), {
        theme: 'filled_black', size: 'large', text: 'continue_with', width: 235, shape: 'pill',
      });
    } catch (error) {
      content.innerHTML = '<button class="btn" type="button" data-retry>Try Google sign-in again</button>';
      element(content, '[data-retry]').addEventListener('click', () => void signIn());
      setFeedback(feedback, error instanceof Error ? error.message : 'Could not open Google sign-in.', true);
    }
  }

  async function signedInProfile() {
    let profile: Profile;
    try { profile = await api<Profile>(endpoint + '/account'); }
    catch (error) {
      opened = false;
      setFeedback(feedback, message(error), true);
      content.innerHTML = '<button class="btn" type="button" data-retry>Try again</button>';
      element(content, '[data-retry]').addEventListener('click', () => void open());
      return;
    }
    content.innerHTML = `
      <div class="profile-summary">${avatarMarkup(profile, endpoint)}<div><strong>${escape(profile.name)}</strong><p class="muted">Christmas party guest</p></div></div>
      <dl class="profile-stats">
        <div><dt>Orders placed</dt><dd data-stat="orders">${profile.stats.orders}</dd></div>
        <div><dt>Drinks served</dt><dd data-stat="drinksServed">${profile.stats.drinksServed}</dd></div>
        <div><dt>Songs queued</dt><dd data-stat="songsQueued">${profile.stats.songsQueued}</dd></div>
      </dl>
      <form class="panel stack">
        <label>Party name <input name="name" value="${escape(profile.name)}" maxlength="30" autocomplete="nickname" required></label>
        <label>Avatar <select name="avatar">
          ${Object.entries({ initial: 'Initial', star: '⭐ Star', tree: '🎄 Tree', robin: '🐦 Robin', snow: '❄️ Snowflake', bell: '🔔 Bell',
            ...(profile.avatar === 'photo' ? { photo: 'My photo' } : {}) }).map(([key, label]) =>
            `<option value="${key}" ${profile.avatar === key ? 'selected' : ''}>${label}</option>`).join('')}
        </select></label>
        <label class="check"><input name="messages" type="checkbox" ${profile.acceptsMessages ? 'checked' : ''}>
          Let other opted-in party guests message me</label>
        <button class="btn primary" type="submit">Save profile</button>
      </form>
      <section class="panel stack"><label>Choose your own photo <input type="file" accept="image/*" data-photo></label>
        <p class="small">Uploading changes your avatar. It’s visible to you and, if you opt in to messages, other opted-in guests.</p></section>
      <button class="btn quiet" data-sign-out>Sign out of the party</button>`;
    const form = element<HTMLFormElement>(content, 'form');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const button = element<HTMLButtonElement>(form, 'button');
      const values = new FormData(form);
      setBusy(button, true);
      try {
        await api(endpoint + '/account', 'PUT', {
          name: values.get('name'), avatar: values.get('avatar'), acceptsMessages: values.has('messages'),
        });
        await refresh();
        await signedInProfile();
        setFeedback(feedback, 'Profile saved.');
      } catch (error) { setFeedback(feedback, message(error), true); }
      finally { setBusy(button, false); }
    });
    const photo = element<HTMLInputElement>(content, '[data-photo]');
    photo.addEventListener('change', async () => {
      const file = photo.files?.[0];
      if (!file) return;
      photo.disabled = true;
      try {
        let data: string;
        try { data = await encodeImage(file); }
        catch { setFeedback(feedback, 'Choose a readable image under 12 MB.', true); return; }
        const result = await api<{ profile: Guest }>(endpoint + '/account/photo', 'PUT', { data });
        element(content, '.profile-summary .guest-avatar').outerHTML = avatarMarkup(result.profile, endpoint);
        const avatars = element<HTMLSelectElement>(form, '[name=avatar]');
        if (!Array.from(avatars.options).some(option => option.value === 'photo')) {
          avatars.add(new Option('My photo', 'photo'));
        }
        avatars.value = 'photo';
        setFeedback(feedback, 'Photo updated.');
      } catch (error) { setFeedback(feedback, message(error), true); }
      finally { photo.disabled = false; photo.value = ''; }
    });
    const logout = element<HTMLButtonElement>(content, '[data-sign-out]');
    logout.addEventListener('click', async () => {
      setBusy(logout, true);
      try {
        await api(endpoint + '/account/logout', 'POST');
        useStorage('sessionStorage', 'wheesht-party-pending:' + endpoint + '/orders', null);
        useStorage('sessionStorage', 'wheesht-party-song:' + endpoint + '/music:name', null);
        location.hash = 'home';
        location.reload();
      } catch (error) { setFeedback(feedback, message(error), true); setBusy(logout, false); }
    });
  }

  async function open() {
    if (opened) {
      if (signedIn && content.querySelector('[data-stat]')) {
        try {
          const profile = await api<Profile>(endpoint + '/account');
          for (const node of content.querySelectorAll<HTMLElement>('[data-stat]')) {
            node.textContent = String(profile.stats[node.dataset.stat as keyof Profile['stats']]);
          }
        } catch (error) { setFeedback(feedback, message(error), true); }
      }
      return;
    }
    opened = true;
    if (signedIn) await signedInProfile();
    else if (canSignIn) await signIn();
    else content.textContent = 'Google sign-in is unavailable for this party.';
  }
  return open;
}

export function guestMessages(root: HTMLElement, endpoint: string, own: string) {
  const directory = element<HTMLElement>(root, '[data-message-directory]');
  const thread = element<HTMLElement>(root, '[data-message-thread]');
  const list = element<HTMLElement>(root, '[data-message-list]');
  const form = element<HTMLFormElement>(root, 'form');
  const input = element<HTMLTextAreaElement>(form, 'textarea');
  const status = element<HTMLElement>(root, '.feedback');
  let guests: Peer[] = [];
  let selected = '';
  let directoryKey = '';
  let threadKey = '';
  let markThrough = 0;
  let refreshId = 0;
  let pending: { peer: string; body: string; key: string } | undefined;
  const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });

  async function refresh() {
    const generation = ++refreshId;
    try {
      const data = await api<Directory>(endpoint + '/messages');
      if (generation !== refreshId || root.hidden) return;
      guests = data.guests;
      const key = JSON.stringify([data, selected]);
      if (key !== directoryKey) {
        directoryKey = key;
        directory.innerHTML = !data.enabled ? '<p>Messages are paused for this party.</p>'
          : !data.optedIn ? '<p>Turn on messages in <a href="#profile">your profile</a> to find friends here.</p>'
          : !guests.length ? '<p>When a friend opts in, they’ll show up here.</p>'
          : guests.map(peer => `<button class="dm-person" data-peer="${escape(peer.id)}" aria-pressed="${peer.id === selected}">
            ${avatarMarkup(peer, endpoint)}<span>${escape(peer.name)}</span>${peer.unread ? `<strong aria-label="${peer.unread} unread">${peer.unread}</strong>` : ''}</button>`).join('');
      }
      const peer = guests.find(guest => guest.id === selected);
      thread.hidden = !peer;
      if (!peer) return;
      element(thread, 'h3').textContent = peer.name;
      const result = await api<{ messages: DirectMessage[] }>(endpoint + '/messages/' + peer.id);
      if (generation !== refreshId || root.hidden) return;
      const nextKey = JSON.stringify(result.messages);
      if (nextKey !== threadKey) {
        const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
        const first = threadKey === '';
        threadKey = nextKey;
        list.innerHTML = result.messages.map(row => `<article class="dm-bubble${row.from === own ? ' mine' : ''}">
          <p>${escape(row.body)}</p><time datetime="${escape(row.created)}">${time.format(new Date(row.created))}</time></article>`).join('')
          || '<p class="small">Say hello to start the conversation.</p>';
        if (atBottom || first) list.scrollTop = list.scrollHeight;
      }
      const lastIncoming = result.messages.filter(row => row.from === peer.id).at(-1)?.id;
      if (peer.unread && lastIncoming && lastIncoming > markThrough && !document.hidden) {
        await api(endpoint + '/messages/' + peer.id + '/read/' + lastIncoming, 'POST');
        if (selected === peer.id) markThrough = lastIncoming;
      }
    } catch (error) { if (generation === refreshId) setFeedback(status, message(error), true); }
  }

  directory.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-peer]');
    const peer = button?.dataset.peer;
    if (!peer || peer === selected) return;
    selected = peer;
    threadKey = '';
    markThrough = 0;
    list.replaceChildren();
    input.value = pending?.peer === peer ? pending.body : '';
    setFeedback(status, '');
    void refresh();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const body = input.value.trim();
    const peer = selected;
    const button = element<HTMLButtonElement>(form, 'button');
    if (!body || !peer || button.disabled) return;
    if (!pending || pending.peer !== peer || pending.body !== body) pending = { peer, body, key: crypto.randomUUID() };
    setBusy(button, true);
    try {
      await api(endpoint + '/messages/' + peer, 'POST', { body, key: pending.key });
      pending = undefined;
      if (selected === peer && input.value.trim() === body) input.value = '';
      setFeedback(status, '');
      await refresh();
    } catch (error) { setFeedback(status, message(error), true); }
    finally { setBusy(button, false); }
  });
  return refresh;
}
