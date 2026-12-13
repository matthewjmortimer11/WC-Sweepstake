import { api, element, escape, message, setBusy, setFeedback } from './common';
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
    <div class="split"><h2 id="songs-title">Request a song</h2><span class="pill" id="music-state"></span></div>
    <p class="muted">Send up to three picks to the host.</p>
    <form class="panel stack" id="song-search" hidden>
      ${logo}
      <label>Search Spotify<input name="query" type="search" minlength="2" maxlength="120" placeholder="Song or artist" required></label>
      <button class="btn" type="submit">Find songs</button>
      <p class="feedback" role="status"></p>
      <div class="stack" id="song-results"></div>
    </form>
    <form class="panel stack" id="song-request" hidden>
      <label>Song and artist<input name="title" maxlength="160" required></label>
      <label>Spotify track link <span class="small">Optional · paste a link for an exact version</span>
        <input name="link" inputmode="url" maxlength="400">
      </label>
      <label>Your name<input name="label" maxlength="30" autocomplete="nickname" required></label>
      <button class="btn primary" type="submit">Send song request</button>
    </form>
    <p class="feedback" id="music-feedback" role="status"></p>
    <div id="your-songs" class="stack"></div>`;

  const form = element<HTMLFormElement>(root, '#song-request');
  const searchForm = element<HTMLFormElement>(root, '#song-search');
  const results = element(root, '#song-results');
  const feedback = element<HTMLElement>(root, '#music-feedback');
  let tracks: Track[] = [];
  let previous = '';
  let requestKey: string | undefined;
  let revision = 0;

  async function refresh() {
    const call = ++revision;
    try {
      const data = await api<GuestMusic>(endpoint);
      if (call !== revision) return;
      form.hidden = !data.accepting || data.songs.length >= 3;
      searchForm.hidden = form.hidden || !data.search;
      element(root, '#music-state').textContent = data.songs.length >= 3
        ? '3 of 3 requests sent' : data.accepting ? 'Requests open' : 'Requests paused';
      const key = JSON.stringify(data.songs);
      if (key !== previous) {
        previous = key;
        element(root, '#your-songs').innerHTML = data.songs.map(song => songCard(song)).join('');
      }
    } catch (error) {
      if (call === revision) setFeedback(feedback, message(error), true);
    }
  }

  searchForm.addEventListener('submit', async event => {
    event.preventDefault();
    const control = element<HTMLButtonElement>(searchForm, 'button[type=submit]');
    const status = element<HTMLElement>(searchForm, '.feedback');
    const query = String(new FormData(searchForm).get('query')).trim();
    if (query.length < 2 || control.disabled) return;
    setBusy(control, true);
    setFeedback(status, 'Searching Spotify…');
    results.replaceChildren();
    try {
      ({ tracks } = await api<{ tracks: Track[] }>(endpoint + '/search?q=' + encodeURIComponent(query)));
      results.innerHTML = tracks.map((track, index) => `<article class="song-result stack">
        <div><strong>${escape(track.name)}</strong>${track.explicit ? ' <span class="pill">Explicit</span>' : ''}
        <p class="small">${escape(track.artists)} · ${escape(track.album)}</p></div>
        <div class="flow"><button type="button" class="btn" data-track="${index}">Choose song</button>${trackLink(track.id)}</div>
      </article>`).join('');
      setFeedback(status, tracks.length ? '' : 'No tracks found. Try another title or artist.');
    } catch (error) { setFeedback(status, message(error), true); }
    finally { setBusy(control, false); }
  });

  results.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-track]');
    if (!button) return;
    const track = tracks[Number(button.dataset.track)];
    if (!track) return;
    element<HTMLInputElement>(form, '[name=title]').value = (track.name + ' · ' + track.artists).slice(0, 160);
    element<HTMLInputElement>(form, '[name=link]').value = trackUrl(track.id);
    requestKey = undefined;
    element<HTMLInputElement>(form, '[name=label]').focus();
  });

  form.addEventListener('input', () => { requestKey = undefined; });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const control = element<HTMLButtonElement>(form, 'button[type=submit]');
    if (control.disabled) return;
    const values = new FormData(form);
    requestKey ??= crypto.randomUUID();
    setBusy(control, true);
    try {
      await api<Song>(endpoint, 'POST', { key: requestKey, ...Object.fromEntries(values) });
      requestKey = undefined;
      element<HTMLInputElement>(form, '[name=title]').value = '';
      element<HTMLInputElement>(form, '[name=link]').value = '';
      setFeedback(feedback, 'Song request sent to the host.');
      await refresh();
    } catch (error) { setFeedback(feedback, message(error), true); }
    finally { setBusy(control, false); }
  });
  void refresh();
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
