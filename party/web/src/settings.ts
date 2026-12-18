import { element, escape, message, setBusy, setFeedback } from './common';
import { introLooks, rulesLooks, transitionLooks, type Settings } from './types';

import { photos as gallery } from './photos';
import config from '../public/config.json';

export const defaults: Settings = config as Settings;

export const scenePresets = {
  arrive: {
    label: 'Arrive',
    apply: (settings: Settings): Settings => ({
      ...settings,
      menu: { ...settings.menu, mode: 'schedule' },
      showQr: true,
      showDrinksButton: true,
      spotifyDisplay: settings.spotifyDisplay === 'off' ? 'current' : settings.spotifyDisplay,
      widgets: { ...settings.widgets, clock: true, title: true, countdown: true, captions: true, orders: true },
    }),
  },
  drinks: {
    label: 'Drinks',
    apply: (settings: Settings): Settings => ({
      ...settings,
      menu: { ...settings.menu, mode: 'always' },
      showQr: true,
      showDrinksButton: true,
      widgets: { ...settings.widgets, clock: true, title: true, countdown: true, captions: true, orders: true },
    }),
  },
  table: {
    label: 'Table',
    apply: (settings: Settings): Settings => ({
      ...settings,
      menu: { ...settings.menu, mode: 'off' },
      showQr: true,
      widgets: { ...settings.widgets, title: false, countdown: false, captions: false, orders: true },
    }),
  },
  late: {
    label: 'Late',
    apply: (settings: Settings): Settings => ({
      ...settings,
      menu: { ...settings.menu, mode: 'off' },
      showQr: false,
      spotifyDisplay: settings.spotifyDisplay === 'off' ? 'current' : settings.spotifyDisplay,
      widgets: { ...settings.widgets, title: true, countdown: false, captions: true, orders: true },
    }),
  },
} as const;

const widgetLabels = {
  clock: 'Clock and date', title: 'Christmas title', countdown: 'Christmas countdown',
  captions: 'Photo captions', orders: 'Drink order popups',
} as const;
const widgetKeys = Object.keys(widgetLabels) as (keyof Settings['widgets'])[];

const styles = ['gentle', 'flurry', 'bokeh', 'crystal'] as const;
const modes = ['schedule', 'always', 'off'] as const;
const spotifyModes = { off: 'Hidden', current: 'Current song only', '2': 'Current song + 2', '3': 'Current song + 3', '5': 'Current song + 5' } as const;
const spotifyValues = ['off', 'current', '2', '3', '5'] as const;
const quizLayouts = ['centre', 'feature'] as const;
const quizLayoutLabels = {
  centre: 'Centre · big, fills the TV',
  feature: 'Side · shares the screen with the clock',
} as const;
const snowWaits = [15, 30, 45, 60, 120, 300] as const;
const songResets = [0, 15, 30, 45, 60, 90, 120] as const;
const waitLabel = (seconds: number) => seconds < 60 ? seconds + ' seconds' : seconds / 60 + (seconds === 60 ? ' minute' : ' minutes');
// Each design choice keeps the earlier design as an option, so nothing is lost by switching.
const lookLabels = {
  rules: { presentation: 'Presentation · paged, large type', spotlight: 'Spotlight · everything, one step lit', card: 'Card · the original quick-reference card' },
  intro: { crystal: 'Crystal · grows, then shatters into snow', frost: 'Frost · window frost that clears', none: 'None · straight to the photos' },
  transition: { crystal: 'Crystal · shatter and iris', iris: 'Iris · a circle opens', slices: 'Slices · vertical blinds', blur: 'Blur · soft focus pull', crossfade: 'Crossfade · the original slow fade' },
} as const;

function enumValue<T extends string>(candidate: unknown, values: readonly T[], baseline: T) {
  return values.includes(candidate as T) ? candidate as T : baseline;
}
function integer(candidate: unknown, min: number, max: number, step: number, baseline: number) {
  return typeof candidate === 'number' && candidate >= min && candidate <= max && candidate % step === 0
    ? candidate : baseline;
}
function boolean(candidate: unknown, baseline: boolean) {
  return typeof candidate === 'boolean' ? candidate : baseline;
}
function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? value as Record<string, unknown> : {};
}

