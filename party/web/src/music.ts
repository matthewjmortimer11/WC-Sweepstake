import { api, element, escape, message, setBusy, setFeedback, useStorage } from './common';
import spotifyLogo from './spotify-white.png';

type SongState = 'pending' | 'sending' | 'queued' | 'uncertain' | 'handled' | 'declined';
type Song = { id: string; title: string; trackId: string | null; state: SongState; label?: string };
type Track = { id: string; name: string; artists: string; album: string; explicit: boolean };
type Device = { id: string; name: string; active: boolean };
type GuestMusic = { accepting: boolean; search: boolean; songs: Song[] };
type HostMusic = { accepting: boolean; closed: boolean; configured: boolean; connected: boolean; songs: Song[] };
const states: Record<SongState, string> = {
  pending: 'Waiting for the host', sending: 'Sending to Spotify', uncertain: 'Needs a queue check',
  queued: 'Added to Spotify queue', handled: 'Added by the host', declined: 'Declined',
};

const logo = `<img class="spotify-logo" src="${spotifyLogo}" alt="Spotify" width="82" height="23">`;
const trackUrl = (id: string) => 'https://open.spotify.com/track/' + encodeURIComponent(id);
const trackLink = (id: string) => `<a class="spotify-link" href="${trackUrl(id)}" target="_blank" rel="noopener">${logo}<span>Open Spotify</span></a>`;

function songCard(song: Song, actions = '') {
  return `<article class="panel stack song-card">
    <div class="split"><h3>${escape(song.title)}</h3><span class="pill ${song.state === 'declined' ? 'rejected' : ''}">${states[song.state]}</span></div>
    ${song.label ? `<p class="small">Requested by ${escape(song.label)}</p>` : ''}
    ${song.trackId ? trackLink(song.trackId) : ''}
    ${actions}
  </article>`;
}

