// Keep live menus usable while their artwork settles. Only a change of camera
// needs to wait for the old scene to be completely hidden.
export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const settle = 'cubic-bezier(.18,.8,.22,1)';

function enter(node, from, duration = 245, delay = 0) {
  node?.animate([from, { opacity: 1, translate: '0 0', scale: 1 }], {
    duration, delay, easing: settle, fill: 'backwards',
  });
}

/** The incoming layer owns all input from the first frame. */
export function replaceScreen(screen, next, covered) {
  const old = screen.firstElementChild;
  // A quick Back can interrupt the entrance. Fade from what is on screen.
  const opacity = old && !covered ? getComputedStyle(old).opacity : '0';
  if (screen.nextElementSibling?.matches('.departing')) screen.nextElementSibling.remove();
  screen.replaceChildren(...(next ? [next] : []));
  if (covered || document.hidden) return;

  // A tab change keeps the rest of the course picker still. Don't replay the
  // entrance when a controller connects or the controls editor changes tabs.
  if (old?.matches('.tour') && next?.matches('.tour')) {
    const index = (p) => [...p.querySelectorAll('nav button')].findIndex((b) => b.getAttribute('aria-pressed') === 'true');
    const sign = Math.sign(index(next) - index(old));
    if (sign) next.querySelectorAll('.poster').forEach((card, i) => {
      enter(card, reduced.matches ? { opacity: 0 } : { opacity: 0, translate: sign * 1.4 + 'em 0' }, 205, reduced.matches ? 0 : i * 22);
    });
    return;
  }
  if ((old?.querySelector('.binds') && next?.querySelector('.binds')) ||
      (old?.querySelector('.count') && next?.querySelector('.count'))) return;

  if (old && opacity !== '0') {
    old.inert = true;
    old.classList.add('departing');
    old.setAttribute('aria-hidden', 'true');
    old.querySelectorAll('[data-k]').forEach((el) => el.removeAttribute('data-k'));
    screen.after(old);
    const exit = old.animate([{ opacity }, { opacity: 0, translate: reduced.matches ? 'none' : '0 .75em' }],
      { duration: 115, easing: 'ease-in', fill: 'forwards' });
    exit.finished.then(() => old.remove(), () => old.remove());
  }
  if (!next) return;
  if (reduced.matches) {
    next.animate([{ opacity: 0 }, { opacity: 1 }], 140);
    return;
  }
  next.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 165, easing: 'ease-out' });
  enter(next.querySelector('.sheet'), { opacity: 0, translate: '0 1.3em', scale: .96 }, 230, 35);
  enter(next.querySelector('.side'), { opacity: 0, translate: '-2em 0' }, 260, 45);
  enter(next.querySelector('header'), { opacity: 0, translate: '0 -1em' });
  enter(next.querySelector('.hint'), { opacity: 0, translate: '0 .6em' }, 215, 75);
  next.querySelectorAll('.title .ticket, .count .card').forEach((card, i) => {
    enter(card, { opacity: 0, translate: '0 1.45em' }, 235, 25 + i * 19);
  });
}

/** The angled flag rolls in, holds for the new scene, then leaves in the same direction. */
export async function sweep(wipe, closing, backwards) {
  const direction = backwards ? -1 : 1;
  const travel = direction * (closing ? 1 : -1) * 100;
  const far = reduced.matches ? { opacity: 0 } : { translate: travel + '% 0' };
  const near = reduced.matches ? { opacity: 1 } : { translate: '0% 0' };
  const duration = reduced.matches ? 95 : wipe.classList.contains('bare') ? (closing ? 235 : 260) : 390;
  const anim = wipe.animate(closing ? [far, near] : [near, far], {
    duration, easing: 'cubic-bezier(.33,.1,.63,.94)', fill: 'both',
  });
  // Animations can be suspended in a hidden tab.
  const finish = () => { if (document.hidden) anim.finish(); };
  document.addEventListener('visibilitychange', finish);
  finish();
  try { await anim.finished; }
  finally {
    document.removeEventListener('visibilitychange', finish);
    anim.cancel();
  }
}

/** Let the game draw the destination before exposing any part of it. */
export const painted = () => new Promise((resolve) => {
  const timer = setTimeout(resolve, 160);
  requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(timer); resolve(); }));
});

export function reveal(root) {
  if (!root || reduced.matches) return;
  enter(root.querySelector('header, .podium h1'), { opacity: 0, translate: '0 -1.4em' }, 280, 60);
  enter(root.querySelector('.intro, .handoff'), { opacity: 0, translate: '-2em 0' }, 330, 130);
  enter(root.querySelector('.birds, .title .menu, .podium .menu'), { opacity: 0, translate: '0 1.5em' }, 265, 55);
  root.querySelectorAll('.poster').forEach((card, i) => {
    enter(card, { opacity: 0, translate: '0 1.5em' }, 240, 40 + i * 26);
  });
}
