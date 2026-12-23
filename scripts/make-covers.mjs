// Draws the original cover artwork. Run `node scripts/make-covers.mjs` after editing; output goes to public/covers.
import { mkdirSync, writeFileSync } from "node:fs";

const W = 800, H = 560;
const C = {
  cream: "#FFF4DF", ink: "#2B0F3A", orange: "#FF6B2C", purple: "#6A1FD0", lime: "#C8F031", mango: "#FFC53D",
  pink: "#FF8FB8", sky: "#7CC8FF", leaf: "#2F9E5B", leafDark: "#1F7F48", red: "#E5383B", plum: "#451089", white: "#FFFDF7",
};
const svg = (body, bg) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${bg}"/>${body}</svg>`;
const rays = (cx, cy, n, r, fill, opacity = 1) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, w = Math.PI / n / 1.0;
    const p = (t) => `${(cx + Math.cos(t) * r).toFixed(1)} ${(cy + Math.sin(t) * r).toFixed(1)}`;
    return `<path d="M${cx} ${cy}L${p(a)}L${p(a + w)}Z" fill="${fill}" opacity="${opacity}"/>`;
  }).join("");
/** A string of banderitas between two points. */
const flags = (x1, y1, x2, y2, sag, n, colors, size = 34) => {
  const at = (t) => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t + sag * 4 * t * (1 - t)];
  let out = `<path d="M${x1} ${y1}Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + sag * 2} ${x2} ${y2}" fill="none" stroke="${C.ink}" stroke-width="4"/>`;
  for (let i = 0; i < n; i++) {
    const [x, y] = at((i + 0.5) / n);
    out += `<path d="M${x - size / 2} ${y - 1}h${size}v${size * 0.9}l${-size / 2} ${size * 0.35}l${-size / 2} ${-size * 0.35}Z" fill="${colors[i % colors.length]}"/>`;
  }
  return out;
};
const wave = (y, amp, len, fill) => {
  let d = `M0 ${y}`;
  for (let x = 0; x < W + len; x += len) d += `q${len / 4} ${-amp} ${len / 2} 0t${len / 2} 0`;
  return `<path d="${d}V${H}H0Z" fill="${fill}"/>`;
};
const calamansi = (x, y, r) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${C.leaf}"/><circle cx="${x}" cy="${y}" r="${r * 0.84}" fill="${C.lime}"/>` +
  Array.from({ length: 8 }, (_, i) => `<path d="M${x} ${y}l${r * 0.24} ${-r * 0.68}h${-r * 0.48}Z" fill="${C.mango}" transform="rotate(${i * 45} ${x} ${y})"/>`).join("");
const leaf = (cx, cy, len, w, rot, fill) => {
  const ribs = Array.from({ length: 9 }, (_, i) => {
    const x = cx - len / 2 + (len * (i + 1)) / 10;
    return `<path d="M${x} ${cy}l${26} ${-w * 0.42}M${x} ${cy}l26 ${w * 0.42}" stroke="${C.leafDark}" stroke-width="4" opacity=".55"/>`;
  }).join("");
  return `<g transform="rotate(${rot} ${cx} ${cy})"><path d="M${cx - len / 2} ${cy}Q${cx} ${cy - w} ${cx + len / 2} ${cy}Q${cx} ${cy + w} ${cx - len / 2} ${cy}Z" fill="${fill}"/>${ribs}<path d="M${cx - len / 2} ${cy}H${cx + len / 2}" stroke="${C.lime}" stroke-width="7"/></g>`;
};

