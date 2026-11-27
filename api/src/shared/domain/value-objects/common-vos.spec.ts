import { DateRange } from './date-range.vo';
import { Justification } from './justification.vo';
import { Percentage } from './percentage.vo';
import { Reason } from './reason.vo';
import { XpAmount } from './xp-amount.vo';
import { XpDelta } from './xp-delta.vo';

describe('XpAmount', () => {
  it('accepts integers >= 0 and compares by value', () => {
    expect(XpAmount.create(0).value).toBe(0);
    expect(XpAmount.create(10).equals(XpAmount.create(10))).toBe(true);
    expect(XpAmount.create(10).equals(XpAmount.create(11))).toBe(false);
  });
  it.each([-1, 1.5, Number.NaN])('rejects %s', (v) => {
    expect(() => XpAmount.create(v)).toThrow(
      expect.objectContaining({ code: 'INVALID_XP_AMOUNT' }),
    );
  });
});

describe('XpDelta', () => {
  it('accepts non-zero integers within bounds', () => {
    expect(XpDelta.create(-5).isNegative).toBe(true);
    expect(XpDelta.create(100000).isNegative).toBe(false);
    expect(XpDelta.create(7).equals(XpDelta.create(7))).toBe(true);
  });
  it.each([0, 100001, -100001, 1.2])('rejects %s', (v) => {
    expect(() => XpDelta.create(v)).toThrow(expect.objectContaining({ code: 'INVALID_XP_DELTA' }));
  });
});

describe('Percentage', () => {
  it('accepts 0..100 and computes floor of amount', () => {
    expect(Percentage.create(50).value).toBe(50);
    expect(Percentage.create(33).of(100)).toBe(33);
    expect(Percentage.create(20).of(55)).toBe(11);
    expect(Percentage.create(50).of(5)).toBe(2);
  });
  it.each([-1, 101, 2.5])('rejects %s', (v) => {
    expect(() => Percentage.create(v)).toThrow(
      expect.objectContaining({ code: 'INVALID_PERCENTAGE' }),
    );
  });
});

describe('Reason / Justification', () => {
  it('trims and enforces bounds', () => {
    expect(Reason.create('  um bom motivo  ').value).toBe('um bom motivo');
    expect(() => Reason.create('curto')).toThrow(
      expect.objectContaining({ code: 'INVALID_REASON' }),
    );
    expect(() => Reason.create('x'.repeat(501))).toThrow();
    expect(() => Reason.create(undefined as unknown as string)).toThrow();
    expect(Justification.create('x'.repeat(1000)).value).toHaveLength(1000);
    expect(() => Justification.create('x'.repeat(1001))).toThrow(
      expect.objectContaining({ code: 'INVALID_JUSTIFICATION' }),
    );
    expect(Reason.create('um bom motivo').equals(Reason.create('um bom motivo '))).toBe(true);
  });
});

describe('DateRange', () => {
  const a = new Date('2026-01-01T00:00:00Z');
  const b = new Date('2026-02-01T00:00:00Z');
  it('requires start < end and is defensive about mutation', () => {
    const range = DateRange.create(a, b);
    expect(range.start.getTime()).toBe(a.getTime());
    range.start.setFullYear(2000);
    expect(range.start.getTime()).toBe(a.getTime());
    expect(range.contains(new Date('2026-01-15T00:00:00Z'))).toBe(true);
    expect(range.contains(new Date('2026-03-01T00:00:00Z'))).toBe(false);
    expect(range.end.getTime()).toBe(b.getTime());
    expect(range.equals(DateRange.create(a, b))).toBe(true);
  });
  it('rejects equal, inverted and invalid dates', () => {
    expect(() => DateRange.create(a, a)).toThrow(
      expect.objectContaining({ code: 'INVALID_DATE_RANGE' }),
    );
    expect(() => DateRange.create(b, a)).toThrow();
    expect(() => DateRange.create(new Date('x'), a)).toThrow();
  });
});
