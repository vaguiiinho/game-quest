import { HEAD, OL, ST, TORSO, skinOf } from './paint';

/** Pescoço, torso, orelhas e cabeça. Em `low` saem sombreamento, blush e nariz (D2). */
export function Body({ id, p, low }: { id: string; p: string; low: boolean }) {
  const k = skinOf(id);
  return (
    <g data-layer="body" data-item={id}>
      <path d="M90 96v38h20V96z" fill={k} {...ST} />
      {low ? null : <path d="M90 101q10 11 20 0v11q-10 7-20 0z" fill="#000" opacity=".2" />}
      <path d={TORSO} fill={k} {...ST} />
      <ellipse data-ear="true" cx="74.5" cy="81" rx="5" ry="7.5" fill={k} {...ST} />
      <ellipse data-ear="true" cx="125.5" cy="81" rx="5" ry="7.5" fill={k} {...ST} />
      {low ? null : <path d="M73 78q2.5 1 2 5M127 78q-2.5 1-2 5" {...OL} strokeOpacity=".4" strokeWidth="1.4" />}
      <path d={HEAD} fill={k} {...ST} />
      {low ? null : (
        <>
          <g clipPath={`url(#${p}-head)`} data-shading="true">
            <path d="M110 44C132 58 128 96 98 110H130V44Z" fill="#000" opacity=".13" />
            <ellipse cx="86" cy="60" rx="9" ry="5" fill="#fff" opacity=".14" />
          </g>
          <g data-blush="true">
            <ellipse cx="83.5" cy="91" rx="5" ry="2.8" fill="#F43F5E" opacity=".18" />
            <ellipse cx="116.5" cy="91" rx="5" ry="2.8" fill="#F43F5E" opacity=".18" />
          </g>
          <path data-nose="true" d="M100.5 83q-3.2 5.5-1.6 7q2 1 4.2-.4" {...OL} strokeOpacity=".55" strokeWidth="1.6" />
        </>
      )}
    </g>
  );
}