const covers = {
  // Boodle fight, seen from above.
  kainan: svg(
    rays(400, 280, 14, 700, C.orange, 0.35) + leaf(400, 290, 900, 250, -6, C.leaf) + leaf(420, 270, 760, 170, 9, "#38B26A") +
    `<path d="M250 300q30-95 150-95t150 95q-20 72-150 72t-150-72Z" fill="${C.white}"/>` +
    Array.from({ length: 26 }, (_, i) => `<ellipse cx="${285 + ((i * 47) % 230)}" cy="${245 + ((i * 29) % 95)}" rx="9" ry="4" fill="#EADFC8" transform="rotate(${i * 40} ${285 + ((i * 47) % 230)} ${245 + ((i * 29) % 95)})"/>`).join("") +
    // tilapia
    `<g transform="rotate(-14 180 250)"><path d="M70 250q80-80 180-12l44-38v88l-44-28q-100 66-180-10Z" fill="#8B4A2B"/><path d="M130 222l24 52M165 212l24 66M200 214l18 54" stroke="${C.ink}" stroke-width="8" opacity=".5"/><circle cx="104" cy="243" r="9" fill="${C.white}"/><circle cx="104" cy="243" r="4" fill="${C.ink}"/></g>` +
    // salted egg, tomato, hotdogs, calamansi
    `<circle cx="590" cy="220" r="50" fill="${C.white}"/><circle cx="590" cy="220" r="24" fill="${C.orange}"/><circle cx="668" cy="292" r="46" fill="${C.white}"/><circle cx="668" cy="292" r="22" fill="${C.orange}"/>` +
    `<g transform="rotate(22 560 380)"><rect x="490" y="352" width="150" height="34" rx="17" fill="${C.red}"/><rect x="500" y="394" width="150" height="34" rx="17" fill="${C.red}"/><path d="M520 356l14 26M556 356l14 26M592 356l14 26M530 398l14 26M566 398l14 26M602 398l14 26" stroke="#A81E22" stroke-width="6"/></g>` +
    calamansi(300, 420, 34) + calamansi(372, 448, 28) + calamansi(470, 160, 30) +
    `<path d="M196 392q24-54 78-46q-6 26-32 34q20 14 6 34q-34 8-52-22Z" fill="${C.pink}"/><path d="M210 384l46-24M214 398l28 4" stroke="${C.orange}" stroke-width="6"/>` +
    flags(-10, 20, 810, 20, 34, 13, [C.purple, C.pink, C.lime, C.white, C.red]), C.mango),

  videoke: svg(
    rays(560, 250, 18, 800, C.plum, 0.85) +
    `<circle cx="150" cy="120" r="70" fill="${C.sky}"/>` + Array.from({ length: 5 }, (_, i) => `<path d="M${80} ${72 + i * 24}h140" stroke="${C.purple}" stroke-width="5"/>`).join("") +
    Array.from({ length: 5 }, (_, i) => `<ellipse cx="150" cy="120" rx="${6 + i * 15}" ry="70" fill="none" stroke="${C.purple}" stroke-width="5"/>`).join("") + `<path d="M150 0v50" stroke="${C.lime}" stroke-width="6"/>` +
    `<rect x="70" y="250" width="380" height="250" rx="34" fill="${C.ink}"/><rect x="96" y="276" width="328" height="184" rx="18" fill="${C.pink}"/>` +
    `<path d="M96 400q80-60 164-10t164-30v82a18 18 0 0 1-18 18H114a18 18 0 0 1-18-18Z" fill="${C.orange}"/><circle cx="350" cy="336" r="30" fill="${C.mango}"/>` +
    `<rect x="128" y="404" width="180" height="16" rx="8" fill="${C.white}"/><rect x="128" y="404" width="112" height="16" rx="8" fill="${C.lime}"/><rect x="128" y="430" width="230" height="16" rx="8" fill="${C.white}"/>` +
    `<path d="M170 500l-22 40M350 500l22 40" stroke="${C.ink}" stroke-width="16" stroke-linecap="round"/>` +
    `<g transform="rotate(24 610 300)"><path d="M578 300h64l-16 230h-32Z" fill="${C.lime}"/><rect x="600" y="350" width="20" height="44" rx="10" fill="${C.ink}"/><circle cx="610" cy="230" r="88" fill="${C.white}"/>` +
    `<path d="M536 190h148M524 220h172M526 250h168M546 280h128M570 152v156M610 142v176M650 152v156" stroke="${C.ink}" stroke-width="6" opacity=".85"/><rect x="556" y="292" width="108" height="26" rx="13" fill="${C.orange}"/></g>` +
    `<path d="M320 90v96a24 20 0 1 1-14-18V70l84-20v96a24 20 0 1 1-14-18V76Z" fill="${C.lime}"/><path d="M700 60v70a18 15 0 1 1-10-14V52l26 14v14Z" fill="${C.mango}"/>` +
    `<circle cx="480" cy="70" r="8" fill="${C.white}"/><circle cx="260" cy="210" r="6" fill="${C.white}"/><circle cx="740" cy="210" r="8" fill="${C.white}"/>`, C.purple),

  dagat: svg(
    `<circle cx="520" cy="270" r="250" fill="${C.mango}" opacity=".45"/><circle cx="520" cy="270" r="180" fill="${C.mango}"/>` +
    `<path d="M0 130q60-34 120-8 50-46 110-8 40-6 58 20H0Z" fill="${C.cream}" opacity=".85"/><path d="M560 84q40-26 80-6 34-30 76-4 40-6 84 14v14H560Z" fill="${C.cream}" opacity=".85"/>` +
    `<path d="M430 300q80-90 170-60 70-70 200 0v70H430Z" fill="${C.plum}"/>` + wave(310, 14, 160, C.purple) + wave(372, 16, 200, "#8445E0") +
    // bangka
    `<path d="M200 366h340q-14 60-70 60H270q-56 0-70-60Z" fill="${C.white}"/><path d="M206 380h328" stroke="${C.lime}" stroke-width="12"/><path d="M370 366V130" stroke="${C.ink}" stroke-width="9"/><path d="M382 140q120 80 122 214H382Z" fill="${C.lime}"/><path d="M358 172q-86 70-100 182h100Z" fill="${C.pink}"/>` +
    `<path d="M250 392q-40 40-90 52M490 392q40 40 90 52" stroke="${C.ink}" stroke-width="8" fill="none"/><rect x="100" y="436" width="140" height="13" rx="6" fill="${C.ink}"/><rect x="510" y="436" width="140" height="13" rx="6" fill="${C.ink}"/>` +
    wave(450, 16, 180, "#A677EE") + `<path d="M0 560V500q200-50 420 0t380-20v80Z" fill="${C.cream}"/>` +
    // palm
    `<path d="M96 540q-30-180 34-330" stroke="#8B4A2B" stroke-width="24" fill="none"/><g fill="${C.leaf}"><path d="M130 210q-90-70-170 10 90-20 170-10Z"/><path d="M130 210q-60-110-140-90 90 20 140 90Z"/><path d="M130 210q10-120 90-140-50 60-90 140Z"/><path d="M130 210q90-80 180-10-90-20-180 10Z"/><path d="M130 210q80-10 130 80-70-60-130-80Z"/></g><circle cx="122" cy="222" r="14" fill="#8B4A2B"/><circle cx="146" cy="226" r="14" fill="#8B4A2B"/>` +
    `<path d="M650 520l20-34 20 34 34-8-20 30h-70l-18-26Z" fill="${C.orange}"/>`, C.orange),

  bundok: svg(
    `<circle cx="600" cy="150" r="78" fill="${C.cream}"/><path d="M0 200q70-40 130-6 60-50 130 0 50-10 80 20H0Z" fill="${C.cream}" opacity=".8"/><path d="M480 246q60-34 110-6 60-40 130 6l80-10v30H480Z" fill="${C.cream}" opacity=".8"/>` +
    `<path d="M0 320q130-110 260-50t240-30 300 50v270H0Z" fill="#9B6BE8"/><rect y="330" width="800" height="130" fill="${C.sky}"/><path d="M0 356h800M80 386h240M460 402h260M200 426h180" stroke="${C.white}" stroke-width="6" opacity=".7"/>` +
    // volcano in the lake
    `<path d="M210 400l128-150q12-12 26 0l16 14 18-16q14-10 28 4l136 148Z" fill="${C.purple}"/><path d="M338 250q12-12 26 0l16 14 18-16q14-10 28 4l24 26-34 24-28-22-26 30-32-26-26 6Z" fill="${C.orange}"/><path d="M382 236q-26-40 8-66t0-66" stroke="${C.cream}" stroke-width="18" stroke-linecap="round" fill="none"/>` +
    `<path d="M0 470q200-90 400-30t400-30v150H0Z" fill="${C.leaf}"/><path d="M0 520q240-60 460-14t340-20v74H0Z" fill="${C.leafDark}"/>` +
    [[70, 470, 1.1], [140, 500, 0.8], [690, 470, 1.2], [750, 505, 0.8], [620, 505, 0.7]].map(([x, y, s]) =>
      `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-7" y="-10" width="14" height="50" fill="#8B4A2B"/><path d="M-44 0L0-60 44 0ZM-36-34L0-88 36-34ZM-26-66L0-114 26-66Z" fill="#14603A"/></g>`).join("") +
    // kite
    `<path d="M170 60l50 34-20 58-52-32Z" fill="${C.lime}"/><path d="M170 60l30 92M220 94l-72 26" stroke="${C.ink}" stroke-width="4"/><path d="M200 152q30 60-6 110t10 130" stroke="${C.ink}" stroke-width="3" fill="none"/>`, C.pink),

  birthday: svg(
    rays(400, 330, 16, 720, "#B6DE1F", 0.8) +
    [[120, 190, C.orange], [215, 130, C.purple], [620, 140, C.pink], [700, 230, C.sky]].map(([x, y, c]) =>
      `<path d="M${x} ${y + 72}q20 70-6 130t6 140" stroke="${C.ink}" stroke-width="4" fill="none"/><ellipse cx="${x}" cy="${y}" rx="58" ry="70" fill="${c}"/><path d="M${x - 11} ${y + 84}l11-16 11 16Z" fill="${c}"/><path d="M${x - 32} ${y - 20}q6-24 26-28" stroke="${C.white}" stroke-width="9" stroke-linecap="round" fill="none"/>`).join("") +
    `<ellipse cx="400" cy="506" rx="260" ry="30" fill="${C.ink}"/><rect x="216" y="370" width="368" height="134" rx="26" fill="${C.purple}"/><path d="M216 412q0-42 26-42h316q26 0 26 42-24 34-46 0-24 34-46 0-24 34-46 0-24 34-46 0-24 34-46 0-24 34-46 0-24 34-46 0-24 34-46 0Z" fill="${C.cream}"/>` +
    `<rect x="272" y="252" width="256" height="124" rx="24" fill="${C.pink}"/><path d="M272 290q0-38 24-38h208q24 0 24 38-22 32-43 0-22 32-43 0-21 32-42 0-22 32-43 0-22 32-43 0-20 30-42 0Z" fill="${C.white}"/>` +
    [320, 373, 426, 479].map((x, i) => `<rect x="${x - 8}" y="180" width="16" height="74" rx="6" fill="${[C.orange, C.sky, C.purple, C.orange][i]}"/><path d="M${x} 134q22 28 0 44-22-16 0-44Z" fill="${C.mango}" stroke="${C.orange}" stroke-width="5"/>`).join("") +
    [[250, 452], [310, 468], [370, 452], [430, 468], [490, 452], [550, 468]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11" fill="${C.mango}"/>`).join("") +
    flags(-10, 8, 810, 8, 26, 14, [C.orange, C.white, C.purple, C.pink, C.mango], 32), C.lime),

  laro: svg(
    `<path d="M280 0h240l220 560H60Z" fill="${C.mango}"/><path d="M340 0L200 560M400 0v560M460 0l140 560" stroke="${C.orange}" stroke-width="5" opacity=".5"/><path d="M280 0L60 560H0V0ZM520 0l220 560h60V0Z" fill="${C.purple}"/><path d="M280 0L60 560H20L252 0ZM520 0l220 560h40L548 0Z" fill="${C.plum}"/>` +
    [[400, 150, 0.8], [340, 140, 0.8], [460, 140, 0.8], [310, 190, 1], [400, 200, 1], [490, 190, 1]].map(([x, y, s]) =>
      `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-14-110a20 20 0 0 1 28 0q10 18 0 40-4 14 6 34 22 46-2 92h-36q-24-46-2-92 10-20 6-34-10-22 0-40Z" fill="${C.white}"/><path d="M-13-66h26M-10-54h20" stroke="${C.red}" stroke-width="7"/></g>`).join("") +
    `<circle cx="330" cy="430" r="104" fill="${C.ink}"/><circle cx="296" cy="390" r="13" fill="${C.purple}"/><circle cx="336" cy="378" r="13" fill="${C.purple}"/><circle cx="322" cy="418" r="13" fill="${C.purple}"/><path d="M250 470q20 40 66 48" stroke="${C.purple}" stroke-width="9" stroke-linecap="round" fill="none"/>` +
    // shuttlecock and basketball
    `<g transform="translate(640 420)"><circle r="78" fill="${C.orange}"/><path d="M-78 0H78M0-78V78M-54-56q50 56 0 112M54-56q-50 56 0 112" stroke="${C.ink}" stroke-width="6" fill="none"/></g>` +
    `<g transform="translate(130 160) rotate(-30)"><path d="M-46-80L-16 20h32L46-80Q0-104-46-80Z" fill="${C.white}"/><path d="M-22-88L-8 20M22-88L8 20M0-92V20M-36-40h72" stroke="${C.ink}" stroke-width="4"/><path d="M-18 20h36v10a18 18 0 0 1-36 0Z" fill="${C.red}"/></g>`, C.purple),

  // The jeepney, seen head on.
  jeep: svg(
    rays(400, 320, 20, 720, C.orange, 0.9) + `<path d="M0 470h800v90H0Z" fill="${C.ink}"/><path d="M40 516h110M240 516h110M450 516h110M650 516h110" stroke="${C.mango}" stroke-width="12"/>` +
    `<rect x="196" y="430" width="76" height="84" rx="14" fill="#1A0924"/><rect x="528" y="430" width="76" height="84" rx="14" fill="#1A0924"/>` +
    `<path d="M190 130q0-54 54-54h312q54 0 54 54v130H190Z" fill="${C.purple}"/><rect x="222" y="48" width="356" height="66" rx="16" fill="${C.lime}"/>` +
    // hand-lettered look built from the shapes themselves
    `<text x="400" y="98" text-anchor="middle" font-family="Bagel Fat One, Arial Black, sans-serif" font-weight="900" font-size="46" fill="${C.ink}">BARKADA</text>` +
    `<rect x="224" y="140" width="168" height="104" rx="16" fill="${C.sky}"/><rect x="408" y="140" width="168" height="104" rx="16" fill="${C.sky}"/><path d="M240 230l56-76M264 236l60-82M424 230l56-76" stroke="${C.white}" stroke-width="10" opacity=".7"/>` +
    `<path d="M170 262h460q26 0 26 30v136q0 26-26 26H170q-26 0-26-26V292q0-30 26-30Z" fill="${C.red}"/><path d="M144 330h512" stroke="${C.mango}" stroke-width="12"/>` +
    `<rect x="284" y="290" width="232" height="128" rx="18" fill="${C.white}"/>` + Array.from({ length: 9 }, (_, i) => `<rect x="${298 + i * 23}" y="302" width="12" height="104" rx="6" fill="${C.ink}"/>`).join("") +
    `<circle cx="214" cy="356" r="44" fill="${C.white}"/><circle cx="214" cy="356" r="28" fill="${C.mango}"/><circle cx="586" cy="356" r="44" fill="${C.white}"/><circle cx="586" cy="356" r="28" fill="${C.mango}"/>` +
    `<rect x="130" y="436" width="540" height="34" rx="17" fill="${C.white}"/><rect x="336" y="430" width="128" height="46" rx="10" fill="${C.mango}"/><text x="400" y="464" text-anchor="middle" font-family="Bagel Fat One, Arial Black, sans-serif" font-weight="900" font-size="30" fill="${C.ink}">G KA?</text>` +
    `<path d="M400 262v-28" stroke="${C.white}" stroke-width="8"/><path d="M400 206l9 18 20 3-15 14 4 20-18-10-18 10 4-20-15-14 20-3Z" fill="${C.mango}"/>` +
    `<path d="M190 170l-52-14v50l52 10ZM610 170l52-14v50l-52 10Z" fill="${C.pink}"/>` + flags(-10, 14, 810, 14, 10, 14, [C.pink, C.white, C.lime, C.purple], 30), C.mango),

  syudad: svg(
    `<circle cx="620" cy="140" r="84" fill="${C.mango}"/><circle cx="650" cy="120" r="70" fill="${C.ink}"/>` +
    [[80, 70], [170, 130], [300, 60], [420, 110], [500, 50], [740, 70], [710, 230]].map(([x, y]) => `<path d="M${x} ${y - 11}l3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" fill="${C.cream}"/>`).join("") +
    [[-10, 250, 120, C.plum], [90, 180, 110, "#5A17B4"], [330, 160, 120, C.plum], [560, 230, 120, "#5A17B4"], [690, 190, 130, C.plum]].map(([x, y, w, c]) => `<rect x="${x}" y="${y}" width="${w}" height="400" rx="10" fill="${c}"/>`).join("") +
    [[30, 300, 120, C.purple], [190, 220, 150, C.orange], [430, 260, 130, C.purple], [600, 320, 130, C.pink]].map(([x, y, w, c], b) =>
      `<rect x="${x}" y="${y}" width="${w}" height="400" rx="14" fill="${c}"/>` +
      Array.from({ length: 24 }, (_, i) => {
        const col = i % 4, row = Math.floor(i / 4), gap = w / 4.6;
        return `<rect x="${(x + gap * 0.5 + col * gap).toFixed(1)}" y="${y + 24 + row * 38}" width="${(gap * 0.56).toFixed(1)}" height="20" rx="4" fill="${(i * 7 + b * 3) % 5 < 3 ? C.lime : C.ink}" opacity="${(i * 7 + b * 3) % 5 < 3 ? 1 : 0.35}"/>`;
      }).join("")).join("") +
    `<path d="M265 220v-70" stroke="${C.orange}" stroke-width="10"/><circle cx="265" cy="146" r="9" fill="${C.red}"/>` +
    `<path d="M0 500h800v60H0Z" fill="#1A0924"/><path d="M0 492q400-60 800 0" stroke="${C.lime}" stroke-width="8" fill="none"/><path d="M0 512h800" stroke="${C.orange}" stroke-width="7"/><path d="M120 530h200M480 530h220" stroke="${C.pink}" stroke-width="6"/>`, C.ink),
};

mkdirSync(new URL("../public/covers/", import.meta.url), { recursive: true });
for (const [id, body] of Object.entries(covers)) writeFileSync(new URL(`../public/covers/${id}.svg`, import.meta.url), body);
console.log("drew", Object.keys(covers).join(", "));
