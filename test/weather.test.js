import test from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../src/config.js';
import { createRng } from '../src/core/rng.js';
import { createEvents } from '../src/core/events.js';
import { createWeather } from '../src/sim/weather.js';

test('weather: dia 1 seco, dia 2 chuva garantida com transição suave de 6 s', () => {
  const events = createEvents();
  const seen = [];
  events.on('weather:changed', (payload) => seen.push(payload));
  const weather = createWeather({ rng: createRng(123).fork('clima'), events, config: config.weather });

  weather.onDayStart(1);
  assert.equal(weather.raining, false);
  weather.step(10);
  assert.equal(weather.intensity, 0);
  assert.equal(weather.wetness, 0);
  assert.equal(seen.length, 0);

  weather.onDayStart(2);
  assert.equal(weather.raining, true);
  assert.equal(weather.intensity, 0, 'começa em 0 para fazer a transição suave');
  assert.equal(seen.length, 1);
  assert.deepEqual(seen[0], { raining: true, intensity: 1, day: 2 });

  // Metade da rampa (3 s) → ~0,5; fim da rampa (6 s) → 1,0
  for (let i = 0; i < 60 * 3; i++) weather.step(1 / 60);
  assert.ok(Math.abs(weather.intensity - 0.5) < 0.02, `intensity=${weather.intensity}`);
  assert.ok(Math.abs(weather.wetness - 0.5) < 0.02, `wetness=${weather.wetness}`);
  for (let i = 0; i < 60 * 3 + 1; i++) weather.step(1 / 60);
  assert.equal(weather.intensity, 1);
  assert.equal(weather.wetness, 1);
});

test('weather: a partir do dia 3 tem ~50% de chance determinística pela seed', () => {
  const sample = (seed) => {
    const weather = createWeather({ rng: createRng(seed).fork('clima'), events: createEvents(), config: config.weather });
    let rainy = 0;
    for (let day = 3; day <= 202; day++) {
      weather.onDayStart(day);
      if (weather.raining) rainy++;
    }
    return rainy;
  };
  const a = sample(42);
  const b = sample(42);
  assert.equal(a, b, 'mesma seed gera exatamente a mesma sequência');
  assert.ok(a > 70 && a < 130, `esperava perto de 100/200 dias chuvosos, deu ${a}`);
});

test('weather: recomeçar o dia mantém o clima sorteado e avisa de novo', () => {
  const events = createEvents();
  const seen = [];
  events.on('weather:changed', (payload) => seen.push(payload));
  const weather = createWeather({ rng: createRng(7).fork('clima'), events, config: config.weather });
  let day = 3;
  for (weather.onDayStart(day); !weather.raining; ) weather.onDayStart(++day);
  weather.step(10);
  seen.length = 0;

  for (let i = 0; i < 20; i++) weather.onDayStart(day); // 20 recomeços: com 50% por sorteio, um sorteio novo já teria secado
  assert.equal(weather.raining, true);
  assert.equal(weather.intensity, 0, 'recomeça a transição suave');
  assert.equal(seen.length, 20, 'o aviso de chuva aparece a cada recomeço');
});

test('weather: setRain força a chuva e setRain(null) volta ao clima do dia', () => {
  const weather = createWeather({ rng: createRng(7).fork('clima'), events: createEvents(), config: config.weather });
  weather.onDayStart(1);
  weather.setRain(0.8, true);
  assert.equal(weather.raining, true);
  assert.equal(weather.intensity, 0.8);
  assert.equal(weather.wetness, 0.8);

  weather.setRain(null);
  assert.equal(weather.raining, false, 'o dia 1 é seco');
  weather.step(config.weather.rampSeconds);
  assert.equal(weather.intensity, 0);
  assert.ok(weather.wetness > 0, 'a pista seca mais devagar do que a chuva para');
  weather.step(config.weather.drySeconds);
  assert.equal(weather.wetness, 0);
});
