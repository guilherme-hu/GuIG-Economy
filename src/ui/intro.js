import { wordmark } from './screens.js';

/**
 * História visual em quadrinhos (`historia_persona`): 5 cenas com transição automática
 * entre as páginas, interações opcionais e suporte às imagens em `public/assets/story/`.
 */
const DEFAULT_DURATION = 7000;

/** `slides`: [{ image, heading, time, visual, text, quote?, actionLabel?, actionNote?, inspectLabel?, inspectNote?, duration? }] */
export function createIntro(root, { slides, labels, onFinishSound }) {
  const el = document.createElement('div');
  el.className = 'ui story';
  el.hidden = true;
  el.innerHTML = `
    <section class="sheet light story__panel" role="dialog" aria-live="polite" aria-labelledby="story-title">
      <div class="story__progress"><i class="story__progress-bar"></i></div>
      <header class="story__head">
        ${wordmark()}
        <span class="chip" data-ref="time"></span>
        <span class="story__count"></span>
        <button class="btn btn--ghost story__skip" type="button">${labels.skip}<span class="kbd">Esc</span></button>
      </header>

      <figure class="story__frame">
        <img class="story__img" alt="" />
        <div class="story__fallback" hidden>
          <span class="story__badge" data-ref="heading"></span>
          <p class="story__visual" data-ref="visual"></p>
          <small class="story__hint" data-ref="hint"></small>
        </div>
      </figure>

      <div class="story__body">
        <h2 id="story-title"></h2>
        <p class="story__text"></p>
        <blockquote class="story__quote" hidden></blockquote>
        <p class="story__note" hidden></p>
      </div>

      <footer class="story__foot">
        <div class="story__dots">${slides.map(() => '<i></i>').join('')}</div>
        <div class="story__actions">
          <button class="btn btn--ghost story__inspect" type="button" hidden></button>
          <button class="btn btn--dark btn--lg story__next" type="button"></button>
        </div>
      </footer>
    </section>`;
  root.append(el);

  const panel = el.querySelector('.story__panel');
  const progressBar = el.querySelector('.story__progress-bar');
  const timeEl = el.querySelector('[data-ref="time"]');
  const count = el.querySelector('.story__count');
  const img = el.querySelector('.story__img');
  const fallback = el.querySelector('.story__fallback');
  const headingEl = el.querySelector('[data-ref="heading"]');
  const visualEl = el.querySelector('[data-ref="visual"]');
  const hintEl = el.querySelector('[data-ref="hint"]');
  const title = el.querySelector('#story-title');
  const text = el.querySelector('.story__text');
  const quote = el.querySelector('.story__quote');
  const note = el.querySelector('.story__note');
  const inspectBtn = el.querySelector('.story__inspect');
  const next = el.querySelector('.story__next');
  const dots = [...el.querySelectorAll('.story__dots i')];

  let index = 0;
  let onDone = null;
  let timer = null;

  function clearAuto() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function startAuto(duration) {
    clearAuto();
    progressBar.style.transition = 'none';
    progressBar.style.transform = 'scaleX(0)';
    void progressBar.offsetWidth;
    progressBar.style.transition = `transform ${duration}ms linear`;
    progressBar.style.transform = 'scaleX(1)';
    timer = setTimeout(advance, duration);
  }

  function render() {
    const slide = slides[index];
    const last = index === slides.length - 1;
    const duration = slide.duration ?? DEFAULT_DURATION;

    timeEl.textContent = slide.time;
    count.textContent = labels.count(index + 1, slides.length);
    headingEl.textContent = slide.heading;
    visualEl.textContent = slide.visual;
    hintEl.textContent = `Adicione a imagem em public/${slide.image}`;
    title.textContent = slide.heading;
    text.textContent = slide.text;

    quote.hidden = !slide.quote;
    quote.textContent = slide.quote ?? '';
    note.hidden = true;
    note.textContent = '';

    inspectBtn.hidden = !slide.inspectLabel;
    inspectBtn.textContent = slide.inspectLabel ?? '';

    const actionText = slide.actionLabel ?? (last ? labels.done : labels.next);
    next.innerHTML = `${actionText}<span class="kbd">Enter</span>`;
    dots.forEach((dot, i) => dot.toggleAttribute('data-on', i <= index));

    fallback.hidden = true;
    img.hidden = false;
    img.alt = slide.heading;
    img.src = import.meta.env.BASE_URL + slide.image;

    panel.classList.remove('story__panel--in');
    void panel.offsetWidth;
    panel.classList.add('story__panel--in');
    next.focus({ preventScroll: true });
    startAuto(duration);
  }

  img.addEventListener('error', () => {
    img.hidden = true;
    fallback.hidden = false;
  });

  inspectBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const slide = slides[index];
    if (!slide.inspectNote) return;
    note.textContent = slide.inspectNote;
    note.hidden = false;
    inspectBtn.hidden = true;
    startAuto(5500);
  });

  function advance() {
    if (index < slides.length - 1) {
      index++;
      return render();
    }
    onFinishSound?.();
    finish();
  }

  function back() {
    if (index > 0) {
      index--;
      render();
    }
  }

  function finish() {
    clearAuto();
    el.hidden = true;
    removeEventListener('keydown', onKey, true);
    const done = onDone;
    onDone = null;
    done?.();
  }

  function onKey(e) {
    const keys = { Enter: advance, Space: advance, ArrowRight: advance, ArrowLeft: back, Escape: finish };
    const act = keys[e.code];
    if (!act) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) act();
  }

  next.addEventListener('click', (e) => {
    e.stopPropagation();
    advance();
  });
  el.querySelector('.story__skip').addEventListener('click', (e) => {
    e.stopPropagation();
    finish();
  });
  panel.addEventListener('click', (e) => {
    if (!e.target.closest('button')) advance();
  });

  return {
    show(done) {
      onDone = done;
      index = 0;
      el.hidden = false;
      addEventListener('keydown', onKey, true);
      render();
    },
    hide() {
      clearAuto();
      el.hidden = true;
      removeEventListener('keydown', onKey, true);
      onDone = null;
    },
  };
}
