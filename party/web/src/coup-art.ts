// Original line-and-fill portraits for Naughty or Nice. Each portrait sits in
// a 160 by 160 box and is drawn in the party palette.

export type Role = 'santa' | 'elf' | 'krampus' | 'reindeer' | 'snowman';

export const ROLES: Role[] = ['santa', 'elf', 'krampus', 'reindeer', 'snowman'];

export const roleInfo: Record<Role, { name: string; power: string; counter: string; colour: string }> = {
  santa: { name: 'Santa', power: 'Take 3 coins', counter: 'Blocks the Christmas bonus', colour: '#7d1d2b' },
  elf: { name: 'Naughty Elf', power: 'Pay 3 to give someone coal', counter: '', colour: '#1c4733' },
  krampus: { name: 'Krampus', power: 'Pinch 2 coins from someone', counter: 'Blocks a pinch', colour: '#2b1f2c' },
  reindeer: { name: 'Reindeer', power: 'Swap cards with the sack', counter: 'Blocks a pinch', colour: '#573721' },
  snowman: { name: 'Snowman', power: '', counter: 'Blocks coal', colour: '#1d3955' },
};

const cream = '#fbf4ea';
const gold = '#e7c27d';
const glow = (id: string, colour: string) => `<defs><radialGradient id="${id}" cx="50%" cy="46%" r="58%">
  <stop offset="0" stop-color="${colour}" stop-opacity=".95"/><stop offset="1" stop-color="${colour}" stop-opacity="0"/></radialGradient></defs>
  <circle cx="80" cy="82" r="78" fill="url(#${id})"/>`;