export function validateSettings(candidate: unknown): Settings {
  const source = record(candidate);
  const menu = record(source.menu), snow = record(source.snow), photos = record(source.photos);
  const everyMinutes = integer(menu.everyMinutes, 5, 120, 5, defaults.menu.everyMinutes);
  return {
    menu: {
      mode: enumValue(menu.mode, modes, defaults.menu.mode),
      everyMinutes,
      openForMinutes: integer(menu.openForMinutes, .5, Math.min(10, everyMinutes - .5), .5, defaults.menu.openForMinutes),
    },
    snow: {
      enabled: boolean(snow.enabled, defaults.snow.enabled),
      style: enumValue(snow.style, styles, defaults.snow.style),
      density: integer(snow.density, 20, 200, 10, defaults.snow.density),
    },
    photos: {
      everyMinutes: integer(photos.everyMinutes, 1, 30, 1, defaults.photos.everyMinutes),
      hidden: Array.isArray(photos.hidden) ? gallery.filter(photo => (photos.hidden as unknown[]).includes(photo.id)).map(photo => photo.id) : [],
    },
    accent: typeof source.accent === 'string' && /^#[0-9a-f]{6}$/i.test(source.accent) ? source.accent : defaults.accent,
    showDrinksButton: boolean(source.showDrinksButton, defaults.showDrinksButton),
    widgets: Object.fromEntries(widgetKeys.map(key => [key, boolean(record(source.widgets)[key], defaults.widgets[key])])) as Settings['widgets'],
    look: {
      rules: enumValue(record(source.look).rules, rulesLooks, defaults.look.rules),
      intro: enumValue(record(source.look).intro, introLooks, defaults.look.intro),
      transition: enumValue(record(source.look).transition, transitionLooks, defaults.look.transition),
    },
    guestSnow: {
      enabled: boolean(record(source.guestSnow).enabled, defaults.guestSnow.enabled),
      cooldown: integer(record(source.guestSnow).cooldown, 15, 600, 5, defaults.guestSnow.cooldown),
    },
    songs: {
      perGuest: integer(record(source.songs).perGuest, 1, 20, 1, defaults.songs.perGuest),
      resetMinutes: integer(record(source.songs).resetMinutes, 0, 240, 5, defaults.songs.resetMinutes),
    },
    showQr: boolean(source.showQr, defaults.showQr),
    quizLayout: enumValue(source.quizLayout, quizLayouts, defaults.quizLayout),
    spotifyDisplay: enumValue(source.spotifyDisplay, spotifyValues, defaults.spotifyDisplay),
    tvOrderLimit: integer(source.tvOrderLimit, 1, 4, 1, defaults.tvOrderLimit),
    maxPerOrder: integer(source.maxPerOrder, 1, 8, 1, defaults.maxPerOrder),
    maxPerGuest: integer(source.maxPerGuest, 1, 4, 1, defaults.maxPerGuest),
    maxActiveOrders: integer(source.maxActiveOrders, 1, 60, 1, defaults.maxActiveOrders),
  };
}

