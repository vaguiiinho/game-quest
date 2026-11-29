import type { ReactNode } from 'react';
import { OL, OUTLINE, ST } from './paint';

type EyeProps = { cx: number; n: number; p: string; iris: string; kind: string; skin: string; lid?: number; big?: boolean; low: boolean };

function Eye({ cx, n, p, iris, kind, skin, lid, big, low }: EyeProps) {
  if (low) {
    return (
      <g data-eye="simple">
        <circle cx={cx} cy={78.8} r={4.2} fill={iris} data-iris={iris} />
        <circle cx={cx} cy={78.8} r={2} fill={OUTLINE} />
      </g>
    );
  }
  const w = `M${cx - 7.5} 79.5q7.5-9 15 0q-7.5 6.5-15 0z`;
  const id = `${p}-e${n}`;
  return (
    <g data-eye="full">
      <clipPath id={id}><path d={w} /></clipPath>
      <path d={w} fill="#fff" data-sclera="true" />
      <g clipPath={`url(#${id})`}>
        <circle cx={cx} cy={78.8} r={4.7} fill={iris} data-iris={iris} />
        {kind === 'ec-ruby' ? <circle cx={cx} cy={78.8} r={4.2} fill="none" stroke="#7F1D1D" strokeWidth="1.2" /> : null}
        {kind === 'ec-amber' ? <circle cx={cx} cy={78.8} r={3.2} fill="#FCD34D" opacity=".35" /> : null}
        <circle cx={cx} cy={78.8} r={2.2} fill={OUTLINE} />
        <circle cx={cx + 1.7} cy={76.9} r={1.4} fill="#fff" data-shine="true" className={kind === 'ec-arcane' ? 'motion-safe:animate-glow-sweep' : undefined} />
        {big || kind === 'ec-amber' || kind === 'ec-ruby' ? <circle cx={cx - 1.8} cy={81} r={0.8} fill="#fff" /> : null}
        {kind === 'ec-ruby' ? <path d={`M${cx - 2.6} 77.4l.9-.9.9.9-.9.9z`} fill="#fff" opacity=".85" /> : null}
        {lid ? <path d={`M${cx - 8} 66H${cx + 8}V${lid}q-8 2.5-16 0z`} fill={skin} /> : null}
      </g>
      {lid ? <path d={`M${cx - 8} ${lid + 0.6}q8 2.5 16 0`} {...OL} strokeWidth="2.4" /> : <path d={`M${cx - 8.2} 80.2q8.2-10 16.4 0`} {...OL} strokeWidth="2.4" />}
      <path d={`M${cx - 4.5} 83.2q4.5 1.5 9 0`} {...OL} strokeOpacity=".3" strokeWidth="1" />
    </g>
  );
}

type FaceProps = { id: string; p: string; low: boolean; seed: number; animate?: boolean; skin: string; eye: string; eyeId: string };

/** Rosto: olhos com esclera/íris/brilho (cor em `eye`), sobrancelhas e boca. `low` simplifica o olho e tira sobrancelhas. */
export function Face({ id, p, low, seed, animate = false, skin, eye, eyeId }: FaceProps) {
  const E = (lid?: number, big?: boolean) => (
    <>
      <Eye cx={90} n={1} p={p} iris={eye} kind={eyeId} skin={skin} lid={lid} big={big} low={low} />
      <Eye cx={110} n={2} p={p} iris={eye} kind={eyeId} skin={skin} lid={lid} big={big} low={low} />
    </>
  );
  const br = (d: string, w = 2.8) => <path d={d} {...OL} strokeWidth={w} />;
  let eyes: ReactNode;
  let brows: ReactNode = null;
  let mouth: ReactNode;
  switch (id) {
    case 'face-02':
      eyes = E(76.4);
      brows = br('M83 70l13 3.5M117 70l-13 3.5', 3.2);
      mouth = br('M94 96.5h12', 2.2);
      break;
    case 'face-03':
      eyes = br('M84 80q6-6.5 12 0M104 80q6-6.5 12 0', 2.4);
      brows = br('M84 69q6-4 12-1M104 68q6-3 12 1', 2.6);
      mouth = (
        <>
          <path d="M91.5 93q8.5 10 17 0q-8.5 2.6-17 0z" fill="#7F1D1D" {...ST} />
          <path d="M93.5 93.7q6.5 1.6 13 0l-.8 2q-5.7 1.2-11.4 0z" fill="#fff" />
        </>
      );
      break;
    case 'face-04':
      eyes = E(77);
      brows = <>{br('M83 71.5h13M104 70q6-4.5 12-1.5')}</>;
      mouth = br('M97 96.5q3-1 6 0', 2);
      break;
    case 'face-05':
      eyes = E(75.8, true);
      brows = br('M82 69.5l15 3M118 69.5l-15 3', 3.4);
      mouth = br('M93 95.5q8 3.5 15-2.5', 2.2);
      break;
    default:
      eyes = E();
      brows = br('M83 69.5q6.5-3.5 13-.5M104 69q6.5-3 13 .5', 2.6);
      mouth = br('M94 95q6 4 12 0', 2);
  }
  return (
    <g data-layer="face" data-item={id}>
      <g
        data-eyes="true"
        className={animate ? 'motion-safe:animate-blink' : undefined}
        style={{ transformBox: 'fill-box', transformOrigin: 'center', animationDelay: `-${seed % 5}s` }}
      >
        {eyes}
      </g>
      {low ? null : brows}
      {mouth}
    </g>
  );
}
