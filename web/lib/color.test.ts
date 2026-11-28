import { darken, luminance, readableOn } from './color';

describe('color', () => {
  it('picks readable text color', () => {
    expect(readableOn('#FFFFFF')).toBe('#0f172a');
    expect(readableOn('#000000')).toBe('#fff');
    expect(readableOn('#1E3A8A')).toBe('#fff');
    expect(readableOn('#FACC15')).toBe('#0f172a');
  });
  it('computes luminance and ignores invalid hex', () => {
    expect(luminance('#FFFFFF')).toBeCloseTo(1, 2);
    expect(luminance('nope')).toBe(0);
  });
  it('darkens', () => {
    expect(darken('#FF8000', 0.5)).toBe('#804000');
    expect(darken('bad', 0.3)).toBe('bad');
  });
});
