// Static drawings for the exam library. Imported files can only refer to these by name.
(() => {
  'use strict';
  const ink = '#20364e', teal = '#007e78', sea = '#d7f5ef', blue = '#2265c9', line = '#b6cbd9';
  const draw = (width, height, contents) =>
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height + '" width="' + width + '" height="' + height + '" fill="none" stroke-linejoin="round" stroke-linecap="round">' + contents + '</svg>';
  const path = (d, color = ink, stroke = 1.6, more = '') =>
    '<path d="' + d + '" stroke="' + color + '" stroke-width="' + stroke + '" ' + more + '/>';
  const label = (x, y, text, size = 17, color = ink, italic = false) =>
    '<text x="' + x + '" y="' + y + '" fill="' + color + '" font-family="' + (italic ? 'Georgia, serif' : 'Arial, sans-serif') + '" font-size="' + size + '" font-style="' + (italic ? 'italic' : 'normal') + '" text-anchor="middle">' + text + '</text>';
  const dot = (x, y, color = ink, r = 3) =>
    '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + color + '"/>';
  function arrow(x, y, X, Y, color = teal, stroke = 2, head = 8) {
    const angle = Math.atan2(Y-y, X-x) * 180 / Math.PI;
    return path('M' + x + ' ' + y + 'L' + X + ' ' + Y, color, stroke) +
      '<path transform="translate(' + X + ' ' + Y + ') rotate(' + angle + ')" fill="' + color + '" d="M0 0L-' + head + ' -' + head*0.5 + 'V' + head*0.5 + 'Z"/>';
  }
  const dashed = 'stroke-dasharray="4 4"';
  function variation(split) {
    const points = split ? ['−∞', '1', '2', '+∞'] : ['−3', '−1', '2', '5'];
    const cols = [92, 214, 336, 458];
    const top = '<rect x="1" y="1" width="490" height="175" rx="8" fill="#fff" stroke="' + line + '"/>' +
      '<path fill="#f2f8fb" d="M1 36V9Q1 1 9 1H483Q491 1 491 9V36Z"/>' +
      path('M1 36H491M1 70H491M63 1V176', line, 1.3) +
      label(32, 25, 'x', 21, ink, true) + label(32, 59, 'f′(x)', 20, ink, true) + label(32, 129, 'f(x)', 20, ink, true) +
      cols.map((x, i) => label(x, 25, points[i], 19)).join('') +
      ['+', '−', '+'].map((s, i) => label(cols[i] + 61, 61, s, 21, teal)).join('');
    const mid = split
      ? path('M211.5 36V176M216.5 36V176', ink, 1.4) + label(336, 60, '0', 18) +
        label(92, 161, '−∞', 19) + arrow(111, 149, 185, 102) + label(196, 99, '2', 19) +
        label(232, 99, '4', 19) + arrow(243, 102, 317, 150)
      : label(214, 60, '0', 18) + label(92, 161, '−4', 19) + arrow(110, 149, 201, 102) +
        label(214, 99, '3', 19) + arrow(227, 102, 317, 150);
    return draw(492, 177, top + mid + label(336, 161, '−1', 19) + arrow(354, 149, 445, 102) + label(458, 99, '6', 19));
  }
  // Plot (x+1)(x−1)(x−2) with the three crossings and the intercept shown on the source graph.
  function derivative() {
    const X = t => 150 + t * 72, Y = y => 139 - y * 31;
    const points = Array.from({length: 241}, (_, i) => {
      const t = -1.32 + i * (3.98 / 240);
      return X(t).toFixed(2) + ' ' + Y((t+1)*(t-1)*(t-2)).toFixed(2);
    });
    return draw(392, 236,
      arrow(16, Y(0), 377, Y(0), ink, 1.65) + arrow(X(0), 225, X(0), 10, ink, 1.65) +
      label(371, 159, 'x', 19, ink, true) + label(134, 21, 'y', 19, ink, true) + label(136, 158, 'O', 17, ink, true) +
      path('M145 77H155M145 201H155', ink, 1.3) + label(167, 78, '2', 16) + label(129, 206, '−2', 16) +
      path('M' + points.join('L'), blue, 2.9) +
      [-1, 1, 2].map((t, j) => dot(X(t), Y(0), blue, 3.2) + label(X(t) + [-20, -10, 10][j], 158, ['−1', '1', '2'][j], 16)).join('') +
      label(255, 37, 'y = f′(x)', 19, blue, true));
  }
  function ladder() {
    // Choose HC for illustration only. The straight ladder passes through M.
    const top = 47 - (76 - 53) * (231 - 47) / (271.75 - 76);
    return draw(332, 276,
      '<path fill="#ecf4f9" d="M40 8H53V231H301V242H40Z"/>' +
      path('M53 8V231H302', ink, 2.4) + path('M54 218H66V230M77 218H89V230', line, 1.4) +
      path('M76 47V230', teal, 5) + path('M53 ' + top + 'L271.75 231', blue, 4.2) +
      path('M53 236V253M76 236V253M271.75 236V253', '#748b9f', 1.1) +
      path('M53 247H271.75', '#748b9f', 1.1) +
      dot(53,top) + dot(53,231) + dot(76,47,teal,4) + dot(76,231,teal) + dot(271.75,231) +
      label(37, 22, 'A', 17, ink, true) + label(30, 236, 'B', 17, ink, true) + label(290, 222, 'C', 17, ink, true) +
      label(97, 43, 'M', 17, ink, true) + label(90, 224, 'H', 17, ink, true) +
      label(102, 151, '4 m', 17, teal) + label(65, 270, '0,5 m', 16) + label(174, 268, 'x', 19, ink, true) +
      '<g transform="translate(191 123) rotate(43.23)">' + label(0, 0, 'Thang', 17, blue) + '</g>');
  }
  function core() {
    return draw(456, 217,
      '<circle cx="107" cy="106" r="91" fill="#f3f8fb" stroke="' + ink + '" stroke-width="1.7"/>' +
      '<path fill="' + sea + '" stroke="' + teal + '" stroke-width="1.8" d="M28.192 60.5H185.808A91 91 0 0 1 185.808 151.5H28.192A91 91 0 0 1 28.192 60.5Z"/>' +
      path('M7 106H208', '#7087a1', 1.2, dashed) + dot(107,106) + label(95, 124, 'O', 17, ink, true) +
      arrow(107,106,161.6,33.2,ink,1.35,7) + label(110, 47, '1 dm', 15) +
      path('M190 60.5H231M190 151.5H231', line,1.3) + arrow(219,94,219,60.5,teal,1.5,7) +
      arrow(219,118,219,151.5,teal,1.5,7) + label(220,111,'1 dm',15,teal) +
      arrow(248,106,273,106,'#758fa1',1.8,7) +
      '<path fill="' + sea + '" stroke="' + teal + '" stroke-width="1.8" d="M300.315 68H431.685A76 76 0 0 1 431.685 144H300.315A76 76 0 0 1 300.315 68Z"/>' +
      '<path fill="#a9e6dc" d="M431.685 68A76 76 0 0 1 431.685 144A8.5 38 0 0 1 431.685 68Z"/>' +
      path('M431.685 68A8.5 38 0 0 0 431.685 144M300.315 68A8.5 38 0 0 0 300.315 144',teal,1.5) +
      path('M431.685 68A8.5 38 0 0 1 431.685 144M300.315 68A8.5 38 0 0 1 300.315 144',teal,1.2,dashed) +
      label(365,174,'Lõi lấy ra',16,teal));
  }
  window.EXAM_FIGURES = Object.freeze({
    variation2: variation(true),
    variation16: variation(false),
    derivative: derivative(),
    ladder: ladder(),
    core: core(),
  });
})();
