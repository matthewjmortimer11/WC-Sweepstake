import { api, element, escape, message, setBusy, setFeedback, useStorage } from './common';
import { icon } from './icons';
import { clockTime, trackLength, trackVersion } from './party-ui';
import spotifyLogo from './spotify-white.png';

type SongState = 'pending' | 'sending' | 'queued' | 'uncertain' | 'handled' | 'declined';
type Song = { id: string; title: string; trackId: string | null; state: SongState; label?: string };
type Track = { id: string; name: string; artists: string; album: string; explicit: boolean; year?: string; durationMs?: number | null };
type Device = { id: string; name: string; active: boolean };
type Quota = { limit: number; used: number; resetMinutes: number; nextAt: string | null };
type GuestMusic = { accepting: boolean; search: boolean; songs: Song[]; quota?: Quota };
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

export function guestMusic(root: HTMLElement, endpoint: string, getName: () => Promise<string>) {
  root.innerHTML = `
    <div class="split"><h2 id="songs-title" tabindex="-1">Add a song</h2><span class="pill" id="music-state" hidden></span></div>
    <form class="panel stack" id="song-search" hidden>
      ${logo}
      <label>Search Spotify or paste a link
        <input name="query" type="search" minlength="2" maxlength="400" placeholder="Song, artist or Spotify link" required>
      </label>
      <button class="btn primary" type="submit">Find songs</button>
      <p class="feedback" role="status"></p>
    </form>
    <div class="songs-closed" id="music-closed" hidden>${icon('music')}<p></p></div>
    <p class="small" id="music-quota" hidden></p>
    <p class="feedback" id="music-feedback" role="status"></p>
    <div id="song-results" class="stack"></div>
    <section id="your-songs" class="stack" aria-label="Your song requests" hidden>
      <h3>Your songs</h3><div class="stack" id="song-history"></div>
    </section>`;

  const searchForm = element<HTMLFormElement>(root, '#song-search');
  const results = element(root, '#song-results');
  const feedback = element<HTMLElement>(root, '#music-feedback');
  const state = element<HTMLElement>(root, '#music-state');
  const localKey = 'wheesht-party-song:' + endpoint;
  let tracks: Track[] = [];
  let songs: Song[] = [];
  let available = false;
  let busyTrack: string | undefined;
  let previous = '';
  let revision = 0;

  function showTrackButtons() {
    for (const control of results.querySelectorAll<HTMLButtonElement>('[data-track]')) {
      const track = tracks[Number(control.dataset.track)];
      if (!track) continue;
      const entry = songs.find(song => song.trackId === track.id);
      control.disabled = !available || Boolean(busyTrack) || Boolean(entry && entry.state !== 'declined');
      control.textContent = busyTrack === track.id ? 'Adding…'
        : entry?.state === 'queued' ? 'Added'
        : entry && entry.state !== 'declined' ? 'Requested'
        : 'Add to queue';
      control.setAttribute('aria-label', `${control.textContent} · ${track.name} by ${track.artists}`);
    }
  }

  async function refresh() {
    const call = ++revision;
    try {
      const data = await api<GuestMusic>(endpoint);
      if (call !== revision) return;
      songs = data.songs;
      const quota = data.quota ?? { limit: 3, used: songs.length, resetMinutes: 0, nextAt: null };
      const remaining = Math.max(0, quota.limit - quota.used);
      const back = quota.nextAt ? clockTime(quota.nextAt) : '';
      available = data.accepting && data.search && remaining > 0;
      searchForm.hidden = results.hidden = !available;
      const closed = element<HTMLElement>(root, '#music-closed');
      closed.hidden = available;
      element(closed, 'p').textContent = !remaining ? (back ? `You’ve used your ${quota.limit} song requests for now. Another comes back at ${back}.`
          : `You’ve used your ${quota.limit} song requests for tonight.`)
        : !data.accepting ? 'Song requests are paused for now. Check back in a bit.'
        : 'Spotify isn’t connected right now. Try again later.';
      state.hidden = false;
      const note = element<HTMLElement>(root, '#music-quota');
      note.hidden = !available || !quota.resetMinutes;
      note.textContent = quota.used && back ? `Each request comes back ${quota.resetMinutes} minutes after you use it. Next one back at ${back}.`
        : `Each request comes back ${quota.resetMinutes} minutes after you use it.`;
      state.textContent = !remaining ? (back ? 'Next request at ' + back : 'All requests used') : !data.accepting
        ? 'Queue paused' : !data.search ? 'Spotify offline'
        : `${remaining} of ${quota.limit} left`;
      const key = JSON.stringify(songs);
      if (key !== previous) {
        previous = key;
        element<HTMLElement>(root, '#your-songs').hidden = songs.length === 0;
        element(root, '#song-history').innerHTML = songs.map(song => songCard(song)).join('');
      }
      showTrackButtons();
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
    setFeedback(feedback, '');
    try {
      const found = await api<{ tracks: Track[] }>(endpoint + '/search?q=' + encodeURIComponent(query));
      tracks = [...new Map(found.tracks.map(track => [track.id, track])).values()];
      results.innerHTML = tracks.map((track, index) => {
        const versions = trackVersion(track.name, track.album);
        const details = [track.artists, track.album, track.year, trackLength(track.durationMs), track.explicit ? 'Explicit' : '']
          .filter(Boolean).map(value => escape(value)).join(' · ');
        return `<article class="song-result">
        <div class="song-result-info">
          <a class="song-name" href="${trackUrl(track.id)}" target="_blank" rel="noopener">${escape(track.name)}</a>
          <p class="small">${details}</p>
          ${versions.length ? `<p class="song-versions">${versions.map(label => `<span>${escape(label)}</span>`).join('')}</p>` : ''}
        </div>
        <button type="button" class="btn primary" data-track="${index}">Add to queue</button>
      </article>`;
      }).join('');
      showTrackButtons();
      setFeedback(status, tracks.length ? `${tracks.length} ${tracks.length === 1 ? 'match' : 'matches'}` : 'No tracks found. Try another song or artist.');
    } catch (error) { setFeedback(status, message(error), true); }
    finally { setBusy(control, false); }
  });

  results.addEventListener('click', async event => {
    const control = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-track]');
    if (!control || control.disabled || !available || busyTrack) return;
    const track = tracks[Number(control.dataset.track)];
    if (!track) return;
    busyTrack = track.id;
    showTrackButtons();
    setFeedback(feedback, '');
    try {
      const label = await getName();
      if (!label) return;
      const payload = { label, title: (track.name + ' · ' + track.artists).slice(0, 160), link: trackUrl(track.id) };
      const intent = JSON.stringify(payload);
      const intentKey = `${localKey}:add:${track.id}`;
      const cached = useStorage<{ intent: string; key: string }>('sessionStorage', intentKey);
      const key = cached?.intent === intent ? cached.key : crypto.randomUUID();
      useStorage('sessionStorage', intentKey, { intent, key });
      const song = await api<Song>(endpoint + '/queue', 'POST', { ...payload, key });
      if (song.state === 'queued') {
        songs = [song, ...songs.filter(item => item.id !== song.id)];
        setFeedback(feedback, `${track.name} is in the party queue.`);
        useStorage('sessionStorage', intentKey, null);
      } else if (song.state === 'sending') setFeedback(feedback, 'Sending to Spotify…');
      else if (song.state === 'uncertain') setFeedback(feedback, 'Spotify hasn’t confirmed the add. Check with the host.', true);
    } catch (error) { setFeedback(feedback, message(error), true); }
    finally {
      busyTrack = undefined;
      await refresh();
      showTrackButtons();
    }
  });
  return refresh;
}

export function hostMusic(root: HTMLElement, endpoint: string) {
  root.innerHTML = `
    <h2>Music requests</h2>
    <p class="feedback" role="status"></p>
    <section class="panel stack">
      <div class="split"><h3>Guest song queue</h3><span class="pill" id="requests-state"></span></div>
      <p class="small">Guests can add tracks directly to the active Spotify device while this is open.</p>
      <button class="btn" type="button" data-music="availability">Open guest queue</button>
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
      availability.textContent = data.accepting ? 'Pause guest queue' : 'Open guest queue';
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
