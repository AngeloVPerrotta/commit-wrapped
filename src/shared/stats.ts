// Cálculos sobre el calendario de contribuciones (un número por día, del 1/1 al 31/12).

/** Racha más larga de días seguidos con al menos una contribución. */
export function longestStreak(days: readonly number[]): number {
  let best = 0;
  let run = 0;
  for (const value of days) {
    run = value > 0 ? run + 1 : 0;
    if (run > best) best = run;
  }
  return best;
}

/** Días sin ninguna contribución: los «días sin tokens». */
export function daysWithoutTokens(days: readonly number[]): number {
  return days.filter((value) => value === 0).length;
}

/** Índice del día con más contribuciones (el primero si hay empate). */
export function busiestDay(days: readonly number[]): number {
  let index = 0;
  days.forEach((value, i) => {
    if (value > (days[index] ?? 0)) index = i;
  });
  return index;
}

/** Totales por semana de calendario (domingo a sábado), como el gráfico de GitHub. */
export function weeklyTotals(days: readonly number[], year: number): number[] {
  const offset = new Date(Date.UTC(year, 0, 1)).getUTCDay();
  const weeks: number[] = [];
  days.forEach((value, i) => {
    const w = Math.floor((offset + i) / 7);
    weeks[w] = (weeks[w] ?? 0) + value;
  });
  return weeks;
}

/** Nivel de color 0–4, con los mismos cortes para la web, la historia y la tarjeta. */
export function level(value: number): 0 | 1 | 2 | 3 | 4 {
  if (value <= 0) return 0;
  if (value < 4) return 1;
  if (value < 8) return 2;
  if (value < 13) return 3;
  return 4;
}

/** Fecha (UTC) del día número `index` del año. */
export const dayToDate = (year: number, index: number): Date => new Date(Date.UTC(year, 0, 1 + index));
