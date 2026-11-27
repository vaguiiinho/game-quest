import { ValueObject } from './value-object';

class Money extends ValueObject<{ amount: number; at: Date; tags: string[] }> {
  static of(amount: number, at: Date, tags: string[] = []): Money {
    return new Money({ amount, at, tags });
  }
  get amount(): number {
    return this.props.amount;
  }
}

class Other extends ValueObject<{ amount: number; at: Date; tags: string[] }> {
  static of(amount: number, at: Date): Other {
    return new Other({ amount, at, tags: [] });
  }
}

describe('ValueObject', () => {
  const at = new Date('2026-01-05T03:00:00.000Z');

  it('is structurally equal by props (including dates and arrays)', () => {
    expect(Money.of(10, at, ['a']).equals(Money.of(10, new Date(at.getTime()), ['a']))).toBe(true);
    expect(Money.of(10, at).equals(Money.of(11, at))).toBe(false);
    expect(Money.of(10, at, ['a']).equals(Money.of(10, at, ['a', 'b']))).toBe(false);
    expect(Money.of(10, at).equals(Money.of(10, new Date(0)))).toBe(false);
  });

  it('is not equal to null/undefined or another VO type', () => {
    expect(Money.of(10, at).equals(null)).toBe(false);
    expect(Money.of(10, at).equals(undefined)).toBe(false);
    expect(Money.of(10, at).equals(Other.of(10, at))).toBe(false);
  });

  it('freezes props', () => {
    const money = Money.of(10, at);
    expect(() => {
      (money as unknown as { props: { amount: number } }).props.amount = 99;
    }).toThrow(TypeError);
    expect(money.amount).toBe(10);
  });
});