const portraits: Record<Role, (id: string) => string> = {
  santa: id => `${glow(id, '#b3394a')}
    <path d="M44 60C44 34 64 16 90 17c18 1 32 12 40 27-9-3-18-2-25 2 4 5 7 10 9 16z" fill="#c8323f"/>
    <path d="M90 17c18 1 32 12 40 27-9-3-18-2-25 2-6-10-14-20-15-29z" fill="#a82432"/>
    <circle cx="131" cy="44" r="9.5" fill="${cream}"/>
    <rect x="38" y="54" width="84" height="17" rx="8.5" fill="${cream}"/>
    <circle cx="80" cy="88" r="27" fill="#f2c8a4"/>
    <circle cx="50" cy="90" r="10" fill="${cream}"/><circle cx="110" cy="90" r="10" fill="${cream}"/>
    <g fill="${cream}"><circle cx="52" cy="106" r="15"/><circle cx="62" cy="121" r="17"/><circle cx="80" cy="129" r="19"/>
      <circle cx="98" cy="121" r="17"/><circle cx="108" cy="106" r="15"/><circle cx="80" cy="112" r="20"/></g>
    <path d="M62 76q7-5 13 0M85 76q7-5 13 0" stroke="${cream}" stroke-width="4.5" stroke-linecap="round" fill="none"/>
    <path d="M64 84q5 4 10 0M86 84q5 4 10 0" stroke="#3b2a24" stroke-width="2.8" stroke-linecap="round" fill="none"/>
    <circle cx="61" cy="95" r="6" fill="#e98c79" opacity=".55"/><circle cx="99" cy="95" r="6" fill="#e98c79" opacity=".55"/>
    <ellipse cx="80" cy="110" rx="5" ry="3.2" fill="#8a2a2a"/>
    <path d="M80 101c-8-7-20-5-25 4 9 2 18 1 25-3 7 4 16 5 25 3-5-9-17-11-25-4z" fill="#fff" stroke="#e7dccb" stroke-width="1"/>
    <circle cx="80" cy="96" r="6.5" fill="#e6a083"/>`,
  elf: id => `${glow(id, '#2f7350')}
    <path d="M55 88 28 68l20 33z" fill="#f0c39e"/><path d="M52 89 36 76l14 22z" fill="#e0a383"/>
    <path d="M105 88l27-20-20 33z" fill="#f0c39e"/><path d="M108 89l16-13-14 22z" fill="#e0a383"/>
    <ellipse cx="80" cy="93" rx="27" ry="29" fill="#f3cba8"/>
    <path d="M50 74c1-22 16-38 34-44 12-4 21-13 20-23 12 8 13 27 5 42 2 8 2 17 1 25z" fill="#2f8a55"/>
    <path d="M84 30c12-4 21-13 20-23 5 5 7 12 6 19-6 6-16 9-26 4z" fill="#26744a"/>
    <circle cx="104" cy="8" r="6.5" fill="${gold}"/><circle cx="102" cy="6" r="2" fill="#fff6dc"/>
    <rect x="47" y="68" width="66" height="12" rx="6" fill="${gold}"/>
    <path d="M60 83l13 4M100 83l-13 4" stroke="#6b3a24" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="68" cy="93" r="3.6" fill="#2b1d17"/><circle cx="92" cy="93" r="3.6" fill="#2b1d17"/>
    <circle cx="69.2" cy="91.8" r="1.1" fill="#fff"/><circle cx="93.2" cy="91.8" r="1.1" fill="#fff"/>
    <g fill="#d99b76"><circle cx="61" cy="101" r="1.3"/><circle cx="65" cy="104" r="1.3"/><circle cx="96" cy="103" r="1.3"/><circle cx="100" cy="100" r="1.3"/></g>
    <path d="M67 108q13 9 28-3" stroke="#7a2e26" stroke-width="3" stroke-linecap="round" fill="none"/>
    <path d="M88 109l3 4 3-6" fill="#fff"/>
    <path d="M104 136l7-15 15-4 11 11-4 15-17 4z" fill="#1b1b20"/>
    <path d="M114 124l6 5 4-3 5 6" stroke="#ff8a3d" stroke-width="1.8" stroke-linecap="round" fill="none"/>`,
  krampus: id => `${glow(id, '#5a3a55')}
    <path d="M58 58C38 50 28 28 42 16c9-7 19 3 10 10" stroke="#e4d3b0" stroke-width="9" stroke-linecap="round" fill="none"/>
    <path d="M102 58c20-8 30-30 16-42-9-7-19 3-10 10" stroke="#e4d3b0" stroke-width="9" stroke-linecap="round" fill="none"/>
    <path d="M44 40l7 5M36 30l8 3M116 40l-7 5M124 30l-8 3" stroke="#bfae8a" stroke-width="2"/>
    <path d="M45 72c0-20 16-29 35-29s35 9 35 29l4 22-8-2 2 17-10-4-4 18-10-8-9 15-9-15-10 8-4-18-10 4 2-17-8 2z" fill="#3b2c35"/>
    <ellipse cx="80" cy="86" rx="23" ry="22" fill="#4f3b47"/>
    <path d="M59 78l18 6-16 4zM101 78l-18 6 16 4z" fill="#f3c64a"/>
    <path d="M68 80v6M92 80v6" stroke="#2a1a12" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M63 97q17 14 34 0-17 18-34 0z" fill="#1a1116"/>
    <path d="M67 99l3 4 3-3 3 4 4-4 4 4 3-4 3 3 3-4" stroke="#fbf4ea" stroke-width="1.8" stroke-linejoin="round" fill="none"/>
    <path d="M76 104c-1 13-5 22 1 30 6 7 12-1 9-9-2-8-2-14-2-21z" fill="#c8323f"/>
    <path d="M80 108c0 7-1 13 1 19" stroke="#9e1f2c" stroke-width="1.6" fill="none"/>`,
  reindeer: id => `${glow(id, '#8a5b37')}
    <path d="M60 54c-7-12-10-24-8-38M55 38 42 30M53 27l-9-10M58 46l8-14" stroke="#ead9b2" stroke-width="6" stroke-linecap="round" fill="none"/>
    <path d="M100 54c7-12 10-24 8-38M105 38l13-8M107 27l9-10M102 46l-8-14" stroke="#ead9b2" stroke-width="6" stroke-linecap="round" fill="none"/>
    <path d="M60 66c-16-7-25 1-21 8 8 3 16 1 22-3z" fill="#9a6a43"/><path d="M58 69c-9-3-14 0-13 3 5 1 9 1 13-1z" fill="#d4ac80"/>
    <path d="M100 66c16-7 25 1 21 8-8 3-16 1-22-3z" fill="#9a6a43"/><path d="M102 69c9-3 14 0 13 3-5 1-9 1-13-1z" fill="#d4ac80"/>
    <ellipse cx="80" cy="86" rx="25" ry="31" fill="#9a6a43"/>
    <ellipse cx="80" cy="107" rx="17" ry="13" fill="#d4ac80"/>
    <ellipse cx="80" cy="100" rx="7.5" ry="5.5" fill="#2b1a12"/><circle cx="77.5" cy="98.5" r="1.6" fill="#fff" opacity=".7"/>
    <circle cx="68" cy="82" r="4.2" fill="#24150e"/><circle cx="92" cy="82" r="4.2" fill="#24150e"/>
    <circle cx="69.3" cy="80.6" r="1.3" fill="#fff"/><circle cx="93.3" cy="80.6" r="1.3" fill="#fff"/>
    <path d="M63 77l-3-3M97 77l3-3" stroke="#24150e" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M74 113q6 4 12 0" stroke="#7a4a2c" stroke-width="2" stroke-linecap="round" fill="none"/>
    <path d="M54 125q26 12 52 0v8q-26 12-52 0z" fill="#c8323f"/>
    <circle cx="80" cy="141" r="7.5" fill="${gold}"/><path d="M80 141v5" stroke="#8a6a2a" stroke-width="2" stroke-linecap="round"/>`,
  snowman: id => `${glow(id, '#3d6c94')}
    <circle cx="80" cy="94" r="31" fill="#f7f9fc"/>
    <path d="M58 116a31 31 0 0 0 51-8 34 34 0 0 1-51 8z" fill="#d6e2ee"/>
    <ellipse cx="80" cy="64" rx="35" ry="6.5" fill="#15151b"/>
    <rect x="59" y="25" width="42" height="39" rx="3" fill="#15151b"/>
    <rect x="59" y="51" width="42" height="8" fill="#c8323f"/>
    <path d="M90 55c3-7 10-8 14-6-3 6-9 8-14 6zM90 55c-2-7 1-12 6-14 1 6-1 11-6 14z" fill="#2f8a55"/>
    <circle cx="89" cy="54" r="2.6" fill="#d8283a"/><circle cx="93" cy="57" r="2.6" fill="#d8283a"/>
    <circle cx="70" cy="88" r="4.2" fill="#1b1b20"/><circle cx="90" cy="88" r="4.2" fill="#1b1b20"/>
    <path d="M80 96l26 4-26 4z" fill="#f08a2c"/><path d="M86 98v4M93 99v3" stroke="#c96a1c" stroke-width="1.2"/>
    <g fill="#1b1b20"><circle cx="67" cy="108" r="2.3"/><circle cx="73" cy="112" r="2.3"/><circle cx="80" cy="113.5" r="2.3"/>
      <circle cx="87" cy="112" r="2.3"/><circle cx="93" cy="108" r="2.3"/></g>
    <circle cx="62" cy="99" r="5" fill="#f2b3b3" opacity=".5"/><circle cx="98" cy="99" r="5" fill="#f2b3b3" opacity=".5"/>
    <path d="M48 122q32 14 64 0l2 12q-34 14-68 0z" fill="#c8323f"/>
    <path d="M58 127l-2 11M70 130l-1 11M82 131v11M94 130l1 11M106 127l2 11" stroke="${cream}" stroke-width="3"/>
    <path d="M98 132l10 22 9-4-8-20z" fill="#a82432"/>`,
};

