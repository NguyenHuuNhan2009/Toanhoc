// Miniature mathematical illustrations for the exam library. All shapes are local SVG.
(() => {
  'use strict';
  const point = (x, y, r = 3) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="white" stroke-width="1.3"/>`;
  const path = (d, more = '') => `<path d="${d}" ${more}/>`;
  const tint = 'fill="currentColor" fill-opacity=".12"';
  const dash = 'stroke-dasharray="3 4" opacity=".75"';
  const seq = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  const svg = (drawing) =>
    `<svg class="cover-art" aria-hidden="true" viewBox="0 0 175 110" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${drawing}</svg>`;
  // A plane section of a pyramid.
  const pyramid =
    path('M21 75L77 96 143 65 78 13Z', tint) +
    path('M78 13L77 96 143 65Z', tint) +
    path('M21 75L92 48 143 65M78 13L92 48M78 13V74', dash) +
    path('M40 54L77 68 120 46', 'stroke-width="2.2"') +
    path('M40 54L87 36 120 46', dash) +
    point(78, 13) +
    point(21, 75) +
    point(77, 96) +
    point(143, 65);
  // A surface made of quadratic sections.
  const waves =
    `<g transform="translate(5 0)" stroke-width="1.25">${seq(12, (i) => {
      const x = 10 + 3 * i,
        y = 60 + 2.8 * i,
        h = 31 + 2 * i;
      return path(`M${x} ${y}q24 -${h * 2} 51 -10t55 -7`, `opacity="${(0.38 + i * 0.055).toFixed(2)}"`);
    })}</g>` +
    point(15, 60) +
    point(154, 74);
  const cone =
    path('M22 27 126 95 103 15', tint) +
    '<ellipse cx="62.5" cy="21" rx="41" ry="12" transform="rotate(-8.4 62.5 21)" fill="white" fill-opacity=".45"/>' +
    path('M62.5 21L126 95M30 84 145 38', dash) +
    '<ellipse cx="89" cy="52" rx="24.4" ry="7" transform="rotate(-12 89 52)" fill="currentColor" fill-opacity=".15"/>' +
    path('M40 39 121 22 148 41 67 65Z', tint) +
    point(126, 95) +
    point(62.5, 21);
  const graph =
    path('M11 64H156m-5 -4 5 4 -5 4M78 103V8m-4 5 4 -5 4 5', 'opacity=".7" stroke-width="1.3"') +
    path('M47 27V64M78 27H47M108 83V64M78 83H108', dash) +
    path('M12 99C30 60 29 27 47 27S88 83 108 83 132 41 146 11', 'stroke-width="2.65"') +
    point(47, 27, 3.8) +
    point(108, 83, 3.8);
  const cube =
    path('M37 30 86 10 135 30 86 53Z', tint) +
    path('M37 30V80L86 101V53Z', tint) +
    path('M86 53 135 30V79L86 101Z', 'fill="currentColor" fill-opacity=".24"') +
    path('M37 80 86 58 135 79M86 10V58M37 80L135 30M86 58 86 101', dash) +
    path('M37 30 135 30 86 101Z', 'fill="white" fill-opacity=".32"') +
    point(37, 30) +
    point(135, 30) +
    point(86, 101);
  const sphere =
    `<g transform="rotate(-23 84 54)"><circle cx="84" cy="54" r="41" ${tint}/>${seq(3, (i) => `<ellipse cx="84" cy="54" rx="${i * 12 + 7}" ry="41" stroke-width="1.1"/>`)}
    <ellipse cx="84" cy="54" rx="41" ry="10"/><ellipse cx="84" cy="54" rx="68" ry="13" transform="rotate(-8 84 54)"/><path d="M84 4V104" ${dash}/></g>` +
    point(139, 20, 4) +
    point(31, 89, 3);
  const compass =
    path('M20 78Q79 -2 149 78', dash) +
    path('M38 93 80 18 127 93M80 18V7M59 57H102M106 51 96 68', 'stroke-width="3.2"') +
    '<circle cx="80" cy="18" r="9" fill="white"/>' +
    point(80, 18, 4) +
    point(38, 93) +
    point(127, 93) +
    path('M15 94H149');
  const pages =
    path('M49 16H114L132 34V88H49Z', tint) +
    path('M114 16V34H132M60 44H117M60 55H102M60 66H112M39 28V98H121');
  window.ExamCovers = Object.freeze({
    lh01: svg(pyramid),
    lh02: svg(waves),
    '07': svg(cone),
    11: svg(path('M14 81H160M29 91V12M31 23H61L135 81Z', tint) +
      path('M61 23V81M135 81V42H85', dash) + path('M29 23H61L135 81', 'stroke-width="2.6"') +
      point(61,23) + point(135,81)),
    17: svg(graph),
    18: svg(cube),
    19: svg(sphere),
    31: svg(path('M15 72L41 25 73 72Z M41 25L111 9 143 56 73 72Z', tint) +
      path('M15 72L85 56 143 56M85 56L111 9', dash) + path('M41 25V72', dash) +
      point(41,25) + point(111,9) + point(73,72)),
    32: svg('<circle cx="84" cy="54" r="46"/>' +
      '<rect x="51.5" y="21.5" width="65" height="65" ' + tint + '/>' +
      seq(4, i => `<rect x="64" y="12.6" width="40" height="8.9" transform="rotate(${90*i} 84 54)" ${tint}/>`) +
      path('M51.5 21.5L116.5 86.5M51.5 86.5L116.5 21.5', dash) + point(84,54)),
    '01': svg(compass),
    upload: svg(pages),
  });
})();