export function guestMusic(root: HTMLElement, endpoint: string) {
  root.innerHTML = `
    <div class="split"><h2 id="songs-title">Request a song</h2><span class="pill" id="music-state" hidden></span></div>
    <form class="panel stack" id="song-search" hidden>
      ${logo}
      <label>Search Spotify or paste a link
        <input name="query" type="search" minlength="2" maxlength="400" placeholder="Song, artist or Spotify link" required>
      </label>
      <button class="btn primary" type="submit">Find songs</button>
      <p class="feedback" role="status"></p>
    </form>
    <div id="song-results" class="stack"></div>
    <button class="btn quiet" id="song-manual" type="button" hidden>Enter a song manually</button>
    <p class="feedback" id="music-feedback" role="status" tabindex="-1"></p>
    <section id="your-songs" class="stack" aria-label="Your song requests" hidden>
      <h3>Your requests</h3><div class="stack" id="song-history"></div>
    </section>
    <dialog class="mobile-sheet" id="song-request" aria-labelledby="song-dialog-title">
      <form class="stack">
        <div class="split">
          <h2 id="song-dialog-title">Send a request</h2>
          <button type="button" class="btn icon" data-close aria-label="Close">×</button>
        </div>
        <div id="song-confirmation" class="panel stack" hidden></div>
        <div class="stack" id="song-manual-fields" hidden>
          <label>Song and artist<input name="title" maxlength="160" required></label>
          <label>Spotify track link <span class="small">Optional</span><input name="link" inputmode="url" maxlength="400"></label>
        </div>
        <label>Your name
          <span class="small">This is the name guests may see on the TV.</span>
          <input name="label" maxlength="30" autocomplete="nickname" required>
        </label>
        <p class="feedback" role="status"></p>
        <button class="btn primary" type="submit">Send song request</button>
      </form>
    </dialog>`;

  const dialog = element<HTMLDialogElement>(root, '#song-request');
  const form = element<HTMLFormElement>(dialog, 'form');
  const title = element<HTMLInputElement>(form, '[name=title]');
  const link = element<HTMLInputElement>(form, '[name=link]');
  const name = element<HTMLInputElement>(form, '[name=label]');
  const searchForm = element<HTMLFormElement>(root, '#song-search');
  const results = element(root, '#song-results');
  const feedback = element<HTMLElement>(root, '#music-feedback');
  const manual = element<HTMLButtonElement>(root, '#song-manual');
  const state = element<HTMLElement>(root, '#music-state');
  const localKey = 'wheesht-party-song:' + endpoint;
  let tracks: Track[] = [];
  let selection: Track | undefined;
  let available = false;
  let busy = false;
  let previous = '';
  let revision = 0;

  async function refresh() {
    const call = ++revision;
    try {
      const data = await api<GuestMusic>(endpoint);
      if (call !== revision) return;
      const remaining = Math.max(0, 3 - data.songs.length);
      available = data.accepting && remaining > 0;
      searchForm.hidden = !available || !data.search;
      results.hidden = searchForm.hidden;
      manual.hidden = !available;
      state.hidden = false;
      state.textContent = !remaining ? 'All 3 requests sent' : data.accepting
        ? `${remaining} ${remaining === 1 ? 'request' : 'requests'} left` : 'Requests paused';
      if (!available && dialog.open && !busy) dialog.close();
      const key = JSON.stringify(data.songs);
      if (key !== previous) {
        previous = key;
        element<HTMLElement>(root, '#your-songs').hidden = data.songs.length === 0;
        element(root, '#song-history').innerHTML = data.songs.map(song => songCard(song)).join('');
      }
      if (feedback.classList.contains('error')) setFeedback(feedback, '');
    } catch (error) {
      if (call === revision) setFeedback(feedback, message(error), true);
    }
  }

  searchForm.addEventListener('submit', async event => {
    event.preventDefault();
    const control = element<HTMLButtonElement>(searchForm, 'button[type=submit]');
    const status = element<HTMLElement>(searchForm, '.feedback');
    const query = String(new FormData(searchForm).get('query')).trim();
    if (query.length < 2 || control.disabled || !available) return;
    setBusy(control, true);
    setFeedback(status, 'Searching Spotify…');
    results.replaceChildren();
    try {
      const found = await api<{ tracks: Track[] }>(endpoint + '/search?q=' + encodeURIComponent(query));
      tracks = [...new Map(found.tracks.map(track => [track.id, track])).values()];
      results.innerHTML = tracks.map((track, index) => `<article class="song-result">
        <button type="button" class="song-pick" data-track="${index}" aria-label="Choose ${escape(track.name)} by ${escape(track.artists)}, ${escape(track.album)}">
          <span class="song-name">${escape(track.name)}${track.explicit ? ' <span class="pill">Explicit</span>' : ''}</span>
          <span class="small">${escape(track.artists)} · ${escape(track.album)}</span>
        </button>
        <a class="btn quiet" href="${trackUrl(track.id)}" target="_blank" rel="noopener" aria-label="Open ${escape(track.name)} on Spotify">Open</a>
      </article>`).join('');
      if (!results.hidden) {
        setFeedback(status, tracks.length ? `${tracks.length} ${tracks.length === 1 ? 'match' : 'matches'}` : 'No tracks found. Try another title or artist.');
        if (tracks.length && searchForm.contains(document.activeElement)) {
          results.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
        }
      }
    } catch (error) { setFeedback(status, message(error), true); }
    finally { setBusy(control, false); }
  });

  function choose(track?: Track) {
    if (!available || busy) return;
    selection = track;
    const details = element<HTMLElement>(form, '#song-confirmation');
    const fields = element<HTMLElement>(form, '#song-manual-fields');
    details.hidden = !track;
    fields.hidden = Boolean(track);
    title.disabled = link.disabled = Boolean(track);
    if (track) details.innerHTML = `<strong>${escape(track.name)}</strong>
      <p class="small">${escape(track.artists)} · ${escape(track.album)}</p>${trackLink(track.id)}`;
    name.value = useStorage<string>('sessionStorage', localKey + ':name') ?? name.value;
    setFeedback(element(form, '.feedback'), '');
    dialog.showModal();
    if (track && name.value) element<HTMLButtonElement>(form, 'button[type=submit]').focus();
    else (track ? name : title).focus();
  }

  results.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-track]');
    const track = button && tracks[Number(button.dataset.track)];
    if (track) choose(track);
  });
  manual.addEventListener('click', () => choose());
  element(form, '[data-close]').addEventListener('click', () => { if (!busy) dialog.close(); });
  dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !available) return;
    const control = element<HTMLButtonElement>(form, 'button[type=submit]');
    const status = element<HTMLElement>(form, '.feedback');
    const payload = {
      label: name.value.trim(),
      title: selection ? (selection.name + ' · ' + selection.artists).slice(0, 160) : title.value.trim(),
      link: selection ? trackUrl(selection.id) : link.value.trim(),
    };
    const intent = JSON.stringify(payload);
    const cached = useStorage<{ intent: string; key: string }>('sessionStorage', localKey);
    const key = cached?.intent === intent ? cached.key : crypto.randomUUID();
    useStorage('sessionStorage', localKey, { intent, key });
    busy = true;
    setBusy(control, true);
    setFeedback(status, '');
    try {
      await api<Song>(endpoint, 'POST', { ...payload, key });
      useStorage('sessionStorage', localKey + ':name', payload.label);
      useStorage('sessionStorage', localKey, null);
      title.value = link.value = '';
      dialog.close();
      setFeedback(feedback, 'Sent to the host. You can track your request below.');
      feedback.focus();
      await refresh();
    } catch (error) { setFeedback(status, message(error), true); }
    finally {
      busy = false;
      setBusy(control, false);
      if (!available && dialog.open) dialog.close();
    }
  });
  return refresh;
}

