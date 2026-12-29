import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  LONGEST_TIMER_SECONDS,
  stepTimes,
  stepTimesWhileWriting,
} from '../../src/timers/step-times.js';

const MINUTE = 60;
const HOUR = 60 * MINUTE;

/** The seconds that each time prepares, and the longest of a range next to it. */
function read(text: string, reader = stepTimes) {
  return reader(text).map(({ seconds, longestSeconds }) =>
    seconds === longestSeconds ? seconds : [seconds, longestSeconds],
  );
}

// ADR-0020 § 2: the time of a step is read from its text.
describe('the times of a step', () => {
  it.each([
    ['Hornea 40 minutos, hasta que esté dorada.', [40 * MINUTE]],
    ['Hornea a 200 °C durante 25 min.', [25 * MINUTE]],
    ['al horno 35min', [35 * MINUTE]],
    ["Asa los pimientos 45', dándoles la vuelta.", [45 * MINUTE]],
    ['Tuesta los piñones 2,5 minutos.', [150]],
    ["Cuece 1'5 horas.", [90 * MINUTE]],
    ['Escalda los tomates 30 segundos.', [30]],
    ['Escalda 45 seg y al agua.', [45]],
    ['Cuece el huevo 6 minutos y 30 segundos exactos.', [390]],
    ['Escalfa tres minutos y medio en agua.', [210]],
    ['Marca el pulpo minuto y medio por cada lado.', [90]],
    ['Tuesta el comino medio minuto en el comal.', [30]],
    ['Marina el pollo 2 horas.', [2 * HOUR]],
    ['Congela al menos 4 horas.', [4 * HOUR]],
    ['Cuece por lo menos 20 minutos.', [20 * MINUTE]],
  ])('reads what %j says', (text, times) => {
    expect(read(text)).toEqual(times);
  });

  it.each([
    ['Mete la masa en la nevera media hora.', [30 * MINUTE]],
    ['Deja reposar una media hora larga.', [30 * MINUTE]],
    ['Cuece hora y media a fuego bajo.', [90 * MINUTE]],
    ['Confita dos horas y media.', [150 * MINUTE]],
    ['Deja levar hora y cuarto.', [75 * MINUTE]],
    ['Deja levar una hora y un cuarto de hora.', [75 * MINUTE]],
    ['Cuece 1 hora y tres cuartos.', [105 * MINUTE]],
    ['Deja levar una hora y pico.', [HOUR]],
    ['Deja reposar un cuarto de hora antes de cortarla.', [15 * MINUTE]],
    ['Hornea tres cuartos de hora.', [45 * MINUTE]],
    ['a los 3/4 de hora lo pinchas', [45 * MINUTE]],
    ['Reposa ½ hora.', [30 * MINUTE]],
    ['Cuece 1 ½ h.', [90 * MINUTE]],
    ['Cuece 1 1/2 horas.', [90 * MINUTE]],
    ['Déjalo un par de horas.', [2 * HOUR]],
    ['Saltea un par de minutos por cada lado.', [2 * MINUTE]],
  ])('reads the parts of an hour in %j', (text, times) => {
    expect(read(text)).toEqual(times);
  });

  it.each([
    ['Deja levar 1 h 30 min en un sitio templado.', [90 * MINUTE]],
    ['Asa 1h30.', [90 * MINUTE]],
    ['Asa 1 h 30 m tapado.', [90 * MINUTE]],
    ['Asa 1:30 h.', [90 * MINUTE]],
    ['Hornea 1 h y 10 min.', [70 * MINUTE]],
    ['Hornea una hora y diez, tapa y espera.', [70 * MINUTE]],
    ['Hornea 1 h 15 a 180 °C.', [75 * MINUTE]],
    ['Hornea 1 hora y una vez fría, córtala.', [HOUR]],
  ])('reads hours and minutes together in %j', (text, times) => {
    expect(read(text)).toEqual(times);
  });

  it.each([
    ['Hierve los huevos diez minutos.', [10 * MINUTE]],
    ['Déjalo treinta y cinco minutos.', [35 * MINUTE]],
    ['Déjalo veintiún minutos.', [21 * MINUTE]],
    ['CUECE DIECISÉIS MINUTOS', [16 * MINUTE]],
    ['cuentas cincuenta minutitos', [50 * MINUTE]],
    ['como media orita o hasta que esté', [30 * MINUTE]],
  ])('reads a number written with letters in %j', (text, times) => {
    expect(read(text)).toEqual(times);
  });

  it('reads the letters with their accents apart, as some keyboards send them', () => {
    expect(read('Cuece dieciséis minutos'.normalize('NFD'))).toEqual([16 * MINUTE]);
  });

  // The food can stay longer, but not less: the shortest is the one that the timer prepares.
  it.each([
    ['Hornea de 40 a 45 minutos.', [[40 * MINUTE, 45 * MINUTE]]],
    ['Cuece entre 35 y 40 minutos.', [[35 * MINUTE, 40 * MINUTE]]],
    ['Cuece entre los 30 y los 40 minutos.', [[30 * MINUTE, 40 * MINUTE]]],
    ['al horno 35-40 min a 180', [[35 * MINUTE, 40 * MINUTE]]],
    ['Reduce la salsa: 8 o 10 minutos.', [[8 * MINUTE, 10 * MINUTE]]],
    ['Déjalo siete u ocho minutos.', [[7 * MINUTE, 8 * MINUTE]]],
    ['Entre 1 h y 1 h 30.', [[HOUR, 90 * MINUTE]]],
    ['Deja levar de 1 h 30 a 2 h.', [[90 * MINUTE, 2 * HOUR]]],
    ['Entre tres cuartos de hora y una hora.', [[45 * MINUTE, HOUR]]],
    ['Fríe minuto y medio o dos minutos.', [[90, 2 * MINUTE]]],
    ['al vapor cinco minutitos o seis, entero', [[5 * MINUTE, 6 * MINUTE]]],
    ['De 3 a 6 horas en la nevera.', [[3 * HOUR, 6 * HOUR]]],
  ])('reads both ends of %j', (text, times) => {
    expect(read(text)).toEqual(times);
  });

  it.each([
    ['Sofríe el ajo 2 minutos y cocina 15 minutos más.', [2 * MINUTE, 15 * MINUTE]],
    ['Hornea 20 minutos a 220 °C, baja y hornea otros 25 minutos.', [20 * MINUTE, 25 * MINUTE]],
    ['Hornea 1 hora y media hora más tapado.', [HOUR, 30 * MINUTE]],
    ['Hornea 1 hora y 2 horas de reposo.', [HOUR, 2 * HOUR]],
  ])('reads each time of %j, in its order', (text, times) => {
    expect(read(text)).toEqual(times);
  });

  // ADR-0020 § 2: these are not something to wait for from now on.
  it.each([
    'Remueve cada 5 minutos.',
    'Remueve cada 5 o 10 minutos.',
    'Remueve de 5 en 5 minutos.',
    'En los últimos 5 minutos, añade el perejil.',
    'Los primeros diez minutos no abras el horno.',
    'Cuando falten 10 minutos, quítale la tapa.',
    'Aguanta bien hasta 4 horas en la nevera.',
    'Saca la mantequilla 30 minutos antes de empezar.',
    'Sácala 1 hora antes.',
    'Échalo 5 minutos antes del final.',
    'Cuece la pasta un minuto menos de lo que diga el paquete.',
    'Hazlo en menos de 5 minutos.',
    'Calcula 20 minutos por kilo.',
    'Calcula 20 minutos por cada 500 g.',
    'Prepáralo con 2 horas de antelación.',
  ])('offers nothing for %j', (text) => {
    expect(read(text)).toEqual([]);
  });

  // Found in recipes that people wrote (ADR-0020 § 2). Each one goes with its opposite, below.
  it.each([
    'Pasados los 20 minutos, saca la bandeja.',
    'Después de los 5 minutos de reposo, escúrrelo.',
    'Transcurrida esa media hora, destapa la olla.',
    'Una vez pasen esos 10 minutos, cuélalo.',
    'Cuando queden 2 minutos, echa el queso.',
    'En un segundo plato, bate los huevos.',
    'Precalienta el horno 30 minutos antes de la preparación.',
    'Una hora antes de asar la carne, sácala de la nevera.',
    'Saca el queso 1 hora antes de servir.',
    'Saca el queso por lo menos 1 hora antes de servir.',
  ])('offers nothing for %j, which nobody has to wait for', (text) => {
    expect(read(text)).toEqual([]);
  });

  it.each([
    ['Pasados 20 minutos, destapa la olla.', [20 * MINUTE]],
    ['Después de unos 5 minutos, dale la vuelta.', [5 * MINUTE]],
    ['Tritura 30 segundos.', [30]],
    ['Deja reposar 5 minutos antes de servir.', [5 * MINUTE]],
    ['Deja enfriar de 5 a 10 minutos antes de servir.', [[5 * MINUTE, 10 * MINUTE]]],
    ['Refrigera al menos 2 horas antes de servir.', [2 * HOUR]],
    ['Refrigera por lo menos 2 horas antes de servir.', [2 * HOUR]],
    ['Mételo en la nevera durante una hora antes de empezar.', [HOUR]],
  ])('offers what %j asks to wait', (text, times) => {
    expect(read(text)).toEqual(times);
  });

  it.each([
    'Precalienta el horno a 180 °C.',
    'Mezcla 250 g de harina con 2 huevos.',
    'Bate 4 huevos con 2 hojas de menta.',
    'Bate las claras durante unos minutos.',
    'Déjala reposar toda la noche en la nevera.',
    'La hora de comer.',
    'Cuando pase la hora y esté dorado, sácalo.',
    'Media cebolla y un cuarto de limón.',
    'Un par de huevos y medio limón.',
    '',
  ])('finds no time in %j', (text) => {
    expect(read(text)).toEqual([]);
  });

  // A timer that is missing is put by hand; a wrong one burns the food.
  it.each([
    'Confita unos veintipocos minutos.',
    'Cuece treinta y pico minutos.',
    'Cuece ciento veinte minutos.',
    'Cuece 200 10 minutos.',
    'Cuece 1/3 hora.',
    'Cuece 10,15 minutos.',
    'Cuece 1:30 minutos.',
    "Cuece 30'' y sirve.",
    'Cuece 1 hora y 10 o 15 minutos.',
    'Cuece 1 h 30 huevos.',
    'Cuece 15 o 10 minutos.',
    'Cuece 1 hora o 30 minutos.',
    'Cuece 0 minutos.',
  ])('offers nothing when it does not understand all of %j', (text) => {
    expect(read(text)).toEqual([]);
  });

  it('goes on after what it did not understand', () => {
    expect(read('Cuece 1 h 30 huevos, y fríe 5 minutos.')).toEqual([5 * MINUTE]);
  });

  it.each([
    ['Fríe 5 minutos y medio vaso de vino.', [5 * MINUTE]],
    ['Cuece 1 hora y media taza de agua.', [HOUR]],
    ['Cuece 1 hora y un cuarto de limón.', [HOUR]],
    ['Hornea 30 minutos a 180 grados.', [30 * MINUTE]],
    ['Fríe 5 minutos o 2 veces.', [5 * MINUTE]],
    ['Fríe 5 minutos o 6 veces.', [5 * MINUTE]],
  ])('does not take for time what comes after it in %j', (text, times) => {
    expect(read(text)).toEqual(times);
  });

  it('offers four hours, and nothing over them', () => {
    expect(LONGEST_TIMER_SECONDS).toBe(4 * HOUR);
    expect(read('Congela 4 horas.')).toEqual([4 * HOUR]);
    expect(read('Congela 4 horas y 1 minuto.')).toEqual([]);
    expect(read('Remoja los garbanzos 12 horas.')).toEqual([]);
  });

  it.each([
    ['Hornea 40 minutos, sin abrir.', ['40 minutos']],
    ['Hornea de 40 a 45 minutos.', ['40 a 45 minutos']],
    ['Sofríe 2 min y cuece hora y media.', ['2 min', 'hora y media']],
    ['🍞 Déjalo dieciséis minutos'.normalize('NFD'), ['dieciséis minutos'.normalize('NFD')]],
  ])('says where each time of %j is written', (text, written) => {
    expect(stepTimes(text).map(({ start, end }) => text.slice(start, end))).toEqual(written);
  });

  it('gives times in their order, that never overlap and that a timer can hold', async () => {
    const word = fc.constantFrom(
      ...'1 2 30 45 1/2 ½ un una dos treinta cinco y o a de entre cada media medio cuarto cuartos'.split(
        ' ',
      ),
      ..."hora horas h minuto minutos min m segundos par pico menos antes por kilo - , . : ' vaso".split(
        ' ',
      ),
    );
    await fc.assert(
      fc.property(fc.array(word, { maxLength: 14 }), fc.constantFrom(' ', ''), (words, gap) => {
        const text = words.join(gap);
        let after = 0;
        for (const { start, end, seconds, longestSeconds } of stepTimes(text)) {
          expect(start).toBeGreaterThanOrEqual(after);
          expect(end).toBeGreaterThan(start);
          expect(end).toBeLessThanOrEqual(text.length);
          expect(seconds).toBeGreaterThan(0);
          expect(seconds).toBeLessThanOrEqual(LONGEST_TIMER_SECONDS);
          expect(Number.isInteger(seconds)).toBe(true);
          expect(longestSeconds).toBeGreaterThanOrEqual(seconds);
          after = end;
        }
      }),
      { numRuns: 1000 },
    );
  });
});

// ADR-0020 § 2: the last word does not count until it is finished, so that nothing comes and goes.
describe('the times of a step that is being written', () => {
  it.each([
    ['Bate 4 h', []],
    ['Bate 4 huevos', []],
    ['Cuece 40 min', []],
    ['Cuece 40 min ', [40 * MINUTE]],
    ['Cuece 40 min.', [40 * MINUTE]],
    ['Cuece 40 minuto', [40 * MINUTE]],
    ['Cuece 40 minutos', [40 * MINUTE]],
    ['Cuece 1 hora y 1', [HOUR]],
    ['Cuece 1 hora y media', [HOUR]],
    ['Cuece 1 hora y media ', [90 * MINUTE]],
    ["Asa 45'", [45 * MINUTE]],
    ['Reposa 15 minutos antes ', [15 * MINUTE]],
    ['Reposa 15 minutos antes de cor', [15 * MINUTE]],
    ['Reposa 15 minutos antes de cortar.', [15 * MINUTE]],
    ['Sácalo 15 minutos antes de empezar.', []],
    ['Sácalo 15 minutos antes.', []],
    ['', []],
  ])('reads %j as far as it is finished', (text, times) => {
    expect(read(text, stepTimesWhileWriting)).toEqual(times);
  });
});
