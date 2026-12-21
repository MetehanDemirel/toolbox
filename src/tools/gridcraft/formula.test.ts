import { describe, expect, it } from 'vitest';
import { addr, Calc, colIndex, colName, formatValue, isErr, literal, shiftFormula } from './formula';

const sheet = (cells: Record<string, string>) => new Calc({ get: (a) => cells[a] });

describe('GridCraft formulas', () => {
  it('addresses', () => {
    expect(colName(0)).toBe('A');
    expect(colName(25)).toBe('Z');
    expect(colName(26)).toBe('AA');
    expect(colIndex('AB')).toBe(27);
    expect(addr(9, 2)).toBe('C10');
  });

  it('arithmetic, precedence and references', () => {
    const c = sheet({ A1: '2', A2: '3', A3: '=A1+A2*4', A4: '=(A1+A2)*4', A5: '=2^3^2', A6: '=-A1^2', A7: '=10%' });
    expect(c.value('A3')).toBe(14);
    expect(c.value('A4')).toBe(20);
    expect(c.value('A5')).toBe(512);
    expect(c.value('A6')).toBe(4);
    expect(c.value('A7')).toBeCloseTo(0.1);
  });

  it('functions over ranges', () => {
    const c = sheet({ A1: '1', A2: '2', A3: 'x', A4: '4', B1: '=SUM(A1:A4)', B2: '=AVERAGE(A1:A4)', B3: '=COUNT(A1:A4)', B4: '=COUNTA(A1:A4)', B5: '=MAX(A1:A4)', B6: '=COUNTIF(A1:A4,">1")', B7: '=SUMIF(A1:A4,">=2")' });
    expect(c.value('B1')).toBe(7);
    expect(c.value('B2')).toBeCloseTo(7 / 3);
    expect(c.value('B3')).toBe(3);
    expect(c.value('B4')).toBe(4);
    expect(c.value('B5')).toBe(4);
    expect(c.value('B6')).toBe(2);
    expect(c.value('B7')).toBe(6);
  });

  it('logic, text and lookups', () => {
    const c = sheet({
      A1: 'elma', B1: '5', A2: 'armut', B2: '7',
      C1: '=IF(B1>6,"çok","az")', C2: '=VLOOKUP("armut",A1:B2,2,FALSE)', C3: '="Toplam: "&SUM(B1:B2)',
      C4: '=UPPER(A1)', C5: '=IFERROR(1/0,"yok")', C6: '=ROUND(2.345,2)', C7: '=XLOOKUP("elma",A1:A2,B1:B2)',
    });
    expect(c.value('C1')).toBe('az');
    expect(c.value('C2')).toBe(7);
    expect(c.value('C3')).toBe('Toplam: 12');
    expect(c.value('C4')).toBe('ELMA');
    expect(c.value('C5')).toBe('yok');
    expect(c.value('C6')).toBe(2.35);
    expect(c.value('C7')).toBe(5);
  });

  it('errors and cycles', () => {
    const c = sheet({ A1: '=1/0', A2: '=A3', A3: '=A2', A4: '=FOO(1)', A5: '=A1+1', A6: '=SUM(' });
    expect(String(c.value('A1'))).toBe('#DIV/0!');
    expect(isErr(c.value('A2'))).toBe(true);
    expect(String(c.value('A4'))).toBe('#NAME?');
    expect(String(c.value('A5'))).toBe('#DIV/0!');
    expect(isErr(c.value('A6'))).toBe(true);
  });

  it('parses Turkish and English number input', () => {
    expect(literal('1.234,5')).toBe(1234.5);
    expect(literal('1,234.5')).toBe(1234.5);
    expect(literal('3,5')).toBe(3.5);
    expect(literal('12%')).toBeCloseTo(0.12);
    expect(literal('abc')).toBe('abc');
  });

  it('shifts relative references when copying', () => {
    expect(shiftFormula('=A1+$B$2+C$3+$D4', 1, 1)).toBe('=B2+$B$2+D$3+$D5');
    expect(shiftFormula('=SUM(A1:A3)&"A1"', 2, 0)).toBe('=SUM(A3:A5)&"A1"');
    expect(shiftFormula('=A1', -1, 0)).toBe('=#REF!');
  });

  it('formats', () => {
    expect(formatValue(1234.5, 'number', 'en-US')).toBe('1,234.50');
    expect(formatValue(0.25, 'percent', 'en-US')).toBe('25%');
    expect(formatValue(45658, 'date', 'en-US')).toBe('1/1/2025');
  });
});
