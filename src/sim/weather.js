/**
 * Clima do turno: decide quando chove e controla a transição suave da intensidade e da pista molhada.
 * Dia 1 é sempre seco; dia `rainDay` (2) tem chuva garantida; a partir daí, sorteio por `rainChanceAfter`.
 * Puro (sem Three, sem DOM, sem Math.random): determinístico via `rng` injetado.
 */
export function createWeather({ rng, events, config: cfg }) {
  let day = 0;
  let target = 0;
  let dayTarget = 0; // o clima sorteado para o dia, sem contar o forçado
  let forced = null; // null = automático por dia; número [0..1] = forçado (?chuva=1 ou __game.setRain)

  const weather = {
    raining: false,
    intensity: 0, // 0..1: força visual/sonora da chuva e do trânsito lento
    wetness: 0, // 0..1: o quão escorregadia está a pista

    /** Define o clima para o dia `dayNumber` (chamado no início de cada turno). */
    onDayStart(dayNumber) {
      // Recomeçar o dia repete o número do dia: mantém o clima já sorteado em vez de sortear de novo.
      if (dayNumber !== day) dayTarget = forecast(dayNumber);
      day = dayNumber;
      const prevRaining = weather.raining;
      target = forced ?? dayTarget;
      weather.raining = target > 0;
      // Ao trocar de dia, recomeça do seco para a transição suave de `rampSeconds` aparecer (salvo se forçado instantâneo).
      if (forced === null) {
        weather.intensity = 0;
        weather.wetness = 0;
      }
      if (weather.raining || prevRaining) {
        events.emit('weather:changed', { raining: weather.raining, intensity: target, day });
      }
    },

    /** Força intensidade da chuva (`null` devolve ao automático). Com `instant`, aplica na hora. */
    setRain(value, instant = false) {
      forced = value == null ? null : clamp01(Number(value));
      const next = forced ?? dayTarget;
      target = next;
      const changed = weather.raining !== (next > 0);
      weather.raining = next > 0;
      if (instant) {
        weather.intensity = next;
        weather.wetness = next;
      }
      if (changed || instant) {
        events.emit('weather:changed', { raining: weather.raining, intensity: next, day });
      }
    },

    step(dt) {
      weather.intensity = approach(weather.intensity, target, (1 / cfg.rampSeconds) * dt);
      const wetRate = target >= weather.wetness ? 1 / cfg.rampSeconds : 1 / cfg.drySeconds;
      weather.wetness = approach(weather.wetness, target, wetRate * dt);
    },
  };

  function forecast(dayNumber) {
    if (dayNumber < cfg.rainDay) return 0;
    if (dayNumber === cfg.rainDay) return 1;
    return rng.chance(cfg.rainChanceAfter) ? 1 : 0;
  }

  return weather;
}

const clamp01 = (v) => (v > 1 ? 1 : v > 0 ? v : 0);

function approach(value, target, maxDelta) {
  if (value < target) return Math.min(value + maxDelta, target);
  return Math.max(value - maxDelta, target);
}
