// Phone keyboard input through a hidden text field, plus keeping the game above the keyboard.
export function setupInput({ input, spacer, onChar, onClear, isActive }) {
  let lastV = '', baseH = innerHeight, pad = -1;
  const coarse = matchMedia('(pointer:coarse)').matches;
  const clear = () => { input.value = ''; lastV = ''; };

  // The letter a key stands for. With a Korean (or other non-Latin) keyboard layout switched on, the browser reports
  // e.g. 'ㅂ' or 'Process' instead of 'q', so fall back to the key's position on the keyboard.
  const letterOf = e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return null;
    const k = e.key.toLowerCase();
    if (/^[a-z]$/.test(k)) return k;
    return (k === 'process' || /^[^\x00-\x7f]$/.test(k)) && /^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : null;
  };

  // Some Android keyboards report letters through beforeinput more reliably than through the value.
  let skip = false;
  input.addEventListener('beforeinput', e => {
    if (e.inputType === 'insertText' && e.data) {
      for (const ch of e.data.toLowerCase()) if (ch >= 'a' && ch <= 'z') onChar(ch);
      skip = true;
    }
  });
  input.addEventListener('input', () => {
    if (skip) { skip = false; lastV = input.value.toLowerCase(); if (lastV.length > 24) clear(); return; }
    const v = input.value.toLowerCase();
    let p = 0; while (p < lastV.length && p < v.length && lastV[p] === v[p]) p++;
    const add = v.length > lastV.length ? v.slice(p) : '';
    lastV = v;
    for (const ch of add) if (ch >= 'a' && ch <= 'z') onChar(ch);
    if (v.length > 24) clear();
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'Backspace') { e.preventDefault(); onClear(); }
    if (e.key === 'Enter') { e.preventDefault(); onClear(); }
    if (!/^[a-z]$/i.test(e.key)) { const k = letterOf(e); if (k) onChar(k); }   // Latin letters arrive through beforeinput above
  });
  input.addEventListener('compositionend', () => setTimeout(clear, 0));

  // Desktop keyboards
  addEventListener('keydown', e => {
    if (e.target === input || e.target.tagName === 'INPUT') return;
    const k = letterOf(e);
    if (k) onChar(k);
    else if (isActive() && (e.key === 'Backspace' || e.key === 'Enter')) { e.preventDefault(); onClear(); }
  });

  // Keep the play area above the on-screen keyboard:
  // 1) browser already shrank the page (most Android): nothing to do;
  // 2) visual viewport shrank (Safari): reserve exactly that;
  // 3) nothing reported (iPhone in an in-app browser): reserve an estimate.
  const setPad = h => { h = Math.max(0, Math.round(h)); if (h !== pad) { pad = h; spacer.style.height = h + 'px'; } };
  const measure = () => {
    if (!isActive() || document.activeElement !== input) { setPad(0); return; }
    if (baseH - innerHeight > 100) { setPad(0); return; }
    const vv = window.visualViewport, d = vv ? innerHeight - vv.height : 0;
    if (d > 100) { setPad(d); return; }
    setPad(coarse ? innerHeight * (innerWidth > innerHeight ? 0.52 : 0.42) : 0);
  };
  input.addEventListener('focus', () => { setTimeout(measure, 30); setTimeout(measure, 450); });
  input.addEventListener('blur', () => { setPad(0); setTimeout(() => { if (document.activeElement !== input) baseH = innerHeight; }, 500); });
  addEventListener('resize', () => { if (document.activeElement !== input) baseH = innerHeight; measure(); });
  if (window.visualViewport) { visualViewport.addEventListener('resize', measure); visualViewport.addEventListener('scroll', () => window.scrollTo(0, 0)); }

  return {
    // A real keyboard needs no text field, and without one a Korean input method can't swallow the letters.
    focus() { if (!coarse) { window.focus(); return; } try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } },
    blur() { input.blur(); setPad(0); },
    clear,
    focused: () => document.activeElement === input,
    coarse,
  };
}