export function withQuery(settings: Settings, query: URLSearchParams) {
  const next = structuredClone(settings);
  if (query.has('menu')) next.menu.mode = enumValue(query.get('menu'), modes, next.menu.mode);
  if (query.has('menuEvery')) next.menu.everyMinutes = integer(Number(query.get('menuEvery')), 5, 120, 5, next.menu.everyMinutes);
  if (query.has('menuFor')) next.menu.openForMinutes = integer(Number(query.get('menuFor')), .5, Math.min(10, next.menu.everyMinutes - .5), .5, next.menu.openForMinutes);
  if (query.has('snowStyle')) next.snow.style = enumValue(query.get('snowStyle'), styles, next.snow.style);
  if (query.has('snowDensity')) next.snow.density = integer(Number(query.get('snowDensity')), 20, 200, 10, next.snow.density);
  if (query.has('photoMinutes')) next.photos.everyMinutes = integer(Number(query.get('photoMinutes')), 1, 30, 1, next.photos.everyMinutes);
  if (query.get('snow') === 'on' || query.get('snow') === 'off') next.snow.enabled = query.get('snow') === 'on';
  if (query.get('button') === 'on' || query.get('button') === 'off') next.showDrinksButton = query.get('button') === 'on';
  if (query.has('rules')) next.look.rules = enumValue(query.get('rules'), rulesLooks, next.look.rules);
  if (query.has('intro')) next.look.intro = enumValue(query.get('intro'), introLooks, next.look.intro);
  if (query.has('transition')) next.look.transition = enumValue(query.get('transition'), transitionLooks, next.look.transition);
  const accent = query.get('accent');
  if (accent && /^#[0-9a-f]{6}$/i.test(accent)) next.accent = accent;
  return validateSettings(next);
}

export function isMenuOpen(now: Date, settings: Settings['menu']) {
  if (settings.mode !== 'schedule') return settings.mode === 'always';
  const seconds = (now.getHours() * 60 + now.getMinutes()) * 60 + now.getSeconds();
  return seconds % (settings.everyMinutes * 60) < settings.openForMinutes * 60;
}

export function nextOpening(now: Date, settings: Settings['menu']): Date | undefined {
  if (settings.mode !== 'schedule') return;
  const elapsedMinutes = now.getHours() * 60 + now.getMinutes();
  const next = (Math.floor(elapsedMinutes / settings.everyMinutes) + 1) * settings.everyMinutes;
  const boundary = new Date(now);
  boundary.setHours(0, Math.min(next, 1440), 0, 0);
  return boundary;
}

export function createSettingsForm(
  root: HTMLElement, initial: Settings, revision: number,
  save: (value: Settings, revision: number) => Promise<number>, baseline = defaults,
) {
  const checked = (value: boolean) => value ? 'checked' : '';
  const select = (name: string, items: readonly string[], current: string) => `<select name="${name}">${items.map(item =>
    `<option ${current === item ? 'selected' : ''} value="${item}">${item[0].toUpperCase() + item.slice(1)}</option>`).join('')}</select>`;
  const number = (name: string, value: number, min: number, max: number, step = 1) =>
    `<input name="${name}" type="number" value="${value}" min="${min}" max="${max}" step="${step}" required>`;
  let dirty = false;
  const render = (settings: Settings) => {
    dirty = false;
    root.innerHTML = `
      <form class="stack">
        <fieldset class="stack"><legend>Drinks menu</legend>
          <div class="form-grid"><label>Mode ${select('mode', modes, settings.menu.mode)}</label>
          <label>Every · minutes ${number('every', settings.menu.everyMinutes, 5, 120, 5)}</label>
          <label>Open for · minutes ${number('duration', settings.menu.openForMinutes, .5, 10, .5)}</label></div>
          <p class="small" id="next-menu"></p>
        </fieldset>
        <fieldset class="stack"><legend>Christmas quiz on TV</legend>
          <label>Layout <select name="quizLayout">${quizLayouts.map(value =>
            `<option value="${value}" ${value === settings.quizLayout ? 'selected' : ''}>${quizLayoutLabels[value]}</option>`).join('')}</select></label>
          <p class="small">Centre hides the title and floats the QR for scanning. Side keeps the usual two-column TV.</p>
        </fieldset>
        <fieldset class="stack"><legend>Spotify on TV</legend>
          <label>Top-left panel <select name="spotifyDisplay">${spotifyValues.map(value =>
            `<option value="${value}" ${value === settings.spotifyDisplay ? 'selected' : ''}>${spotifyModes[value]}</option>`).join('')}</select></label>
        </fieldset>
        <fieldset class="stack"><legend>Orders on TV</legend>
          <label>Orders on screen at once ${select('tv-order-limit', ['1', '2', '3', '4'], String(settings.tvOrderLimit))}</label>
          <p class="small">Waiting orders appear as you close cards.</p>
        </fieldset>
        <fieldset class="stack"><legend>Snow and photos</legend>
          <label class="check"><input type="checkbox" name="snow" ${checked(settings.snow.enabled)}>Show snow</label>
          <div class="form-grid">
            <label>Style ${select('style', styles, settings.snow.style)}</label>
            <label>Density · % ${number('density', settings.snow.density, 20, 200, 10)}</label>
            <label>Photo change · minutes ${number('photos', settings.photos.everyMinutes, 1, 30)}</label>
          </div>
          <div class="snow-previews" aria-label="Snow style previews">${styles.map(style =>
            `<button type="button" class="snow-choice" data-style="${style}" aria-pressed="${style === settings.snow.style}">
            <canvas data-snow-preview="${style}" width="160" height="76" aria-hidden="true"></canvas><span>${style}</span></button>`).join('')}</div>
        </fieldset>
        <fieldset class="stack"><legend>Photos in rotation</legend>
          <div class="carousel-picks">${gallery.map(photo => `<label class="check carousel-pick">
            <img src="${escape(photo.src)}" alt="" width="86" height="50" loading="lazy">
            <span>${escape(photo.caption)}</span>
            <input type="checkbox" name="photo-${photo.id}" ${checked(!settings.photos.hidden.includes(photo.id))}></label>`).join('')}</div>
        </fieldset>
        <fieldset class="stack"><legend>On-screen elements</legend>
          <label class="check"><input type="checkbox" name="qr" ${checked(settings.showQr)}>Guest QR code</label>
          ${widgetKeys.map(key => `<label class="check"><input type="checkbox" name="widget-${key}" ${checked(settings.widgets[key])}>${widgetLabels[key]}</label>`).join('')}
        </fieldset>
        <fieldset class="stack"><legend>TV designs</legend>
          ${(['rules', 'intro', 'transition'] as const).map(key => `<label>${{ rules: 'Game rules', intro: 'Opening animation', transition: 'Photo change' }[key]}
            <select name="look-${key}">${Object.entries(lookLabels[key]).map(([value, label]) =>
              `<option value="${value}" ${settings.look[key] === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label>`).join('')}
          <p class="small">Switch any time. The opening plays when the TV page loads.</p>
        </fieldset>
        <fieldset class="stack"><legend>Look</legend>
          <label>Accent colour <input type="color" name="accent" value="${escape(settings.accent)}"></label>
          <div class="flow">${['#e7c27d', '#e8a0a0', '#a9d3c4', '#c9b6f2'].map(color =>
            `<button type="button" class="swatch" data-colour="${color}" style="--swatch:${color}" aria-label="Accent ${color}"></button>`).join('')}</div>
        </fieldset>
        <fieldset class="stack"><legend>Song requests</legend><div class="form-grid">
          <label>Requests per guest ${number('songs-per-guest', settings.songs.perGuest, 1, 20)}</label>
          <label>A used request comes back after <select name="songs-reset">${[...new Set([...songResets, settings.songs.resetMinutes])].sort((a, b) => a - b).map(value =>
            `<option value="${value}" ${value === settings.songs.resetMinutes ? 'selected' : ''}>${value ? value + ' minutes' : 'Never'}</option>`).join('')}</select></label>
        </div></fieldset>
        <fieldset class="stack"><legend>Make it snow</legend>
          <label class="check"><input type="checkbox" name="guest-snow" ${checked(settings.guestSnow.enabled)}>Guests can make it snow on the TV</label>
          <label>Wait between snowfalls <select name="snow-wait">${[...new Set([...snowWaits, settings.guestSnow.cooldown])].sort((a, b) => a - b).map(value =>
            `<option value="${value}" ${value === settings.guestSnow.cooldown ? 'selected' : ''}>${waitLabel(value)}</option>`).join('')}</select></label>
        </fieldset>
        <fieldset><legend>Order limits</legend><div class="form-grid">
          <label>Drinks per order ${number('per-order', settings.maxPerOrder, 1, 8)}</label>
          <label>Active orders per guest ${number('per-guest', settings.maxPerGuest, 1, 4)}</label>
          <label>Total active orders ${number('total', settings.maxActiveOrders, 1, 60)}</label>
        </div></fieldset>
        <p class="feedback" role="status"></p>
        <div class="flow"><button class="btn primary" type="submit">Save settings</button><button class="btn quiet" type="button" data-reset>Reset to defaults</button></div>
      </form>`;
    const form = element<HTMLFormElement>(root, 'form');
    void import('./snow').then(({ previewSnow }) => {
      if (form.isConnected) for (const canvas of form.querySelectorAll<HTMLCanvasElement>('canvas')) previewSnow(canvas);
    });
    const feedback = element<HTMLElement>(form, '.feedback');
    const fields = () => new FormData(form);
    function showNext() {
      const fieldsNow = fields();
      for (const button of form.querySelectorAll<HTMLElement>('[data-style]')) {
        button.setAttribute('aria-pressed', String(button.dataset.style === fieldsNow.get('style')));
      }
      const menu = {
        mode: enumValue(fieldsNow.get('mode'), modes, defaults.menu.mode),
        everyMinutes: Number(fieldsNow.get('every')), openForMinutes: Number(fieldsNow.get('duration')),
      };
      const value = nextOpening(new Date(), validateSettings({ menu }).menu);
      element(form, '#next-menu').textContent = value ? 'Next drinks menu at ' +
        value.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';
    }
    form.addEventListener('input', showNext);
    showNext();
    form.addEventListener('click', event => {
      const button = (event.target as Element).closest<HTMLButtonElement>('button[type=button]');
      if (!button) return;
      if (button.dataset.style) {
        element<HTMLSelectElement>(form, 'select[name=style]').value = button.dataset.style;
        showNext();
      } else if (button.dataset.colour) {
        element<HTMLInputElement>(form, 'input[name=accent]').value = button.dataset.colour;
      } else if ('reset' in button.dataset) {
        render(baseline);
        setFeedback(element(root, '.feedback'), 'Defaults selected. Save to apply them.');
      }
    });
    form.addEventListener('input', () => { dirty = true; });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const values = fields();
      const n = (name: string) => Number(values.get(name));
      if (n('duration') >= n('every')) {
        setFeedback(feedback, 'Close the menu before its next opening.', true);
        return;
      }
      const value: Settings = {
        menu: { mode: enumValue(values.get('mode'), modes, defaults.menu.mode),
          everyMinutes: n('every'), openForMinutes: n('duration') },
        snow: { enabled: values.has('snow'), style: enumValue(values.get('style'), styles, defaults.snow.style), density: n('density') },
        photos: { everyMinutes: n('photos'), hidden: gallery.filter(photo => !values.has('photo-' + photo.id)).map(photo => photo.id) }, accent: String(values.get('accent')),
        showQr: values.has('qr'), showDrinksButton: false,
        quizLayout: enumValue(values.get('quizLayout'), quizLayouts, defaults.quizLayout),
        widgets: Object.fromEntries(widgetKeys.map(key => [key, values.has('widget-' + key)])) as Settings['widgets'],
        look: {
          rules: enumValue(values.get('look-rules'), rulesLooks, defaults.look.rules),
          intro: enumValue(values.get('look-intro'), introLooks, defaults.look.intro),
          transition: enumValue(values.get('look-transition'), transitionLooks, defaults.look.transition),
        },
        guestSnow: { enabled: values.has('guest-snow'), cooldown: n('snow-wait') },
        songs: { perGuest: n('songs-per-guest'), resetMinutes: n('songs-reset') },
        spotifyDisplay: enumValue(values.get('spotifyDisplay'), spotifyValues, defaults.spotifyDisplay),
        tvOrderLimit: n('tv-order-limit'),
        maxPerOrder: n('per-order'), maxPerGuest: n('per-guest'), maxActiveOrders: n('total'),
      };
      const button = element<HTMLButtonElement>(form, 'button[type=submit]');
      setBusy(button, true);
      try { revision = await save(value, revision); dirty = false; setFeedback(feedback, 'Settings saved.'); }
      catch (error) { setFeedback(feedback, message(error), true); }
      finally { setBusy(button, false); }
    });
  };
  render(validateSettings(initial));
  return {
    /** Follow changes made elsewhere (scenes, quiz layout) unless the host is mid-edit. */
    sync(next: Settings, nextRevision: number) {
      if (nextRevision === revision) return;
      revision = nextRevision;
      if (!dirty) render(validateSettings(next));
    },
  };
}
