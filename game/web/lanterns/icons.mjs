// Local UI ink and pixel tokens. The surrounding button carries its name.
const strokes={
  audible:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14',
  muted:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
  home:'M3 20h18L12 4 3 20m5 0 4-7 4 7M9 3l9 15M15 3 6 18',
  follow:'M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4M9 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0m-2 7q5-6 10 0',
  wide:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6m6-3v15m6-12v15',
  hide:'M2 12Q12-3 22 12 12 27 2 12M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  reveal:'M4 4l16 16M2 12q3-4 5-5m4-2q6-1 11 7l-3 4M5 15q5 6 11 3',
  menu:'M4 6h16M4 12h16M4 18h16',
  book:'M12 6q-4-3-10-2v14q6-1 10 2 4-3 10-2V4q-6-1-10 2v14',
  step:'M5 5l10 7-10 7zM19 5v14',
  skip:'M2 6l8 6-8 6zM11 6l8 6-8 6zM22 6v12',
  compare:'M4 20V9m0 0 7-6m-7 6 7 6M20 4v11m0 0-7-6m7 6-7 6',
  undo:'M4 10l6-6M4 10l6 6M4 10h10q7 0 6 6-.5 4-5 4',
  chevron:'M9 5l7 7-7 7',
  cross:'M6 6l12 12M6 18 18 6',
  guide:'M3 20 10 4l2 8 8 2L3 20Z',
  rain:'M6 14a4 4 0 0 1-1-8 6 6 0 0 1 11 1 4 4 0 0 1 2 8M8 16l-2 4m7-4-2 4m7-4-2 4',
  store:'M3 9l9-6 9 6v11H3V9m0 1h18M9 20v-6h6v6',
  prompt:'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z',
}
const pixels={
  moon:'<path fill="#ffdb91" d="M5 1h5v2H7v5h2v2h3v2h5v2h-2v2H6v-2H3v-3H1V5h2V3h2z"/><path fill="#fff4bc" d="M13 2h1v2h2v1h-2v2h-1V5h-2V4h2z"/>',
  alive:'<path fill="#bd6337" d="M6 1h6v2H6zm0 12h6v2H6zm2 2h2v3H8z"/><path fill="#ffb247" d="M5 3h8v2h2v6h-2v2H5v-2H3V5h2z"/><path fill="#fff0a1" d="M7 4h4v8H7zM5 6h8v4H5z"/>',
  carried:'<path fill="#8fc768" d="M9 6V3h2V1h5v2h-2v2h-3v1z"/><path fill="#b34f38" d="M3 6h12v2h2v5h-2v3H4v-2H2V8h1z"/><path fill="#ff8060" d="M4 5h4v2h3V5h3v3h1v4h-3v2H5v-2H3V8h1z"/><path fill="#ffdd91" d="M5 7h3v3H5z"/>',
  basket:'<path fill="#ae6b40" d="M2 6h14v10H2z"/><path fill="#e8ab58" d="M3 8h12v3H3zm0 4h12v2H3z"/><path fill="#fce3a2" d="M1 5h16v3H1zm3-2h4v2H4zm5-1h4v3H9z"/><path fill="#754834" d="M5 8h2v8H5zm6 0h2v8h-2z"/>',
  dawn:'<path fill="#ffb44d" d="M8 0h2v3H8zm0 15h2v3H8zM0 8h3v2H0zm15 0h3v2h-3zM3 3h2v2H3zm10 0h2v2h-2zM3 13h2v2H3zm10 0h2v2h-2zM6 4h6v2h2v6h-2v2H6v-2H4V6h2z"/><path fill="#ffef91" d="M6 5h5v2h2v4h-2v1H6v-2H5V7h1z"/>',
  dusk:'<path fill="#ec884e" d="M4 11V7h2V5h6v2h2v4z"/><path fill="#ffcc78" d="M6 11V8h2V6h3v2h1v3zM1 12h16v1H1zm3 2h9v1H4zM8 1h2v2H8zM2 4h2v2H2zm12 0h2v2h-2z"/>',
}
export function icon(key){
  if(pixels[key])return '<svg aria-hidden="true" viewBox="0 0 18 18" shape-rendering="crispEdges">'+pixels[key]+'</svg>'
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+strokes[key]+'"/></svg>'
}