let artId = 0;

export function portrait(role: Role): string {
  const id = `coup-${role}-${++artId}`;
  return `<svg class="coup-portrait" viewBox="0 0 160 160" aria-hidden="true">${portraits[role](id)}</svg>`;
}

function flake(cx: number, cy: number, r: number): string {
  const arms: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    const x = (d: number, turn = 0) => (cx + Math.cos(a + turn) * d).toFixed(1);
    const y = (d: number, turn = 0) => (cy + Math.sin(a + turn) * d).toFixed(1);
    arms.push(`M${cx} ${cy}L${x(r)} ${y(r)}`);
    for (const at of [0.45, 0.7]) {
      const bx = cx + Math.cos(a) * r * at;
      const by = cy + Math.sin(a) * r * at;
      const len = r * (at === 0.45 ? 0.32 : 0.22);
      for (const side of [-1, 1]) {
        const b = a + side * 0.75;
        arms.push(`M${bx.toFixed(1)} ${by.toFixed(1)}L${(bx + Math.cos(b) * len).toFixed(1)} ${(by + Math.sin(b) * len).toFixed(1)}`);
      }
    }
  }
  return `<path d="${arms.join('')}" stroke="${gold}" stroke-width="2.2" stroke-linecap="round" fill="none"/>`;
}

