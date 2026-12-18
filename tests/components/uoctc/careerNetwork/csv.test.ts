import { describe, expect, it } from 'vitest';
import {
  cellNumber,
  latinDigits,
  parseCsv,
  splitValues,
} from '../../../../app/components/uoctc/careerNetwork/csv';

describe('parseCsv', () => {
  it('reads quoted cells holding commas, quotes and line breaks', () => {
    expect(parseCsv('a,b\r\n"x, y","say ""hi""\nthere"\r\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"\nthere'],
    ]);
  });

  it('drops the byte order mark and keeps empty cells', () => {
    expect(parseCsv('﻿المفتاح,عربي,English\nk,,\n')).toEqual([
      ['المفتاح', 'عربي', 'English'],
      ['k', '', ''],
    ]);
  });

  it('reads the last row without a line break', () => {
    expect(parseCsv('a,b\nc,d')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ]);
  });
});

describe('cell values', () => {
  it('reads digits typed in Arabic', () => {
    expect(latinDigits('٢١٣٣ ۴۵')).toBe('2133 45');
  });

  it('splits a cell on every separator the merchant may type', () => {
    expect(splitValues('موظف، مدير أو قيادي;  طالب|باحث عن عمل\nأخرى؛ ,')).toEqual([
      'موظف',
      'مدير أو قيادي',
      'طالب',
      'باحث عن عمل',
      'أخرى',
    ]);
    expect(splitValues('')).toEqual([]);
  });

  it('reads whole numbers only', () => {
    expect(cellNumber('١٠')).toBe(10);
    expect(cellNumber(' 3 ')).toBe(3);
    expect(cellNumber('-2')).toBe(-2);
    expect(cellNumber('أول')).toBeUndefined();
    expect(cellNumber('')).toBeUndefined();
  });
});
