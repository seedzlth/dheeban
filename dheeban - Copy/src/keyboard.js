// Keeps the question and the answer box together on screen while a phone keyboard is open.
// Phones cover the page with the keyboard without telling the layout (only visualViewport
// shrinks), and then scroll the box wherever they like, often far enough to hide the question.

const KEYBOARD_MIN = 120; // a smaller change is the browser's own bars sliding in or out
const GAP = 6;

// Where the top of the visible area should be, in page coordinates.
// The box must always show; then the question; then the message under the box.
export function keyboardTop({ promptTop, formBottom, toastBottom, height }) {
  const all = Math.min(toastBottom + GAP - height, promptTop - GAP);
  return Math.max(0, all, formBottom + GAP - height);
}

export function watchKeyboard() {
  const vv = window.visualViewport;
  if (!vv) return { settle() {} };
  const root = document.documentElement;
  const phone = window.matchMedia('(max-width: 899px)');
  let width = 0;
  let tallest = 0; // the visible height at this width with no keyboard
  let timer = null;

  function settle() {
    if (vv.scale > 1.01) return; // zoomed in by the player: leave the page where they put it
    if (Math.abs(vv.width - width) > 1) { width = vv.width; tallest = 0; }
    tallest = Math.max(tallest, vv.height, window.innerHeight);
    // Tapping "send" takes the focus off the box while the keyboard is still up. The layout holds
    // until the keyboard is really gone; otherwise the button moves away under the finger.
    const box = document.getElementById('answer');
    const typing = !!box && (document.activeElement === box || document.body.dataset.kb === 'open');
    const stage = typing && box.offsetParent ? box.closest('.stage') : null;
    const open = !!stage && phone.matches && tallest - vv.height > KEYBOARD_MIN;
    if (!open) { delete document.body.dataset.kb; return; }
    document.body.dataset.kb = 'open';
    root.style.setProperty('--seen-h', `${Math.round(vv.height)}px`);
    const page = (sel) => {
      const b = stage.querySelector(sel).getBoundingClientRect();
      return { top: b.top + window.scrollY, bottom: b.bottom + window.scrollY };
    };
    const top = keyboardTop({
      promptTop: page('.prompt').top,
      formBottom: page('.answer-form').bottom,
      toastBottom: page('.toast').bottom,
      height: vv.height,
    });
    const move = top - (window.scrollY + vv.offsetTop);
    if (Math.abs(move) > 1) window.scrollBy(0, move);
  }

  // The browser does its own scroll while the keyboard slides in, so settle again after it.
  const soon = () => { settle(); clearTimeout(timer); timer = setTimeout(settle, 350); };
  vv.addEventListener('resize', soon);
  document.addEventListener('focusin', soon);
  settle();
  return { settle };
}
