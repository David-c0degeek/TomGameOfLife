'use strict';

// Animated diagrams for the science facts. ART maps a fact's art key to the inside of a 320 × 200
// SVG. The animations are SVG <animate> elements, so they loop with no script running.

const loop = (attribute, values, seconds, extra = '') => `<animate attributeName="${attribute}" values="${values}" dur="${seconds}s" repeatCount="indefinite" ${extra}/>`;
// additive="sum" keeps the element's own transform and moves it from there.
const sway = (values, seconds, type = 'translate', extra = '') => `<animateTransform attributeName="transform" type="${type}" values="${values}" dur="${seconds}s" repeatCount="indefinite" additive="sum" ${extra}/>`;
const spin = (x, y, seconds) => sway(`0 ${x} ${y};360 ${x} ${y}`, seconds, 'rotate');
const glide = (path, seconds, extra = '') => `<animateMotion path="${path}" dur="${seconds}s" repeatCount="indefinite" ${extra}/>`;
const label = (x, y, text, extra = '') => `<text x="${x}" y="${y}" ${extra}>${text}</text>`;
const bg = color => `<rect width="320" height="200" fill="${color}"/>`;
const late = (index, step) => `begin="-${(index * step).toFixed(2)}s"`;

// Fades the parent in at start and out at end, as fractions of a cycle of the given seconds.
function during(start, end, seconds, low = 0) {
  const keys = [[0, low], [start, low], [Math.min(start + 0.03, end), 1], [Math.max(end - 0.03, start + 0.03), 1], [end, low], [1, low]]
    .filter((key, i, all) => i === 0 || key[0] > all[i - 1][0]);
  return loop('opacity', keys.map(key => key[1]).join(';'), seconds, `keyTimes="${keys.map(key => key[0]).join(';')}"`);
}

function stars(count) {
  let seed = 7;
  const next = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  return Array.from({ length: count }, () => `<circle cx="${(next() * 320).toFixed(1)}" cy="${(next() * 200).toFixed(1)}" r="${(0.4 + next()).toFixed(1)}" fill="#cfe3ff" opacity="0.7"/>`).join('');
}

// Puffs that rise from (x, y), grow and fade.
function puffs(x, y, color, top, size) {
  return [0, 1, 2, 3].map(i => `<circle cx="${x}" fill="${color}">${loop('cy', `${y};${top}`, 4, late(i, 1))}${loop('r', `${size / 4};${size}`, 4, late(i, 1))}${loop('opacity', '0.85;0', 4, late(i, 1))}</circle>`).join('');
}

function trilobite(x, y, size) {
  return `<g transform="translate(${x} ${y}) scale(${size})"><ellipse rx="14" ry="9" fill="#c9a27c"/><ellipse cx="9" rx="6" ry="8.5" fill="#a9825c"/><path d="M-12 -4H5M-13 0H5M-12 4H5M-13 -2.5H5M-13 2.5H5" stroke="#7d5c3c" stroke-width="0.8"/><circle cx="10" cy="-4" r="1.8" fill="#222"/><circle cx="10" cy="4" r="1.8" fill="#222"/></g>`;
}

function anomalocaris(x, y, size) {
  const flaps = [-18, -11, -4, 3, 10].map(fx => `<ellipse cx="${fx}" cy="-7" rx="5" ry="4"/><ellipse cx="${fx}" cy="7" rx="5" ry="4"/>`).join('');
  return `<g transform="translate(${x} ${y}) scale(${size})"><g>${sway('0 0;0 -0.8;0 0', 2)}<g fill="#e5937c">${flaps}</g><path d="M-24 0L-32 -6L-30 0L-32 6Z" fill="#c76a52"/><ellipse rx="24" ry="6" fill="#d9826b"/><ellipse cx="22" rx="6" ry="5" fill="#c76a52"/><path d="M19 -4L20 -8M19 4L20 8" stroke="#a8473f"/><path d="M26 -3q8 -2 8 -8q0 -4 -4 -3M26 3q8 2 8 8q0 4 -4 3" stroke="#a8473f" stroke-width="2" fill="none"/><circle cx="20" cy="-8" r="2.2" fill="#222"/><circle cx="20" cy="8" r="2.2" fill="#222"/></g></g>`;
}

function fish(x, y, size, color) {
  return `<g transform="translate(${x} ${y}) scale(${size})"><path d="M-9 0L-16 -6L-16 6Z" fill="${color}"/><ellipse rx="10" ry="5.5" fill="${color}"/><circle cx="5" cy="-1.5" r="1.3" fill="#10242c"/></g>`;
}

