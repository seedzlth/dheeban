// The twelve playable characters: original flat busts drawn from shared parts, 100x100 each.
// A player's avatar travels over the network as a short id ('rai', 'saqqar', …). Anything else
// (an emoji saved by an older version, junk from a peer) is mapped to one of the twelve, so
// nothing a peer sends is ever put in the page as markup.
const INK = '#2E1136';
const SKIN = { a: '#F0BE94', b: '#D99A68', c: '#B97645', d: '#8A5231' };

const eyes = (lash) => `<g fill="${INK}"><ellipse cx="42" cy="46" rx="2.7" ry="3"/><ellipse cx="58" cy="46" rx="2.7" ry="3"/></g>`
  + `<g fill="#fff"><circle cx="43" cy="45" r=".9"/><circle cx="59" cy="45" r=".9"/></g>`
  + (lash ? `<path d="M37.5 45.5Q42 40.5 46.5 45M62.5 45.5Q58 40.5 53.5 45" fill="none" stroke="${INK}" stroke-width="1.9" stroke-linecap="round"/>` : '');
const brows = (c = INK, w = 2.4) => `<path d="M36.5 40Q41 36.5 46.5 39M63.5 40Q59 36.5 53.5 39" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
const nose = '<path d="M50 46L47.5 54Q50 56 52.5 54" fill="none" stroke="#000" stroke-opacity=".32" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>';
const smile = (c = '#8E2B35') => `<path d="M44.5 60.500Q50 65 55.5 60.5" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>`;
const lips = (c = '#B8233A') => `<path d="M45 60.500Q48 58.5 50 59.700Q52 58.5 55 60.500Q50 65.5 45 60.500Z" fill="${c}"/>`;
const face = (s) => `<path d="M42 64h16v14q-8 6-16 0z" fill="${s}"/><path d="M42 68q8 7 16 0v4q-8 6-16 0z" fill="#000" opacity=".16"/>`
  + `<path d="M32 42Q31 60 41 68Q50 75 59 68Q69 60 68 42Q67 24 50 24Q33 24 32 42Z" fill="${s}"/>`;
const shade = '<path d="M50 24Q67 24 68 42Q69 60 59 68Q55 71.5 50 72Q62 60 60 42Q59 30 50 24Z" fill="#000" opacity=".08"/>';
const body = (c, trim) => `<path d="M8 102Q9 80 30 75L42 71Q50 78 58 71L70 75Q91 80 92 102Z" fill="${c}"/>`
  + (trim ? `<path d="M42 71L50 88L58 71" fill="none" stroke="${trim}" stroke-width="3" stroke-linejoin="round"/><path d="M50 88V102" stroke="${trim}" stroke-width="3"/>` : '');
const beard = (c) => `<path d="M32.5 47Q33 62 41 69.500Q50 78 59 69.500Q67 62 67.5 47Q65 55 59.5 56.500Q50 52.5 40.5 56.500Q35 55 32.5 47Z" fill="${c}"/><path d="M44.5 61Q50 64.5 55.5 61Q50 59.5 44.5 61Z" fill="#7A2230"/>`;
const stache = (c, w = 0) => `<path d="M50 56.500Q45 54.5 ${40 - w} ${59.5 - w}Q45 61 50 58.500Q55 61 ${60 + w} ${59.5 - w}Q55 54.5 50 56.500Z" fill="${c}"/>`;

// A headcloth: what hangs behind the head, and the fold across the brow.
const clothBack = (c) => `<path d="M50 9Q24 9 23 38Q23 62 13 86Q30 82 36 70L64 70Q70 82 87 86Q77 62 77 38Q76 9 50 9Z" fill="${c}"/>`;
const clothFront = (c) => `<path d="M24 46Q21 10 50 10Q79 10 76 46Q72 31 50 30Q28 31 24 46Z" fill="${c}"/><path d="M24 40Q24 62 15 84Q29 80 33.5 62Q31 50 33 38Z" fill="${c}"/><path d="M76 40Q76 62 85 84Q71 80 66.5 62Q69 50 67 38Z" fill="${c}"/>`;
const agal = `<path d="M25 29Q50 17 75 29M25.5 24Q50 12 74.5 24" fill="none" stroke="#1D0B22" stroke-width="3.6" stroke-linecap="round"/>`;
// A scarf worn by the women, open at the face.
const scarf = (c, dark) => `<path d="M50 8Q20 8 21 42Q22 62 14 88Q50 104 86 88Q78 62 79 42Q80 8 50 8Z" fill="${c}"/>`
  + `<path d="M30 76Q50 90 70 76Q66 88 50 92Q34 88 30 76Z" fill="${dark}"/>`;
const scarfFront = (c, dark) => `<path fill-rule="evenodd" d="M50 9Q21 9 22 42Q23 66 38 75Q50 81 62 75Q77 66 78 42Q79 9 50 9ZM50 28Q34 28 33.5 44Q34 60 42 67Q50 73 58 67Q66 60 66.5 44Q66 28 50 28Z" fill="${c}"/>`
  + `<path d="M26 34Q32 15 52 14" fill="none" stroke="${dark}" stroke-width="2" stroke-linecap="round" opacity=".6"/>`;
const turban = (c, dark) => `<path d="M26 37Q20 16 38 10Q54 4 68 12Q82 20 74 37Q50 25 26 37Z" fill="${c}"/>`
  + `<path d="M27 34Q44 14 70 15M31 20Q52 14 74 31M42 9Q62 14 75 26" fill="none" stroke="${dark}" stroke-width="2.2" stroke-linecap="round"/>`;

const LIST = [
  ['rai', 'راعي الإبل', '#F6A23C',
    clothBack('#F7EADB') + body('#8C5A34', '#5E3820') + face(SKIN.b) + shade + eyes() + brows() + nose + beard('#2B1620')
    + clothFront('url(#dh-shemagh)') + agal],
  ['saqqar', 'الصقّار', '#2F8F83',
    clothBack('#E7E2EE') + body('#FFFFFF', '#D8D0E0') + face(SKIN.a) + shade + eyes() + brows() + nose + stache('#2B1620') + smile()
    + clothFront('#FFFFFF') + agal
    + `<g><path d="M71 96Q66 78 74 70Q84 64 90 74Q94 86 88 100Z" fill="#6A3E2A"/><path d="M75 82Q80 90 78 99M81 80Q87 88 86 99" stroke="#F0CFA0" stroke-width="2" fill="none"/><path d="M71 72Q72 60 81 60Q90 61 89 73Q80 80 71 72Z" fill="#F3DDBD"/><path d="M71 68Q74 58 82 59Q91 61 89 72Q82 63 71 68Z" fill="#54301F"/><path d="M72 69L65.5 73L72.5 75Z" fill="#FFB938"/><circle cx="76.5" cy="69" r="1.9" fill="${INK}"/></g>`],
  ['shaira', 'الشاعرة', '#E0567A',
    scarf('#0F6E63', '#0A4E47') + face(SKIN.b) + shade + eyes(true) + brows(INK, 2) + nose + lips() + scarfFront('#138576', '#7FD8C4')
    + '<path d="M38 22L41 27L44 22L47 27L50 22L53 27L56 22L59 27L62 22" fill="none" stroke="#FFC44D" stroke-width="2" stroke-linejoin="round"/><circle cx="50" cy="31" r="2.6" fill="#FFC44D"/>'],
  ['ghawwas', 'الغوّاص', '#2E86B8',
    body('#8A5231') + '<path d="M29 77Q50 98 71 77" fill="none" stroke="#F4E6CE" stroke-width="2.5"/><circle cx="50" cy="90" r="5" fill="#FFF8EC"/><circle cx="48.5" cy="88.5" r="1.5" fill="#fff"/>'
    + face(SKIN.d) + shade + eyes() + brows() + nose + stache('#1D0F14') + smile('#5A1A24')
    + '<path d="M29 38Q26 15 50 14Q74 15 71 38Q50 27 29 38Z" fill="#F3E3C6"/><path d="M29 36Q50 25 71 36L71.5 30Q50 19 28.5 30Z" fill="#C4263A"/><path d="M71 32L84 38L78 42L82 50L70 38Z" fill="#C4263A"/>'],
  ['jadda', 'الجدة', '#8C5BB0',
    scarf('#24102B', '#140818') + face(SKIN.a) + shade + eyes() + nose
    + '<path d="M36 65Q38 62 41 63M64 65Q62 62 59 63" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="1.6" stroke-linecap="round"/>' + smile()
    + '<path fill-rule="evenodd" d="M32 37Q50 31 68 37L68 51Q60 55 53.5 51.500L51.8 60Q50 61.5 48.2 60L46.5 51.500Q40 55 32 51ZM36.5 45.500Q42 40 47 45.500Q42 50.5 36.5 45.500ZM63.5 45.500Q58 40 53 45.500Q58 50.5 63.5 45.500Z" fill="#D9962B"/><path d="M34 39.500Q50 34 66 39.5" fill="none" stroke="#FFDB8A" stroke-width="1.6"/>'
    + scarfFront('#34183D', '#7C5A88')],
  ['faris', 'الفارس', '#E9B872',
    body('#54606E') + '<path d="M26 77Q50 92 74 77L78 88Q50 102 22 88Z" fill="#7C8A99"/>'
    + '<path d="M27 38L25 74Q50 90 75 74L73 38Z" fill="#8C9AA8"/><g fill="none" stroke="#5F6D7B" stroke-width="1.5" stroke-dasharray="2 2"><path d="M26 56Q50 72 74 56M26 62Q50 78 74 62M26 68Q50 84 74 68M27 74Q50 88 73 74"/></g>'
    + face(SKIN.c) + shade + eyes() + brows() + nose + beard('#1F0F18')
    + '<path d="M28 40Q28 14 50 7Q72 14 72 40Q50 29 28 40Z" fill="#C9D3DC"/><path d="M50 7Q72 14 72 40Q62 33.5 50 33Z" fill="#9FADBA"/><path d="M28 40Q50 29 72 40L72 34.500Q50 23.5 28 34.500Z" fill="#E0A22F"/><path d="M48.3 30H51.700V51L50 54L48.3 51Z" fill="#E0A22F"/><path d="M50 9V-2L62 2L51 6Z" fill="#C4263A"/>'],
  ['malika', 'الملكة', '#5B3FA0',
    '<path d="M50 14Q22 14 24 50Q25 74 18 88H82Q75 74 76 50Q78 14 50 14Z" fill="#23101F"/>' + body('#A3204A') + '<path d="M30 76Q50 98 70 76L74 80Q50 108 26 80Z" fill="#FFC44D"/><g fill="#12806C"><circle cx="50" cy="91.5" r="3"/><circle cx="38" cy="86" r="2.2"/><circle cx="62" cy="86" r="2.2"/></g>'
    + face(SKIN.c) + shade + eyes(true) + brows(INK, 2.2) + nose + lips('#A81D3C')
    + '<path d="M31 44Q31 24 50 23Q69 24 69 44Q64 31 50 30Q36 31 31 44Z" fill="#23101F"/><path d="M29 29L27 11L38 20L50 5L62 20L73 11L71 29Q50 20 29 29Z" fill="#FFC44D"/><path d="M29 29Q50 20 71 29V25Q50 16 29 25Z" fill="#D98E1F"/><circle cx="50" cy="15.5" r="2.8" fill="#C4263A"/><g fill="#FFC44D"><circle cx="30.5" cy="56" r="2.6"/><circle cx="69.5" cy="56" r="2.6"/><path d="M28.5 58h4l-2 7zM67.5 58h4l-2 7z"/></g>'],
  ['hakawati', 'الحكواتي', '#D9772B',
    body('#1E5C70', '#FFC44D') + '<path d="M42 71L36 79L50 88L64 79L58 71Q50 78 42 71Z" fill="#FFF5E4"/>'
    + face(SKIN.a) + shade + '<path d="M32 40Q30 50 33 54L35.5 40ZM68 40Q70 50 67 54L64.5 40Z" fill="#E9E1DC"/>' + eyes() + brows('#CFC4BE', 3.2) + nose + stache('#F4EEE9', 6) + smile()
    + '<path d="M34 33L37 8Q50 4 63 8L66 33Q50 26 34 33Z" fill="#B8232F"/><path d="M50 5.500Q57 5.5 63 8L66 33Q59 29.5 50 29.500Z" fill="#000" opacity=".12"/><path d="M50 7Q64 8 70 13V24" fill="none" stroke="#24102B" stroke-width="1.8"/><path d="M67.5 23h5l1 10h-7z" fill="#24102B"/>'],
  ['athar', 'قصّاص الأثر', '#7C8B3A',
    clothBack('#3F4A24') + body('#6B4A2A', '#4A3018') + face(SKIN.c) + shade + eyes() + brows(INK, 3)
    + '<path d="M30 50Q50 58 70 50L74 72Q62 88 50 88Q38 88 26 72Z" fill="#5F6E33"/><path d="M31 57Q50 66 69 56M29 65Q50 76 71 64M31 73Q50 85 68 73" fill="none" stroke="#3F4A24" stroke-width="2.2" stroke-linecap="round"/>'
    + clothFront('#6F7F3D') + '<path d="M26 34Q50 22 74 34M28 27Q50 15 72 25" fill="none" stroke="#3F4A24" stroke-width="2.2" stroke-linecap="round"/>'],
  ['bukhoor', 'تاجر البخور', '#C9417F',
    body('#F6EFE4', '#C9A66B') + face(SKIN.d) + shade + eyes() + brows('#B9ADA6', 2.8) + nose + beard('#E8E0DA')
    + turban('#F0E3F0', '#8E3B8C') + '<g fill="#C4263A"><path d="M34 25l3-3 3 3-3 3zM47 19l3-3 3 3-3 3zM60 23l3-3 3 3-3 3z"/></g>'],
  ['nokhatha', 'النوخذة', '#1F6F9E',
    clothBack('#DDE6EC') + body('#1F2C4C', '#FFC44D') + '<path d="M42 71L50 86L58 71Q50 78 42 71Z" fill="#fff"/>' + face(SKIN.c) + shade
    + eyes() + brows('#6D6470', 2.8) + nose + beard('#8D8490')
    + '<path d="M24 38Q20 12 48 10Q80 9 77 36Q64 25 46 28Q32 30 24 38Z" fill="#F7FAFC"/><path d="M26 33Q44 17 76 29M30 20Q52 13 74 21" fill="none" stroke="#9DB4C4" stroke-width="2.2" stroke-linecap="round"/><path d="M74 28Q88 34 84 56Q78 48 72 38Z" fill="#F7FAFC"/>'],
  ['attara', 'العطّارة', '#E8A21C',
    '<path d="M50 11Q22 11 24 48Q26 74 17 90H83Q74 74 76 48Q78 11 50 11Z" fill="#8E1D3B"/>' + body('#D9466B') + '<path d="M31 76Q50 94 69 76" fill="none" stroke="#FFE7BD" stroke-width="3" stroke-dasharray=".1 5" stroke-linecap="round"/>'
    + face(SKIN.d) + shade + eyes(true) + brows(INK, 2) + nose + lips('#9C1C34')
    + '<path d="M30 46Q29 24 50 23Q71 24 70 46Q66 32 50 31Q34 32 30 46Z" fill="#1B0A14"/><path d="M23 48Q19 9 50 9Q81 9 77 48Q75 24 50 23Q25 24 23 48Z" fill="#B3264A"/>'
    + '<g fill="#FFF6E6"><circle cx="30" cy="30" r="3.2"/><circle cx="36.5" cy="25.5" r="3.2"/><circle cx="44" cy="23" r="3.2"/><circle cx="56" cy="23" r="3.2"/><circle cx="63.5" cy="25.5" r="3.2"/><circle cx="70" cy="30" r="3.2"/></g><circle cx="50" cy="22.5" r="4" fill="#FFC44D"/>'],
];

// Robe colour of each running figure (the bust ends at the chest).
const ROBE = {
  rai: '#8C5A34', saqqar: '#FFFFFF', shaira: '#0F6E63', ghawwas: '#F3E3C6', jadda: '#24102B', faris: '#54606E',
  malika: '#A3204A', hakawati: '#1E5C70', athar: '#6B4A2A', bukhoor: '#F6EFE4', nokhatha: '#1F2C4C', attara: '#D9466B',
};

export const CHARACTERS = LIST.map(([id, name]) => ({ id, name }));
const byId = new Map(LIST.map((c) => [c[0], c]));
const LEGACY = ['🐺', '🦅', '🐪', '🦌', '🐎', '🦊', '🦉', '🌙', '☕', '🌴', '🦂', '🏜️'];

export function characterId(avatar) {
  if (byId.has(avatar)) return avatar;
  const s = String(avatar ?? '');
  const i = LEGACY.indexOf(s);
  if (i >= 0) return LIST[i][0];
  let n = 0;
  for (const ch of s) n = (n * 31 + ch.codePointAt(0)) >>> 0;
  return LIST[n % LIST.length][0];
}

// Static markup only: the id is looked up, never interpolated.
export function characterSvg(avatar) {
  const [, , bg, art] = byId.get(characterId(avatar));
  return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><rect width="100" height="100" fill="${bg}"/><circle cx="50" cy="46" r="36" fill="#fff" opacity=".2"/>${art}</svg>`;
}

// The same character full length, running: used in the chase.
export function runnerSvg(avatar) {
  const id = characterId(avatar);
  const leg = (cls, x) => `<g class="leg ${cls}"><path d="M${x} 132h13v24h-13z" fill="#8A5231"/><path d="M${x + 14} 154v9h-22q-1-8 8-9z" fill="#2E1136"/></g>`;
  return `<svg viewBox="0 0 100 166" aria-hidden="true" focusable="false">${leg('l1', 32)}${leg('l2', 55)}`
    + `<path d="M12 88Q4 122 16 142Q50 152 84 142Q96 122 88 88Z" fill="${ROBE[id]}"/><path d="M60 92Q70 120 64 147Q76 146 84 142Q96 122 88 88Z" fill="#000" opacity=".12"/>`
    + `${byId.get(id)[3]}</svg>`;
}
