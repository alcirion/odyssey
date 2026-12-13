/* On-page correction mode for the Odyssey translation.
   Edits are kept in this browser (localStorage); nothing is sent anywhere.
   Use Copy or Download to get the list of corrections. */
(function () {
  var KEY = 'odyssey-corrections';
  var m = /odyssey_ch(\d+)\.html/.exec(location.pathname);
  var book = m ? parseInt(m[1], 10) : null;
  var editing = false;

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function order() { var o = null; try { o = localStorage.getItem('odyssey-word-order'); } catch (e) {} return o === 'literal' ? 'literal' : 'fluid'; }
  function verseNo(p) { var n = p.querySelector('.num'); return n ? n.textContent.replace(/[^0-9]/g, '') : ''; }
  function clean(s) { return s.replace(/\s+/g, ' ').trim(); }

  var css = document.createElement('style');
  css.textContent =
    'body{padding-bottom:5.5rem !important}' +
    '#corr-bar{position:fixed;left:0;right:0;bottom:0;z-index:50;background:#fff;border-top:1px solid #e0ddd6;box-shadow:0 -2px 8px rgba(0,0,0,.06);padding:.6rem 1rem;display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;justify-content:center;font-family:"Source Sans 3",system-ui,sans-serif;font-size:.9rem;color:#5c5c5c}' +
    '#corr-bar button{font-family:inherit;font-size:.9rem;font-weight:600;padding:.4rem .9rem;border:1px solid #e0ddd6;background:#fff;color:#2c3e50;border-radius:6px;cursor:pointer}' +
    '#corr-bar button:hover{background:#f0eeea}' +
    '#corr-bar button.on{background:#2c3e50;color:#fff;border-color:#2c3e50}' +
    '#corr-bar .hint{flex-basis:100%;text-align:center;font-size:.8rem}' +
    'body.corr-editing .verse .eng{outline:1px dashed #b8a06a;background:#fffbea;cursor:text;border-radius:4px}' +
    '.verse .eng.corrected{box-shadow:inset 3px 0 0 #1f5f6b;padding-left:.5rem !important}';
  document.head.appendChild(css);

  var bar = document.createElement('div');
  bar.id = 'corr-bar';
  bar.innerHTML =
    (book ? '<button type="button" id="corr-toggle" title="Click English lines to edit them">✎ Edit translation: off</button>' : '') +
    '<span id="corr-count"></span>' +
    '<button type="button" id="corr-copy">Copy list</button>' +
    '<button type="button" id="corr-dl">Download</button>' +
    '<button type="button" id="corr-clear">Clear</button>' +
    '<span class="hint" id="corr-hint"></span>';
  document.body.appendChild(bar);

  function count() { return Object.keys(load()).length; }
  function refresh() {
    var n = count();
    document.getElementById('corr-count').textContent = n + (n === 1 ? ' correction' : ' corrections') + ' saved in this browser';
    var t = document.getElementById('corr-toggle');
    if (t) {
      t.textContent = '✎ Edit translation: ' + (editing ? 'on' : 'off');
      t.className = editing ? 'on' : '';
    }
    var h = document.getElementById('corr-hint');
    h.textContent = editing
      ? 'Click an English line, change it, press Enter to save (Esc cancels). Edits apply to the word order shown (' + order() + ').'
      : '';
  }

  function markCorrected() {
    var o = load(), ord = order();
    document.querySelectorAll('.verse').forEach(function (p) {
      var e = p.querySelector('.eng'); if (!e) return;
      e.classList.toggle('corrected', !!o[book + '.' + verseNo(p) + '.' + ord]);
    });
  }

  function applySaved() {
    if (!book) return;
    var o = load();
    document.querySelectorAll('.verse').forEach(function (p) {
      var e = p.querySelector('.eng'); if (!e) return;
      ['fluid', 'literal'].forEach(function (ord) {
        var r = o[book + '.' + verseNo(p) + '.' + ord];
        if (r) e.dataset[ord] = r['new'];
      });
    });
    if (typeof setOrder === 'function') setOrder(order());
    markCorrected();
  }

  function commit(e) {
    var p = e.closest('.verse'), ord = order(), v = verseNo(p);
    var txt = clean(e.textContent);
    if (!txt) { e.textContent = e.dataset[ord]; return; }
    if (txt === e.dataset[ord]) { e.textContent = txt; return; }
    var o = load(), key = book + '.' + v + '.' + ord, rec = o[key];
    var base = rec ? rec.old : e.dataset[ord];
    if (txt === base) delete o[key]; else o[key] = { book: book, verse: parseInt(v, 10), order: ord, old: base, 'new': txt };
    e.dataset[ord] = txt; e.textContent = txt; save(o); markCorrected(); refresh();
  }

  function setEditing(on) {
    editing = on;
    document.body.classList.toggle('corr-editing', on);
    document.querySelectorAll('.verse .eng').forEach(function (e) {
      if (on) {
        try { e.contentEditable = 'plaintext-only'; if (e.contentEditable !== 'plaintext-only') e.contentEditable = 'true'; }
        catch (x) { e.contentEditable = 'true'; }
      } else { e.removeAttribute('contenteditable'); }
    });
    refresh();
  }

  document.addEventListener('focusout', function (ev) {
    var e = ev.target;
    if (editing && e.classList && e.classList.contains('eng')) commit(e);
  });
  document.addEventListener('keydown', function (ev) {
    var e = ev.target;
    if (!(editing && e.classList && e.classList.contains('eng'))) return;
    if (ev.key === 'Enter') { ev.preventDefault(); e.blur(); }
    else if (ev.key === 'Escape') { ev.preventDefault(); e.textContent = e.dataset[order()]; e.blur(); }
  });
  document.addEventListener('paste', function (ev) {
    var e = ev.target;
    if (!(editing && e.classList && e.classList.contains('eng'))) return;
    ev.preventDefault();
    var t = (ev.clipboardData || window.clipboardData).getData('text');
    document.execCommand('insertText', false, clean(t));
  });
  document.addEventListener('click', function (ev) {
    if (ev.target.id === 'corr-toggle') setEditing(!editing);
  });

  function exportText() {
    var o = load(), keys = Object.keys(o).map(function (k) { return o[k]; });
    keys.sort(function (a, b) { return a.book - b.book || a.verse - b.verse || (a.order < b.order ? -1 : 1); });
    var out = ['ODYSSEY TRANSLATION CORRECTIONS', 'Format: BOOK.VERSE WORD-ORDER / "-" old text / "+" new text', ''];
    keys.forEach(function (r) {
      out.push(r.book + '.' + r.verse + ' ' + r.order);
      out.push('- ' + r.old);
      out.push('+ ' + r['new']);
      out.push('');
    });
    return out.join('\n');
  }

  document.getElementById('corr-copy').onclick = function () {
    if (!count()) { alert('No corrections yet.'); return; }
    var t = exportText();
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); alert('Copied.'); } catch (e) { alert('Copy failed; use Download instead.'); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { alert('Copied.'); }, fallback);
    else fallback();
  };
  document.getElementById('corr-dl').onclick = function () {
    if (!count()) { alert('No corrections yet.'); return; }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([exportText()], { type: 'text/plain' }));
    a.download = 'odyssey-corrections.txt';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  };
  document.getElementById('corr-clear').onclick = function () {
    if (!count()) return;
    if (confirm('Discard all saved corrections? Download or copy them first if you want to keep them.')) {
      try { localStorage.removeItem(KEY); } catch (e) {}
      location.reload();
    }
  };

  // keep the corrected markers right when the word-order toggle is used
  document.addEventListener('click', function (ev) {
    if (ev.target.closest && ev.target.closest('.toggle')) setTimeout(function () { markCorrected(); refresh(); }, 0);
  });

  function init() { applySaved(); refresh(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