export function hostMusic(root: HTMLElement, endpoint: string) {
  root.innerHTML = `
    <h2>Music requests</h2>
    <p class="feedback" role="status"></p>
    <section class="panel stack">
      <div class="split"><h3>Guest requests</h3><span class="pill" id="requests-state"></span></div>
      <button class="btn" type="button" data-music="availability">Open requests</button>
    </section>
    <section class="panel stack">
      <div class="split"><h3>Playback device</h3>${logo}</div>
      <p class="small" id="spotify-status"></p>
      <div class="flow">
        <button class="btn primary" type="button" data-music="connect" hidden>Connect Spotify</button>
        <button class="btn" type="button" data-music="devices" hidden>Find devices</button>
        <button class="btn quiet" type="button" data-music="disconnect" hidden>Disconnect</button>
      </div>
      <label id="device-field" hidden>Spotify device
        <select id="spotify-device"><option value="">Choose a device</option></select>
      </label>
    </section>
    <div class="stack" id="requested-songs"></div>`;
  const feedback = element<HTMLElement>(root, '.feedback');
  const queue = element(root, '#requested-songs');
  const select = element<HTMLSelectElement>(root, '#spotify-device');
  const availability = element<HTMLButtonElement>(root, '[data-music=availability]');
  const connect = element<HTMLButtonElement>(root, '[data-music=connect]');
  const disconnect = element<HTMLButtonElement>(root, '[data-music=disconnect]');
  const devicesButton = element<HTMLButtonElement>(root, '[data-music=devices]');
  let data: HostMusic | undefined;
  let rendered = '';
  let revision = 0;
  let busy = false;

  const oauth = new URL(location.href);
  if (oauth.searchParams.has('spotify')) {
    const connected = oauth.searchParams.get('spotify') === 'connected';
    setFeedback(feedback, connected ? 'Spotify connected. Find your playback device below.'
      : 'Spotify connection incomplete. Check your app settings and try again.', !connected);
    oauth.searchParams.delete('spotify');
    history.replaceState(null, '', oauth);
  }

  function renderSongs() {
    if (!data) return;
    const key = JSON.stringify([data.songs, data.connected, select.value]);
    if (key === rendered) return;
    rendered = key;
    queue.innerHTML = data.songs.map(song => {
      const pending = song.state === 'pending';
      const actionable = pending || song.state === 'uncertain';
      const actions = actionable ? `<div class="flow">
        ${pending && song.trackId && data?.connected ? `<button class="btn primary" data-song="${song.id}" data-action="queue" ${select.value ? '' : 'disabled'}>Add to Spotify queue</button>` : ''}
        <button class="btn" data-song="${song.id}" data-action="handled">Mark added</button>
        <button class="btn quiet danger" data-song="${song.id}" data-action="declined">Decline</button></div>` : '';
      return songCard(song, actions);
    }).join('') || '<p class="subtle">Song requests will appear here.</p>';
  }

  async function refresh() {
    const call = ++revision;
    try {
      const update = await api<HostMusic>(endpoint);
      if (call !== revision || !root.isConnected) return;
      data = update;
      availability.textContent = data.accepting ? 'Pause requests' : 'Open requests';
      availability.disabled = busy || data.closed;
      element(root, '#requests-state').textContent = data.closed ? 'Party ended' : data.accepting ? 'Open' : 'Paused';
      connect.hidden = !data.configured || data.connected;
      disconnect.hidden = devicesButton.hidden = !data.connected;
      element(root, '#spotify-status').textContent = data.connected
        ? 'Choose the device playing music at the party.'
        : data.configured ? 'Connect the Premium account playing the music.'
        : 'Spotify queueing needs a Developer app. You can still open tracks in Spotify and mark them added here.';
      if (!data.connected) {
        select.replaceChildren(new Option('Choose a device', ''));
        element(root, '#device-field').hidden = true;
      }
      renderSongs();
    } catch (error) { if (call === revision && root.isConnected) setFeedback(feedback, message(error), true); }
  }

  select.addEventListener('change', renderSongs);
  root.addEventListener('click', async event => {
    const control = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!control || control.disabled || busy || !data) return;
    const operation = control.dataset.music;
    const action = control.dataset.action;
    const song = control.dataset.song;
    if (!operation && !action) return;
    busy = true;
    setBusy(control, true);
    setFeedback(feedback, '');
    try {
      if (operation === 'availability') {
        await api(endpoint, 'PUT', { accepting: !data.accepting });
      } else if (operation === 'connect') {
        const { url } = await api<{ url: string }>(endpoint + '/connect', 'POST');
        location.assign(url);
        return;
      } else if (operation === 'disconnect') {
        await api(endpoint + '/disconnect', 'POST');
      } else if (operation === 'devices') {
        const { devices } = await api<{ devices: Device[] }>(endpoint + '/devices');
        const prior = select.value;
        select.replaceChildren(new Option('Choose a device', ''), ...devices.map(device =>
          new Option(device.name + (device.active ? ' · active' : ''), device.id)));
        select.value = devices.some(device => device.id === prior) ? prior : (devices.find(device => device.active)?.id ?? '');
        element(root, '#device-field').hidden = !devices.length;
        if (!devices.length) setFeedback(feedback, 'No device found. Start playing in Spotify, then find devices again.', true);
      } else if (song && action) {
        await api(endpoint + '/' + song + '/action', 'POST', {
          action, ...(action === 'queue' ? { device: select.value } : {}),
        });
      }
    } catch (error) { setFeedback(feedback, message(error), true); }
    finally {
      busy = false;
      setBusy(control, false);
      await refresh();
    }
  });
  void refresh();
  return refresh;
}
