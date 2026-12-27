'use strict';
/* Boot: saved state from this browser, else the state carried across a republish, else the sample family. */
(function () {
  const hot = window.claude && window.claude.hot;
  function start(carried) {
    state = loadState() || (carried && (carried.v === 1 || carried.v === 2) ? migrate(carried) : null) || sampleState();
    if (hot && hot.snapshot) hot.snapshot(() => App.own || state);
    App.render();
  }
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
})();
