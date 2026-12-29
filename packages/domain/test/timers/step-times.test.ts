import { describe, expect, it } from 'vitest';

import { LONGEST_TIMER_SECONDS, stepTimes } from '../../src/timers/step-times.js';

const MINUTE = 60;
const HOUR = 60 * MINUTE;

const read = (text: string) => stepTimes(text).map(({ seconds }) => seconds);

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

  it.each([
    ['Sofríe el ajo 2 minutos y cocina 15 minutos más.', [2 * MINUTE, 15 * MINUTE]],
    ['Hornea 20 minutos a 220 °C, baja y hornea otros 25 minutos.', [20 * MINUTE, 25 * MINUTE]],
    ['Hornea 1 hora y media hora más tapado.', [HOUR, 30 * MINUTE]],
    ['Hornea 1 hora y 2 horas de reposo.', [HOUR, 2 * HOUR]],
  ])('reads each time of %j, in its order', (text, times) => {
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
    'Cuece 1/3 hora.',
    'Cuece 10,15 minutos.',
    "Cuece 30'' y sirve.",
    'Cuece 1 h 30 huevos.',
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
    ['Sofríe 2 min y cuece hora y media.', ['2 min', 'hora y media']],
    ['🍞 Déjalo dieciséis minutos'.normalize('NFD'), ['dieciséis minutos'.normalize('NFD')]],
  ])('says where each time of %j is written', (text, written) => {
    expect(stepTimes(text).map(({ start, end }) => text.slice(start, end))).toEqual(written);
  });
});