function ventScene(submarine) {
  return bg('#061d30')
    + '<path d="M0 172Q80 160 160 170T320 166V200H0Z" fill="#2c2520"/><path d="M138 172L150 92H170L184 172Z" fill="#3a302a"/><path d="M146 120H172M144 140H176" stroke="#251e1a" stroke-width="2"/>'
    + puffs(160, 90, '#5a4f4c', 5, 24)
    + [[110, 166], [205, 162], [122, 150], [225, 172]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" fill="#8dedbb" stroke="#d9ffe9">${loop('r', '2;4;2', 1.6 + i * 0.4)}</circle>`).join('')
    + (submarine
      ? `<g>${sway('80 0;0 0;0 0;80 0', 9, 'translate', 'keyTimes="0;0.35;0.8;1"')}<polygon points="236,66 182,96 182,116 236,78" fill="#ffe9a0" opacity="0.25"/><ellipse cx="262" cy="70" rx="28" ry="13" fill="#f2f2f2"/><rect x="252" y="50" width="16" height="10" rx="3" fill="#d94f3a"/><circle cx="237" cy="72" r="4" fill="#ffe9a0"/><text x="262" y="102">Alvin, 1977</text></g>`
      : label(240, 40, 'hot water: about 400 °C') + label(70, 138, 'first cells?'))
    + label(160, 192, submarine ? 'A submarine finds hot chimneys on the sea floor' : 'Hot, mineral-rich water pours out');
}

const EXTINCTION_SCENES = {
  ice: '<rect width="320" height="118" fill="#9cc7e0"/>'
    + `<rect width="320" fill="#1a5f8a">${loop('y', '50;50;85;85', 8, 'keyTimes="0;0.2;0.6;1"')}${loop('height', '68;68;33;33', 8, 'keyTimes="0;0.2;0.6;1"')}</rect>`
    + `<rect height="118" fill="#f2f8fc">${loop('width', '0;0;150;150', 8, 'keyTimes="0;0.2;0.6;1"')}</rect>`
    + Array.from({ length: 10 }, (_, i) => `<circle cx="${20 + i * 31}" r="2" fill="#fff">${loop('cy', '0;118', 3, late(i, 0.31))}</circle>`).join(''),
  reef: '<rect width="320" height="118" fill="#14506e"/>'
    + [[50, '#f59ac9'], [110, '#f7ce8c'], [170, '#c9a0f5'], [230, '#7cc4f5'], [285, '#f08b7c']].map(([x, color]) =>
      `<g fill="${color}" stroke="${color}">${loop('fill', `${color};${color};#efe9de;#7d7a72`, 8, 'keyTimes="0;0.2;0.45;1"')}${loop('stroke', `${color};${color};#efe9de;#7d7a72`, 8, 'keyTimes="0;0.2;0.45;1"')}<path d="M${x} 118V80M${x} 98L${x - 14} 70M${x} 92L${x + 14} 66" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="${x - 14}" cy="68" r="6"/><circle cx="${x + 14}" cy="64" r="6"/><circle cx="${x}" cy="78" r="6"/></g>`).join(''),
  volcano: `<rect width="320" height="118">${loop('fill', '#5a6a7a;#8a2a1a;#5a6a7a', 6)}</rect>`
    + '<path d="M20 118L70 60H90L140 118ZM170 118L215 70H230L275 118Z" fill="#3a2a22"/>'
    + [80, 222].map((x, v) => [0, 1, 2].map(i => `<circle cx="${x}" r="4" fill="#ff7a2a">${loop('cy', `60;${20 + i * 8};60`, 1.4, late(i + v, 0.45))}${loop('cx', `${x};${x + (i - 1) * 25}`, 1.4, late(i + v, 0.45))}</circle>`).join('')).join('')
    + `<rect x="296" y="12" width="12" height="90" rx="6" fill="#10242c" stroke="#e9f4ed"/><rect x="299" width="6" fill="#f05c45">${loop('y', '80;20;20', 8, 'keyTimes="0;0.6;1"')}${loop('height', '20;80;80', 8, 'keyTimes="0;0.6;1"')}</rect>`,
  asteroid: `<rect width="320" height="118">${loop('fill', '#6f9ac0;#6f9ac0;#2a2a30;#2a2a30', 8, 'keyTimes="0;0.25;0.35;1"')}</rect>`
    + '<rect y="96" width="320" height="22" fill="#6b5a3a"/>'
    + `<g>${glide('M330 -20L170 96', 8, 'keyPoints="0;1;1" keyTimes="0;0.25;1" calcMode="linear"')}${during(0, 0.26, 8)}<path d="M0 0L40 -26L34 -18Z" fill="#ffb347" opacity="0.7"/><circle r="9" fill="#6b5a4a"/></g>`
    + `<circle cx="170" cy="96" fill="#fff4c4">${loop('r', '0;0;170;170', 8, 'keyTimes="0;0.25;0.4;1"')}${loop('opacity', '0;0;1;0;0', 8, 'keyTimes="0;0.25;0.27;0.45;1"')}</circle>`
    + `<ellipse cx="170" cy="80" fill="#4a4448">${loop('rx', '0;0;200;200', 8, 'keyTimes="0;0.3;0.6;1"')}${loop('ry', '0;0;50;50', 8, 'keyTimes="0;0.3;0.6;1"')}</ellipse>`
};

// A scene, then a crowd of 20 species. lost of them fade out; the survivors are ringed.
function extinction(scene, lost, caption) {
  const crowd = Array.from({ length: 20 }, (_, i) => {
    const x = 34 + i % 10 * 28;
    const y = 132 + Math.floor(i / 10) * 24;
    const order = i * 7 % 20;
    const at = 0.3 + order / 20 * 0.4;
    if (order < lost) return `<g>${loop('opacity', '1;1;0.15;0.15', 8, `keyTimes="0;${at.toFixed(2)};${(at + 0.04).toFixed(2)};1"`)}${fish(x, y, 0.9, '#cfe3e8')}</g>`;
    return fish(x, y, 0.9, '#cfe3e8') + `<circle cx="${x}" cy="${y}" r="13" fill="none" stroke="#9ae6b1" stroke-width="2">${during(0.75, 1, 8)}</circle>`;
  }).join('');
  // The nested <svg> keeps the scene out of the crowd below it.
  return bg('#10242c') + `<svg width="320" height="118">${EXTINCTION_SCENES[scene]}</svg>` + crowd + label(160, 194, caption);
}

function highlight(part, seconds) {
  return during(part / 3, (part + 1) / 3, seconds, 0.25);
}

const ART = {
  accrete: bg('#050b16') + stars(40)
    + `<circle cx="160" cy="100" fill="#ff8a3d" opacity="0.25">${loop('r', '10;55;55', 6, 'keyTimes="0;0.85;1"')}</circle>`
    + `<circle cx="160" cy="100" fill="#8a6a55">${loop('r', '6;40;40', 6, 'keyTimes="0;0.85;1"')}</circle>`
    + Array.from({ length: 9 }, (_, i) => {
      const points = Array.from({ length: 13 }, (_, k) => {
        const t = k / 12;
        const angle = i * 0.7 + t * 4;
        const reach = 150 * (1 - t) + 6;
        return (160 + Math.cos(angle) * reach).toFixed(1) + ' ' + (100 + Math.sin(angle) * reach * 0.7).toFixed(1);
      });
      return `<polygon points="-4,-3 3,-4 5,2 -2,4" fill="#b39a85">${glide('M' + points.join(' L'), 2.4, late(i, 0.27))}</polygon>`;
    }).join('')
    + label(160, 190, 'Dust and rocks crash and stick together'),

  magma: bg('#090509') + stars(25)
    + `<circle cx="160" cy="95" fill="#ff6a2a" opacity="0.2">${loop('r', '72;80;72', 3)}</circle><circle cx="160" cy="95" r="64" fill="#a3301b"/>`
    + [[140, 70, 9], [185, 80, 7], [150, 115, 8], [180, 120, 6], [125, 95, 6], [200, 100, 5], [165, 55, 5]].map(([x, y, r], i) =>
      `<circle cx="${x}" cy="${y}" fill="#ffb347">${loop('r', `${r * 0.4};${r};${r * 0.4}`, 2 + i * 0.3)}${loop('fill', '#ff7a2a;#ffe27a;#ff7a2a', 2 + i * 0.3)}</circle>`).join('')
    + '<path d="M110 80Q140 90 150 70M170 140Q180 120 205 125M120 120Q130 105 145 108" stroke="#4a140c" stroke-width="3" fill="none"/>'
    + label(160, 188, 'A whole planet of red-hot magma'),

  steam: bg('#2a2230')
    + `<rect y="168" width="320" height="32" fill="#3b2c24"/><path d="M95 170L148 108H172L225 170Z" fill="#5d4637"/><ellipse cx="160" cy="108" rx="12" ry="3.5" fill="#ff7a2a">${loop('fill', '#ff7a2a;#ffd27a;#ff7a2a', 1.2)}</ellipse>`
    + puffs(160, 104, '#c9d2d6', 14, 26)
    + [['H₂O', 80], ['CO₂', 235], ['N₂', 115], ['SO₂', 205]].map(([gas, x], i) => `<text x="${x}" class="big">${gas}${loop('y', '150;30', 5, late(i, 1.25))}${loop('opacity', '0;1;1;0', 5, late(i, 1.25))}</text>`).join('')
    + '<g transform="translate(284 40)"><text y="5" class="big">O₂</text><circle r="16" fill="none" stroke="#f08b7c" stroke-width="3"/><path d="M-11 11L11 -11" stroke="#f08b7c" stroke-width="3"/></g>'
    + label(160, 192, 'Volcano gases make the first air: no oxygen'),

  rain: bg('#3a4450')
    + `<g fill="#7d8894">${sway('0 0;12 0;0 0', 8)}<ellipse cx="90" cy="30" rx="70" ry="22"/><ellipse cx="200" cy="25" rx="80" ry="24"/><ellipse cx="290" cy="35" rx="50" ry="18"/></g>`
    + Array.from({ length: 18 }, (_, i) => `<line x1="${10 + i * 17.5}" y1="45" x2="${7 + i * 17.5}" y2="57" stroke="#a9d4ff" stroke-width="1.5">${sway('0 0;-10 120', 0.9, 'translate', `begin="-${(i * 0.37 % 0.9).toFixed(2)}s"`)}</line>`).join('')
    + '<path d="M0 160Q40 140 80 165T160 160T240 168T320 150V200H0Z" fill="#5a4636"/>'
    + `<rect width="320" fill="#2f7fc0" opacity="0.85">${loop('y', '200;158;158', 8, 'keyTimes="0;0.8;1"')}${loop('height', '0;42;42', 8, 'keyTimes="0;0.8;1"')}</rect>`
    + '<polygon points="272,146 280,132 288,146 280,160" fill="#f5a3c7" stroke="#fff"/>' + label(280, 126, 'zircon')
    + label(110, 192, 'Rain fills the first oceans'),

  cycle: bg('#174a66')
    + `<g transform="translate(42 40)"><circle r="18" fill="#ffd84d"/><g stroke="#ffd84d" stroke-width="2">${spin(0, 0, 12)}${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<line x1="24" x2="31" transform="rotate(${a})"/>`).join('')}</g></g>`
    + '<rect y="150" width="200" height="50" fill="#2f7fc0"/><path d="M170 200L250 92L330 200Z" fill="#5f7d4a"/><path d="M236 112L250 92L264 112L257 108L250 114L243 108Z" fill="#f2f6f8"/>'
    + `<g fill="#e8eef2">${sway('0 0;-8 0;0 0', 6)}<ellipse cx="215" cy="40" rx="38" ry="14"/><ellipse cx="240" cy="32" rx="26" ry="14"/></g>`
    + [70, 110, 150].map(x => `<path d="M${x} 148q-8 -20 0 -40q8 -20 0 -40" class="flow" stroke="#d7efff"/>`).join('')
    + Array.from({ length: 6 }, (_, i) => `<line x1="${200 + i * 9}" y1="56" x2="${198 + i * 9}" y2="64" stroke="#a9d4ff" stroke-width="1.5">${sway('0 0;-6 50', 0.8, 'translate', late(i, 0.13))}</line>`).join('')
    + '<path d="M262 150Q230 170 196 160" class="flow" stroke="#4fa8e8"/>'
    + label(110, 64, 'evaporation') + label(290, 78, 'rain') + label(240, 192, 'river') + label(80, 186, 'sea'),

  ice: bg('#03060d') + stars(40)
    + `<circle cx="110" cy="100" r="82" fill="#e4f4ff"/><circle cx="110" cy="100" r="70" fill="#2a6fb0"/><circle cx="110" cy="100" r="50" fill="#6b4a3a"/><circle cx="110" cy="100" fill="#ff7a2a">${loop('r', '24;28;24', 2)}</circle>`
    + [0, 60, 120, 180, 240, 300].map((a, i) => `<g transform="translate(110 100) rotate(${a})"><path d="M-4 -4L2 0L-4 4" stroke="#ffb347" stroke-width="2.5" fill="none">${sway('30 0;66 0', 2.5, 'translate', late(i, 0.4))}${loop('opacity', '1;0', 2.5, late(i, 0.4))}</path></g>`).join('')
    + '<path d="M164 46L200 36M170 84L200 84M140 118L200 132" stroke="#e9f4ed"/>'
    + label(204, 40, 'ice shell', 'class="left"') + label(204, 88, 'liquid ocean', 'class="left"') + label(204, 136, 'hot rock and core', 'class="left"')
    + label(110, 196, 'Ice on top, warm sea below'),

  vents: ventScene(false),
  alvin: ventScene(true),

  stromatolite: bg('#2e86a8') + '<rect width="320" height="34" fill="#9fd8ec"/><rect y="170" width="320" height="30" fill="#c9b27c"/>'
    + [70, 160, 250].map(cx => [4, 3, 2, 1, 0].map(k => {
      const r = 14 + k * 8;
      return `<path d="M${cx - r} 172A${r} ${r * 0.9} 0 0 1 ${cx + r} 172Z" fill="${k % 2 ? '#8d7b55' : '#6f5f40'}">${during(0.05 + k * 0.14, 1, 8)}</path>`;
    }).join('')).join('')
    + label(160, 22, 'Stromatolites: rock layers built by microbes') + label(160, 192, 'The oldest fossils: 3.5 billion years old'),

  cells: bg('#10242c')
    + '<g fill="#e9c4a8"><circle cx="60" cy="52" r="16"/><path d="M38 190V100Q38 76 60 76Q82 76 82 100V190Z"/></g><path d="M80 110L120 100" stroke="#e9f4ed" stroke-dasharray="3 3"/>'
    + '<circle cx="175" cy="95" r="55" fill="#3a1f2a" stroke="#e9f4ed" stroke-width="4"/>'
    + [[175, 95], [150, 80], [200, 80], [150, 110], [200, 110], [175, 65], [175, 125]].map(([x, y], i) =>
      `<ellipse cx="${x}" cy="${y}" rx="13" ry="12" fill="#f2a2b8" stroke="#c96a86" stroke-width="2"/><circle cx="${x}" cy="${y}" fill="#7a3550">${loop('r', '3.5;4.5;3.5', 2, late(i, 0.3))}</circle>`).join('')
    + label(175, 172, 'You: about 30 trillion cells')
    + `<ellipse cx="283" cy="80" rx="13" ry="7" fill="#8dedbb">${sway('0 0;-9 0;-9 0', 4, 'translate', 'keyTimes="0;0.6;1"')}</ellipse><ellipse cx="283" cy="80" rx="13" ry="7" fill="#8dedbb">${sway('0 0;9 0;9 0', 4, 'translate', 'keyTimes="0;0.6;1"')}</ellipse>`
    + label(283, 110, 'A bacterium:') + label(283, 126, 'just 1 cell'),

  symbiosis: bg('#0d3a46')
    + '<ellipse cx="180" cy="100" rx="105" ry="70" fill="#8dedbb" fill-opacity="0.18" stroke="#8dedbb" stroke-width="4"/><circle cx="215" cy="92" r="24" fill="#3f9b7a"/><circle cx="220" cy="86" r="7" fill="#9fdcc0"/>'
    + `<g><animateMotion path="M20 60L140 115" dur="7s" repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;0.4;1" calcMode="linear"/><rect x="-18" y="-9" width="36" height="18" rx="9" fill="#f4a261"/><path d="M-12 0l4 -5l4 10l4 -10l4 10l4 -5" stroke="#9c4f1f" stroke-width="1.5" fill="none">${during(0.5, 1, 7)}</path></g>`
    + `<text x="60" y="30">a bacterium${during(0, 0.42, 7)}</text>` + label(215, 136, 'nucleus')
    + `<text x="160" y="192">It becomes a mitochondrion: a power station${during(0.5, 1, 7)}</text>`,

  oxygen: `<rect width="320" height="110">${loop('fill', '#8a6440;#8a6440;#4a9be0;#4a9be0', 10, 'keyTimes="0;0.2;0.8;1"')}</rect><rect y="110" width="320" height="90" fill="#1d5f7a"/>`
    + Array.from({ length: 16 }, (_, i) => `<circle cx="${12 + i * 19}" cy="186" r="7" fill="#3fae6a" stroke="#1f6e3e"/>`).join('')
    + Array.from({ length: 8 }, (_, i) => `<circle cx="${25 + i * 33}" r="3.5" fill="none" stroke="#d7efff" stroke-width="1.5">${loop('cy', '178;112', 3, late(i, 0.37))}</circle>`).join('')
    + `<rect x="282" y="20" width="22" height="80" rx="4" fill="#10242c" stroke="#e9f4ed"/><rect x="285" width="16" fill="#9ae6b1">${loop('y', '97;97;40;40', 10, 'keyTimes="0;0.2;0.8;1"')}${loop('height', '0;0;57;57', 10, 'keyTimes="0;0.2;0.8;1"')}</rect>`
    + label(293, 14, 'O₂') + label(140, 60, 'Oxygen bubbles change the air') + label(140, 166, 'cyanobacteria'),

  cambrian: bg('#134a6e') + '<path d="M0 172Q160 160 320 174V200H0Z" fill="#c9b27c"/>'
    + `<g>${during(0.05, 1, 9)}<path d="M30 172L24 130Q36 124 48 130L42 172Z" fill="#e0a85a"/><path d="M26 140H46M25 152H47" stroke="#b07a35"/></g>`
    + `<g>${during(0.2, 1, 9)}${trilobite(95, 160, 1.3)}</g>`
    + `<g>${during(0.35, 1, 9)}<g>${sway('0 0;0 -10;0 0', 3)}<path d="M140 70Q160 40 180 70Z" fill="#d9b8ff" fill-opacity="0.8"/><path d="M146 70q-3 15 2 30M160 70q3 15 -2 34M174 70q-3 15 2 30" stroke="#d9b8ff" fill="none"/></g></g>`
    + `<g>${during(0.5, 1, 9)}${anomalocaris(245, 95, 1.3)}</g>`
    + `<g>${during(0.65, 1, 9)}<path d="M250 176q8 -14 16 0t16 0" stroke="#d97a8a" stroke-width="5" fill="none" stroke-linecap="round"/></g>`
    + `<g>${during(0.75, 1, 9)}${trilobite(170, 182, 0.9)}</g>`
    + label(160, 22, '538 million years ago: animals everywhere!'),

  anomalocaris: bg('#134a6e') + anomalocaris(162, 78, 4.2)
    + '<path d="M30 150H290" stroke="#e9f4ed" stroke-width="2"/>'
    + [0, 1, 2, 3, 4].map(k => `<path d="M${30 + k * 65} 144V156" stroke="#e9f4ed" stroke-width="2"/><text x="${30 + k * 65}" y="172">${k * 10}${k === 4 ? ' cm' : ''}</text>`).join('')
    + trilobite(62, 134, 0.7)
    + label(160, 194, 'Anomalocaris: 40 cm. Most animals: finger-sized'),

  trilobite: bg('#134a6e') + trilobite(85, 100, 4.5)
    + '<path d="M130 82L190 60M130 82L190 128" stroke="#e9f4ed" stroke-dasharray="3 3"/><circle cx="240" cy="95" r="55" fill="#0b1f26" stroke="#e9f4ed" stroke-width="3"/>'
    + Array.from({ length: 49 }, (_, i) => {
      const row = Math.floor(i / 7) - 3;
      const x = 240 + (i % 7 - 3) * 15 + (row % 2 ? 7.5 : 0);
      const y = 95 + row * 13;
      return Math.hypot(x - 240, y - 95) > 46 ? '' : `<circle cx="${x}" cy="${y}" r="6.5" fill="#bfe6ff" stroke="#5f9fc0">${loop('fill-opacity', '0.5;1;0.5', 2.5, late(i, 0.17))}</circle>`;
    }).join('')
    + '<path d="M320 0L262 60M320 30L270 80M300 0L250 50" class="flow" stroke="#ffe27a"/>'
    + label(160, 192, 'Eyes with lenses made of crystal'),

  dunkleosteus: bg('#0f3d5c')
    + '<path d="M20 80L2 56L10 80L2 104Z" fill="#5a6f80"/><path d="M20 80Q60 58 140 54Q200 46 245 60L262 78L245 98Q200 108 140 104Q60 100 20 80Z" fill="#6f8798"/><path d="M178 50Q230 44 262 78L236 80Q210 68 178 72Z" fill="#3c4f5e"/><circle cx="232" cy="64" r="4" fill="#f2f2f2"/><circle cx="233" cy="64" r="2" fill="#111"/>'
    + `<path d="M262 80L240 98L205 92L236 82Z" fill="#3c4f5e">${sway('0 210 88;18 210 88;0 210 88;0 210 88', 3, 'rotate', 'keyTimes="0;0.1;0.25;1"')}</path>`
    + '<g fill="#e9c4a8"><circle cx="292" cy="101" r="9"/><path d="M282 175V122Q282 112 292 112Q302 112 302 122V175Z"/></g>'
    + '<path d="M2 130H262M2 124V136M262 124V136" stroke="#e9f4ed"/>' + label(132, 150, 'Dunkleosteus: about 4 m') + label(280, 194, 'child: 1.3 m'),

  finArm: bg('#10242c')
    + '<ellipse cx="85" cy="95" rx="72" ry="38" fill="#7cc4f5" fill-opacity="0.25" stroke="#7cc4f5"/><path d="M178 80Q240 70 275 78L312 70V120L275 112Q240 118 178 110Z" fill="#e9c4a8" fill-opacity="0.25" stroke="#e9c4a8"/>'
    + `<g fill="#f4a261">${highlight(0, 9)}<rect x="20" y="90" width="48" height="10" rx="5"/><rect x="180" y="90" width="52" height="10" rx="5"/></g>`
    + `<g fill="#72b2fa">${highlight(1, 9)}<rect x="70" y="82" width="34" height="8" rx="4"/><rect x="70" y="100" width="34" height="8" rx="4"/><rect x="234" y="84" width="36" height="7" rx="3.5"/><rect x="234" y="99" width="36" height="7" rx="3.5"/></g>`
    + `<g stroke="#9ae6b1" stroke-width="4" stroke-linecap="round" fill="none">${highlight(2, 9)}<path d="M108 80L140 68M108 88L146 82M108 96L148 96M108 104L146 110M108 112L140 124M274 84l4 -2M274 92h4M274 100h4M274 108l4 2M282 80L306 72M283 88L308 84M283 96L310 96M283 104L308 108M282 112L304 120"/></g>`
    + label(85, 154, 'fish fin') + label(245, 154, 'your arm')
    + ['1 bone', '2 bones', 'lots of little bones'].map((text, k) => `<text x="160" y="186" class="big">${text}${during(k / 3, (k + 1) / 3, 9)}</text>`).join(''),

  tiktaalik: bg('#8fc6dc') + '<rect y="118" width="170" height="82" fill="#2f7fc0"/><path d="M150 200V128Q200 112 320 118V200Z" fill="#7a5a3a"/>'
    + `<g>${sway('0 0;0 -8;0 0', 2.4)}<path d="M40 130Q60 112 120 110Q180 104 220 116L236 124L218 134Q180 140 120 138Q60 140 40 130Z" fill="#8a9a5b"/><path d="M40 130L20 118L26 130L20 142Z" fill="#7a8a4b"/><circle cx="214" cy="114" r="3" fill="#111"/><path d="M175 134L184 150L196 150M110 138L116 152" stroke="#6a7a3b" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`
    + '<path d="M200 80V108M130 80V112M240 160L198 150" stroke="#10242c"/>'
    + label(200, 74, 'a neck') + label(130, 74, 'lungs') + label(268, 174, 'wrist bones') + label(160, 22, 'A fish that could do push-ups'),

  crawl: bg('#6b7f3a') + '<ellipse cx="75" cy="130" rx="62" ry="28" fill="#3d6e7a"/><ellipse cx="250" cy="130" rx="60" ry="28" fill="#2f86c0"/>'
    + [0, 1, 2, 3].map(i => `<circle cx="${225 + i * 15}" r="2.5" fill="none" stroke="#d7efff">${loop('cy', '150;112', 2, late(i, 0.5))}</circle>`).join('')
    + `<g>${glide('M80 130Q165 95 245 130', 6, 'keyPoints="0;0;1;1" keyTimes="0;0.2;0.8;1" calcMode="linear" rotate="auto"')}<path d="M-16 0L-28 0" stroke="#c9a27c" stroke-width="3"/><path d="M8 -4l4 -7M8 4l4 7M-6 -4l-4 -7M-6 4l-4 7" stroke="#a9825c" stroke-width="3"/><ellipse rx="16" ry="5" fill="#c9a27c"/><circle cx="12" cy="-2" r="1.5" fill="#111"/></g>`
    + label(160, 80, 'gulp air!') + label(75, 176, 'not much oxygen') + label(250, 176, 'a fresh pool') + label(160, 22, 'Crawling to a better pool'),

  dinos: '<rect width="160" height="200" fill="#7cc0e0"/><rect x="160" width="160" height="200" fill="#0c1830"/><rect y="165" width="160" height="35" fill="#6b8a3a"/><rect x="160" y="165" width="160" height="35" fill="#233a22"/><circle cx="30" cy="30" r="14" fill="#ffd84d"/><circle cx="290" cy="30" r="12" fill="#f2f2e0"/><circle cx="284" cy="26" r="12" fill="#0c1830"/>'
    + '<circle cx="200" cy="20" r="1" fill="#fff"/><circle cx="240" cy="50" r="1" fill="#fff"/><circle cx="180" cy="70" r="1" fill="#fff"/><circle cx="265" cy="80" r="1" fill="#fff"/>'
    + `<g fill="#3d5a3a">${sway('0 0;0 -3;0 0', 0.8)}<path d="M45 105Q15 95 4 78Q20 92 48 112Z"/><ellipse cx="78" cy="108" rx="36" ry="17"/><path d="M104 100L120 76L146 72L148 82L128 86L116 112Z"/><circle cx="136" cy="78" r="1.6" fill="#fff"/></g>`
    + `<g stroke="#3d5a3a" stroke-width="7" stroke-linecap="round"><path d="M70 118L64 164">${sway('-10 70 118;10 70 118;-10 70 118', 0.8, 'rotate')}</path><path d="M88 118L94 164">${sway('10 88 118;-10 88 118;10 88 118', 0.8, 'rotate')}</path></g>`
    + '<path d="M262 166Q268 140 290 132M270 166Q285 150 305 150M262 166Q250 145 238 140" stroke="#2f6a3a" stroke-width="4" fill="none"/>'
    + `<ellipse cx="240" cy="158" rx="14" ry="7" fill="#8a6a4a"/><circle cx="254" cy="152" r="6" fill="#8a6a4a"/><path d="M226 158q-12 2 -16 -6" stroke="#8a6a4a" stroke-width="2" fill="none"/><circle cx="256" cy="150" r="1.6" fill="#ffe27a">${loop('opacity', '1;1;0;1', 3, 'keyTimes="0;0.9;0.95;1"')}</circle>`
    + label(80, 190, 'Day: dinosaurs') + label(240, 190, 'Night: small mammals'),

  platypus: bg('#2f6f8a') + '<rect y="140" width="320" height="60" fill="#7a5a3a"/>'
    + '<g transform="translate(120 120)"><ellipse rx="45" ry="20" fill="#7a5030"/><path d="M-42 0Q-70 -10 -72 6Q-60 16 -40 10Z" fill="#5f3d22"/><path d="M40 -6Q70 -12 78 -2Q72 8 40 8Z" fill="#3b3b40"/><circle cx="34" cy="-8" r="2.5" fill="#111"/><path d="M-20 18l-6 10M20 18l6 10" stroke="#5f3d22" stroke-width="5" stroke-linecap="round"/></g>'
    + [0, 1].map(i => `<circle cx="${108 + i * 14}" r="2.5" fill="#fff">${loop('cy', '134;150', 1.6, late(i, 0.8))}${loop('opacity', '1;0', 1.6, late(i, 0.8))}</circle>`).join('')
    + `<g transform="translate(232 150)"><g>${sway('-8;8;-8', 1.5, 'rotate')}<ellipse cy="-14" rx="11" ry="14" fill="#f4efe2"/><path d="M-6 -16l4 4l3 -5l4 4" stroke="#8a7a60" fill="none">${during(0.5, 1, 6)}</path></g></g>`
    + label(232, 120, 'lays eggs') + label(115, 172, 'makes milk') + label(160, 22, 'The platypus: a mammal that lays eggs'),

  fire: bg('#0a0f1e') + stars(25) + '<rect y="160" width="320" height="40" fill="#2a2018"/>'
    + `<circle cx="150" cy="150" fill="#ff8a3d" opacity="0.18">${loop('r', '70;80;70', 1.4)}</circle>`
    + '<path d="M125 165L175 150M125 150L175 165" stroke="#6b4a2a" stroke-width="8" stroke-linecap="round"/>'
    + `<g transform="translate(150 158)">${[['#e2462b', 1, 0], ['#ff8a3d', 0.75, 0.2], ['#ffe27a', 0.45, 0.4]].map(([color, s, d]) =>
      `<path d="M-18 0Q-22 -30 0 -60Q22 -30 18 0Z" fill="${color}"><animateTransform attributeName="transform" type="scale" values="${s} ${s};${s * 1.1} ${s * 0.9};${s * 0.92} ${s * 1.12};${s} ${s}" dur="0.7s" begin="-${d}s" repeatCount="indefinite"/></path>`).join('')}</g>`
    + [0, 1, 2, 3, 4].map(i => `<circle r="1.6" fill="#ffb347">${glide(`M${146 + i * 2} 110q${(i - 2) * 10} -40 ${(i - 2) * 6} -80`, 2, late(i, 0.4))}${loop('opacity', '1;0', 2, late(i, 0.4))}</circle>`).join('')
    + `<g fill="#ffe27a">${sway('0 0;0 0;40 0;40 0', 6, 'translate', 'keyTimes="0;0.3;0.6;1"')}<circle cx="255" cy="128" r="3"/><circle cx="267" cy="128" r="3"/></g>`
    + label(160, 22, 'Fire gives warmth, light and cooked food') + label(268, 190, 'and scares hunters'),

  tools: bg('#3a3020') + '<rect y="150" width="320" height="50" fill="#5a4a30"/><polygon points="120,150 135,118 165,110 190,124 196,150" fill="#8d8a80"/>'
    + `<circle cx="186" cy="96" r="14" fill="#6f6a60">${sway('0 -50;0 0;0 -50', 1.6, 'translate', 'keyTimes="0;0.5;1"')}</circle>`
    + [[40, -35], [55, -10], [30, -50]].map(([dx, dy]) => `<polygon points="0,0 7,-3 9,4 2,6" fill="#b8b4a8"><animateMotion path="M190 114l${dx} ${dy}" dur="1.6s" repeatCount="indefinite" keyPoints="0;0;1" keyTimes="0;0.5;1" calcMode="linear"/>${loop('opacity', '0;0;1;0', 1.6, 'keyTimes="0;0.5;0.55;1"')}</polygon>`).join('')
    + label(160, 22, 'Hit one stone with another: sharp flakes!') + label(160, 186, 'The oldest tools: 3.3 million years old'),

  running: bg('#f2c46b') + '<circle cx="270" cy="35" r="20" fill="#fff2b0"/><rect y="160" width="320" height="40" fill="#c9a24a"/>'
    + `<g stroke="#4a3020" stroke-width="5" stroke-linecap="round" fill="none">${sway('0 0;0 -4;0 0', 0.5)}<circle cx="90" cy="88" r="8" fill="#4a3020"/><path d="M90 98L86 128M89 104L76 118M89 104L102 112"/><path d="M86 128L76 158">${sway('-25 86 128;25 86 128;-25 86 128', 0.5, 'rotate')}</path><path d="M86 128L96 158">${sway('25 86 128;-25 86 128;25 86 128', 0.5, 'rotate')}</path></g>`
    + [0, 1, 2].map(i => `<circle cx="${96 + i * 4}" r="2" fill="#4fa8e8">${loop('cy', '86;120', 1.2, late(i, 0.4))}${loop('opacity', '1;0', 1.2, late(i, 0.4))}</circle>`).join('')
    + `<g>${sway('40 0;0 0;0 0', 8, 'translate', 'keyTimes="0;0.5;1"')}<g fill="#a0602a"><ellipse cx="230" cy="125" rx="24" ry="10"/><path d="M248 120L258 100L266 102L256 124Z"/><ellipse cx="264" cy="100" rx="8" ry="5"/></g><path d="M262 96l-4 -14M266 96l2 -14" stroke="#4a3020" stroke-width="2"/><path d="M214 132V158M222 132V158M238 132V158M246 132V158" stroke="#a0602a" stroke-width="4"/><path d="M220 108q4 -6 0 -12t0 -12M234 108q4 -6 0 -12t0 -12" stroke="#e2462b" stroke-width="2" fill="none">${during(0.5, 1, 8)}</path></g>`
    + label(90, 186, 'we sweat to keep cool') + label(240, 186, 'it must stop and pant'),

  zone: bg('#050b16') + stars(30)
    + '<circle cx="30" cy="100" r="150" fill="#9ae6b1" fill-opacity="0.18"/><circle cx="30" cy="100" r="95" fill="#f08b7c" fill-opacity="0.2"/>'
    + '<circle cx="30" cy="100" r="30" fill="#ffd84d" opacity="0.25"/><circle cx="30" cy="100" r="22" fill="#ffd84d"/>'
    + [[65, 5, '#e2733b'], [122, 9, '#3a8fd8'], [190, 15, '#e8f2f8']].map(([r, seconds, color]) => `<circle cx="30" cy="100" r="${r}" fill="none" stroke="#ffffff22"/><g>${spin(30, 100, seconds)}<circle cx="${30 + r}" cy="100" r="7" fill="${color}"/></g>`).join('')
    + label(62, 188, 'too hot') + label(150, 188, 'just right') + label(266, 188, 'too cold'),

  lifetimes: bg('#050b16') + stars(20)
    + [[40, 10, '#ef5c45', 230, 'Red dwarf: trillions of years'], [95, 16, '#e9a43b', 150, 'Sun: about 10 billion years'], [150, 24, '#72b2fa', 24, 'Blue giant: about 10 million years']].map(([y, r, color, width, text]) =>
      `<circle cx="34" cy="${y}" r="${r}" fill="${color}"/><rect x="66" y="${y - 6}" height="12" rx="6" fill="${color}">${loop('width', `0;${width};${width}`, 6, 'keyTimes="0;0.6;1"')}</rect>` + label(66, y + 24, text, 'class="left"')).join(''),

  supernova: bg('#02040a') + stars(40)
    + `<circle cx="160" cy="100" fill="#72b2fa">${loop('r', '12;30;30;0;0', 6, 'keyTimes="0;0.4;0.42;0.45;1"')}</circle>`
    + `<circle cx="160" cy="100" fill="#fff">${loop('r', '0;0;160;160', 6, 'keyTimes="0;0.42;0.55;1"')}${loop('opacity', '0;0;1;0;0', 6, 'keyTimes="0;0.42;0.45;0.6;1"')}</circle>`
    + `<circle cx="160" cy="100" fill="none" stroke="#f7a35c" stroke-width="4">${loop('r', '0;0;120', 6, 'keyTimes="0;0.45;1"')}${loop('opacity', '0;0;1;0', 6, 'keyTimes="0;0.45;0.5;1"')}</circle>`
    + [['carbon', -1, -0.6], ['oxygen', 1, -0.6], ['iron', 0.3, 1]].map(([name, dx, dy]) => `<text class="big">${name}<animateMotion path="M160 104l${dx * 100} ${dy * 70}" dur="6s" repeatCount="indefinite" keyPoints="0;0;1;1" keyTimes="0;0.45;0.9;1" calcMode="linear"/>${during(0.45, 0.98, 6)}</text>`).join('')
    + label(160, 194, 'Exploding stars scatter new atoms into space'),

  greenhouse: bg('#050b16') + '<rect y="55" width="320" height="50" fill="#7cc4f5" fill-opacity="0.22"/><rect y="160" width="320" height="40" fill="#4f7a3a"/><circle cx="30" cy="22" r="16" fill="#ffd84d"/>'
    + '<path d="M42 34L110 160M60 26L150 160" class="flow" stroke="#ffd84d"/><path d="M160 160L185 62L210 160L235 62L260 160" class="flow" stroke="#f08b7c"/><path d="M280 160L310 0" class="flow" stroke="#f08b7c"/>'
    + label(80, 84, 'a blanket of air') + label(160, 188, 'Air keeps Earth at 15 °C, not −18 °C'),

  capacity: bg('#10242c') + '<path d="M40 20V165H300" stroke="#9bb6b6" stroke-width="2" fill="none"/><path d="M40 55H300" stroke="#f7ce8c" stroke-width="2" stroke-dasharray="6 5"/>'
    + `<path d="M40 162C110 160 120 62 180 60S260 58 300 58" stroke="#9ae6b1" stroke-width="4" fill="none" pathLength="100" stroke-dasharray="100">${loop('stroke-dashoffset', '100;0;0', 6, 'keyTimes="0;0.7;1"')}</path>`
    + label(170, 42, 'the limit: food runs out') + label(170, 186, 'time') + '<text x="20" y="100" transform="rotate(-90 20 100)">creatures</text>',

  foodChain: bg('#10242c') + '<path d="M60 180H300L270 135H90Z" fill="#4f9a4a"/><path d="M90 133H270L240 88H120Z" fill="#c9a24a"/><path d="M120 86H240L180 30Z" fill="#d95a4a"/><circle cx="28" cy="40" r="16" fill="#ffd84d"/>'
    + ['M28 40L120 158', 'M28 40L160 160', 'M28 40L220 158', 'M28 40L250 160', 'M28 40L140 155L180 110', 'M28 40L200 160L180 108L180 62'].map((path, i) =>
      `<circle r="3.5" fill="#ffe27a">${glide(path, 4, late(i, 0.66))}${loop('opacity', '1;1;0', 4, `keyTimes="0;0.8;1" ${late(i, 0.66)}`)}</circle>`).join('')
    + label(180, 164, 'plants') + label(180, 118, 'plant-eaters') + label(180, 72, 'hunters') + label(160, 196, 'Only a little energy passes up each step'),

  energy: bg('#10242c') + '<circle cx="85" cy="92" r="55" fill="#2f5a5e"/>'
    + `<path d="M85 92L85 37A55 55 0 0 1 137.3 75Z" fill="#f59ac9">${loop('opacity', '0.6;1;0.6', 2)}</path>`
    + label(85, 166, 'Your brain uses') + label(85, 182, '1/5 of your energy')
    + Array.from({ length: 100 }, (_, i) => `<circle cx="${196 + i % 10 * 10}" cy="${36 + Math.floor(i / 10) * 10}" r="3.5" fill="${i ? '#4a6066' : '#9ae6b1'}">${i ? '' : loop('r', '3;5;3', 1.5)}</circle>`).join('')
    + label(241, 150, 'More than 99 in 100') + label(241, 166, 'species are extinct'),

  tree: bg('#10242c')
    + '<path d="M160 195V150L220 110L250 62" stroke="#9ae6b1" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
    + `<path d="M160 150L100 110L70 60M100 110L112 55M160 150L160 100L148 50M160 100L178 45M220 110L200 60" stroke-width="4" fill="none" stroke-linecap="round">${loop('stroke', '#9ae6b1;#9ae6b1;#a85a50;#a85a50', 9, 'keyTimes="0;0.3;0.35;1"')}${loop('opacity', '1;1;0.2;0.2', 9, 'keyTimes="0;0.3;0.35;1"')}</path>`
    + `<path d="M250 62L228 18M250 62L262 12M250 62L292 22M250 62L304 52M220 110L292 96" stroke="#9ae6b1" stroke-width="4" fill="none" stroke-linecap="round" pathLength="1" stroke-dasharray="1">${loop('stroke-dashoffset', '1;1;0;0', 9, 'keyTimes="0;0.45;0.8;1"')}</path>`
    + `<rect width="320" height="200" fill="#f05c45">${loop('opacity', '0;0;0.35;0;0', 9, 'keyTimes="0;0.28;0.31;0.38;1"')}</rect>`
    + `<text x="160" y="100" class="big">Disaster!${during(0.28, 0.45, 9)}</text>`
    + `<g>${during(0.5, 1, 9)}${label(80, 178, 'Survivors branch out')}${label(80, 194, 'into new kinds of life')}</g>`,

  selection: bg('#6b4f35') + '<ellipse cx="60" cy="50" rx="30" ry="10" fill="#5a412a"/><ellipse cx="230" cy="150" rx="40" ry="12" fill="#5a412a"/><ellipse cx="270" cy="60" rx="25" ry="8" fill="#5a412a"/>'
    + [[50, 120, 0], [90, 70, 1], [130, 150, 0], [170, 100, 1], [210, 60, 0], [250, 120, 1], [290, 90, 0], [80, 160, 1], [200, 160, 0], [150, 40, 1]].map(([x, y, green], i) => {
      const beetle = `<g transform="translate(${x} ${y})"><ellipse rx="7" ry="9" fill="${green ? '#4fcf5a' : '#7a5a3a'}" stroke="#2a1a10"/><path d="M0 -9V9" stroke="#2a1a10"/><circle cy="-10" r="3.5" fill="#2a1a10"/></g>`;
      return green ? `<g>${loop('opacity', '1;1;0;0', 9, `keyTimes="0;${(0.25 + i * 0.04).toFixed(2)};${(0.28 + i * 0.04).toFixed(2)};1"`)}${beetle}</g>` : beetle;
    }).join('')
    + [[62, 128], [222, 66], [302, 96], [212, 168]].map(([x, y]) => `<g transform="translate(${x} ${y}) scale(0.6)">${during(0.75, 1, 9)}<ellipse rx="7" ry="9" fill="#7a5a3a" stroke="#2a1a10"/><circle cy="-10" r="3.5" fill="#2a1a10"/></g>`).join('')
    + `<path d="M-20 -6L0 4L20 -6L0 0Z" fill="#000" opacity="0.5">${glide('M-30 40Q100 160 180 60T350 120', 9, 'keyPoints="0;0;1;1" keyTimes="0;0.2;0.7;1" calcMode="linear"')}</path>`
    + `<text x="160" y="20">Birds spot the green beetles${during(0, 0.7, 9)}</text><text x="160" y="194">Brown beetles survive and have babies${during(0.72, 1, 9)}</text>`,

  extIce: extinction('ice', 17, 'About 85 in 100 sea species died'),
  extReef: extinction('reef', 15, 'About 3 in 4 species died'),
  extVolcano: extinction('volcano', 18, 'About 9 in 10 sea species died'),
  extAsteroid: extinction('asteroid', 15, 'About 3 in 4 species died')
};

function artSvg(key, title) {
  return `<svg class="art" viewBox="0 0 320 200" role="img" aria-label="${title.replace(/"/g, '&quot;')}">${ART[key]}</svg>`;
}
