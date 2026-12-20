export const LETTERS: [string, number][] = [
  ['AA', 4.0], ['BA', 3.5], ['BB', 3.0], ['CB', 2.5], ['CC', 2.0], ['DC', 1.5], ['DD', 1.0], ['FD', 0.5], ['FF', 0],
];

export interface Course {
  name: string;
  credit: number;
  letter: string;
}

export function gpa(courses: Course[]): { gpa: number; credits: number; passed: number } {
  let pts = 0;
  let credits = 0;
  let passed = 0;
  for (const c of courses) {
    const v = LETTERS.find(([l]) => l === c.letter)?.[1];
    if (v === undefined || !(c.credit > 0)) continue;
    pts += v * c.credit;
    credits += c.credit;
    if (v >= 1) passed += c.credit;
  }
  return { gpa: credits ? pts / credits : 0, credits, passed };
}

/** Net = correct − wrong / k (YKS: k=4, LGS: k=3). */
export const net = (correct: number, wrong: number, k: number) => Math.max(0, correct - wrong / k);

export interface Section {
  id: string;
  tr: string;
  questions: number;
  coef: number;
}

/** Approximate coefficients (ÖSYM changes them yearly; the UI lets users edit). */
export const TYT: Section[] = [
  { id: 'tr', tr: 'Türkçe', questions: 40, coef: 3.3 },
  { id: 'sos', tr: 'Sosyal Bilimler', questions: 20, coef: 3.4 },
  { id: 'mat', tr: 'Temel Matematik', questions: 40, coef: 3.3 },
  { id: 'fen', tr: 'Fen Bilimleri', questions: 20, coef: 3.4 },
];

export const LGS: Section[] = [
  { id: 'tr', tr: 'Türkçe', questions: 20, coef: 4 },
  { id: 'mat', tr: 'Matematik', questions: 20, coef: 4 },
  { id: 'fen', tr: 'Fen Bilimleri', questions: 20, coef: 4 },
  { id: 'ink', tr: 'T.C. İnkılap Tarihi', questions: 10, coef: 1 },
  { id: 'din', tr: 'Din Kültürü', questions: 10, coef: 1 },
  { id: 'ing', tr: 'Yabancı Dil', questions: 10, coef: 1 },
];

export function weighted(sections: Section[], nets: Record<string, number>, base: number): number {
  return base + sections.reduce((a, s) => a + (nets[s.id] ?? 0) * s.coef, 0);
}
