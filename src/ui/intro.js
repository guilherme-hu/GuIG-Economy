import { wordmark } from './screens.js';

/**
 * História em quadrinhos antes da página inicial: cenas com imagem (`public/assets/story/`)
 * que passam sozinhas, com barra de progresso; Enter/seta avançam, seta para a esquerda volta, Esc pula.
 */
const DEFAULT_DURATION = 7000;

/** `slides`: [{ image, heading, text, duration? }], de copy.intro. */
export function createIntro(root, { slides, labels, onFinishSound }) {
  const el = document.createElement('div');
  el.className = 'ui story';
  el.hidden = true;
  el.innerHTML = `
    <section class="sheet light story__panel" role="dialog" aria-live="polite" aria-labelledby="story-title">
      <div class="story__progress"><i class="story__progress-bar"></i></div>
      <header class="story__head">
        ${wordmark()}
        <span class="story__count"></span>
        <button class="btn btn--ghost story__skip" type="button">${labels.skip}<span class="kbd">Esc</span></button>
      </header>
      <figure class="story__frame"><img class="story__img" alt="" /></figure>
      <div class="story__body">
        <h2 id="story-title"></h2>
        <p class="story__text"></p>
      </div>
      <footer class="story__foot">
        <div class="story__dots">${slides.map(() => '<i></i>').join('')}</div>
        <button class="btn btn--dark btn--lg story__next" type="button"></button>
      </footer>
    </section>`;
  root.append(el);

  const panel = el.querySelector('.story__panel');
  const progressBar = el.querySelector('.story__progress-bar');
  const count = el.querySelector('.story__count');
  const img = el.querySelector('.story__img');
  const title = el.querySelector('#story-title');
  const text = el.querySelector('.story__text');
  const next = el.querySelector('.story__next');
  const dots = [...el.querySelectorAll('.story__dots i')];

  let index = 0;
  let onDone = null;
  let timer = null;

  function clearAuto() {
    clearTimeout(timer);
    timer = null;
  }

  function startAuto(duration) {
    clearAuto();
    progressBar.style.transition = 'none';
    progressBar.style.transform = 'scaleX(0)';
    void progressBar.offsetWidth; // reinicia a barra
    progressBar.style.transition = `transform ${duration}ms linear`;
    progressBar.style.transform = 'scaleX(1)';
    timer = setTimeout(advance, duration);
  }

  function render() {
    const slide = slides[index];
    const last = index === slides.length - 1;
    count.textContent = labels.count(index + 1, slides.length);
    title.textContent = slide.heading;
    text.textContent = slide.text;
    next.innerHTML = `${last ? labels.done : labels.next}<span class="kbd">Enter</span>`;
    dots.forEach((dot, i) => dot.toggleAttribute('data-on', i <= index));
    img.alt = slide.heading;
    img.src = import.meta.env.BASE_URL + slide.image;
    // a próxima já vai baixando, para não aparecer vazia quando o tempo virar
    if (!last) new Image().src = import.meta.env.BASE_URL + slides[index + 1].image;

    panel.classList.remove('story__panel--in');
    void panel.offsetWidth; // reinicia a animação de entrada
    panel.classList.add('story__panel--in');
    next.focus({ preventScroll: true });
    startAuto(slide.duration ?? DEFAULT_DURATION);
  }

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

  // Captura antes do jogo: nada disso chega ao resto do jogo.
  function onKey(e) {
    const keys = { Enter: advance, Space: advance, ArrowRight: advance, ArrowLeft: back, Escape: finish };
    const act = keys[e.code];
    if (!act) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) act();
  }

  next.addEventListener('click', advance);
  el.querySelector('.story__skip').addEventListener('click', finish);
  panel.addEventListener('click', (e) => {
    if (!e.target.closest('button')) advance(); // clicar no quadro também avança
  });

  return {
    /** Mostra a história desde a primeira cena e chama `done` ao terminar ou pular. */
    show(done) {
      onDone = done;
      index = 0;
      el.hidden = false;
      addEventListener('keydown', onKey, true);
      render();
    },
  };
}