const backArt = `<svg class="coup-back-art" viewBox="0 0 100 140" aria-hidden="true">
  <rect x="5" y="5" width="90" height="130" rx="7" fill="none" stroke="${gold}" stroke-opacity=".55" stroke-width="1.2"/>
  <rect x="10" y="10" width="80" height="120" rx="5" fill="none" stroke="${gold}" stroke-opacity=".25" stroke-width=".8"/>
  <g stroke="${gold}" stroke-opacity=".12" stroke-width=".8">${Array.from({ length: 9 }, (_, i) =>
    `<path d="M${10 + i * 10} 10l-10 12M${10 + i * 10} 10l10 12"/>`).join('')}</g>
  <circle cx="50" cy="70" r="24" fill="#0b1226" stroke="${gold}" stroke-opacity=".6" stroke-width="1"/>
  ${flake(50, 70, 18)}
  <circle cx="50" cy="70" r="3" fill="${gold}"/>
</svg>`;

export function cardBack(): string {
  return backArt;
}

export function cardFace(role: Role, extra = ''): string {
  return `<div class="coup-face" style="--card:${roleInfo[role].colour}">${portrait(role)}<span class="coup-face-name">${roleInfo[role].name}</span>${extra}</div>`;
}

export const sackArt = `<svg class="coup-sack-art" viewBox="0 0 160 160" aria-hidden="true">
  <path d="M38 72c-12 38-2 70 42 72 44-2 54-34 42-72-12-9-72-9-84 0z" fill="#7a2e2a"/>
  <path d="M38 72c-12 38-2 70 42 72-26-6-36-34-30-70z" fill="#5e2220"/>
  <path d="M52 70c4-18 16-24 28-20 12-4 24 2 28 20-18 6-38 6-56 0z" fill="#93403a"/>
  <path d="M58 64c8 4 36 4 44 0" stroke="#5e2220" stroke-width="2" fill="none"/>
  <path d="M54 72q26 8 52 0" stroke="${gold}" stroke-width="4" stroke-linecap="round" fill="none"/>
  <path d="M100 74c8 6 10 14 6 22M104 74c10 2 16 8 16 16" stroke="${gold}" stroke-width="3" stroke-linecap="round" fill="none"/>
  <path d="M58 100l8-8M68 120l6-6M96 112l8-6" stroke="#9b4a40" stroke-width="2" stroke-dasharray="2 3" stroke-linecap="round"/>
  <path d="M74 104l6-10 6 10-6 10z" fill="${gold}" opacity=".85"/>
</svg>`;

export const coin = '<span class="coup-coin" aria-hidden="true"></span>';
