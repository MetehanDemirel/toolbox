export type Sex = 'f' | 'm';

export const bmi = (kg: number, cm: number) => kg / (cm / 100) ** 2;

export function bmiClass(b: number): { tr: string; en: string; tone: 'ok' | 'warn' | 'err' } {
  if (b < 18.5) return { tr: 'Zayıf', en: 'Underweight', tone: 'warn' };
  if (b < 25) return { tr: 'Normal', en: 'Normal', tone: 'ok' };
  if (b < 30) return { tr: 'Fazla kilolu', en: 'Overweight', tone: 'warn' };
  return { tr: 'Obez', en: 'Obese', tone: 'err' };
}

/** Mifflin–St Jeor basal metabolic rate, kcal/day. */
export const bmr = (sex: Sex, kg: number, cm: number, age: number) => 10 * kg + 6.25 * cm - 5 * age + (sex === 'm' ? 5 : -161);

export const ACTIVITY = [
  { f: 1.2, tr: 'Hareketsiz', en: 'Sedentary' },
  { f: 1.375, tr: 'Az aktif (1–3 gün)', en: 'Light (1–3 days)' },
  { f: 1.55, tr: 'Orta (3–5 gün)', en: 'Moderate (3–5 days)' },
  { f: 1.725, tr: 'Çok aktif (6–7 gün)', en: 'Very active (6–7 days)' },
  { f: 1.9, tr: 'Sporcu', en: 'Athlete' },
];

/** Healthy weight range for BMI 18.5–24.9 at a given height. */
export const healthyRange = (cm: number): [number, number] => [18.5 * (cm / 100) ** 2, 24.9 * (cm / 100) ** 2];

/** Daily water need ≈ 33 ml per kg body weight (+ ~0.5 L per hour of exercise). */
export const waterLitres = (kg: number, exerciseHours = 0) => kg * 0.033 + exerciseHours * 0.5;

export function macros(kcal: number, split: { p: number; c: number; f: number }) {
  return { protein: (kcal * split.p) / 4, carbs: (kcal * split.c) / 4, fat: (kcal * split.f) / 9 };
}

/** US Navy body-fat estimate (cm). */
export function navyBodyFat(sex: Sex, cm: number, waist: number, neck: number, hip = 0): number {
  const log = Math.log10;
  return sex === 'm' ? 495 / (1.0324 - 0.19077 * log(waist - neck) + 0.15456 * log(cm)) - 450 : 495 / (1.29579 - 0.35004 * log(waist + hip - neck) + 0.221 * log(cm)) - 450;
}
