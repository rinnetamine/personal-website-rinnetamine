import { getProject } from '../data/projects';
import { bare } from './Cv';

/** The printed sheet that comes with a cartridge. */
export default function Leaflet() {
  const p = getProject('octa-coach')!;
  return (
    <>
      <h2>{p.title}</h2>
      <p>{p.description}</p>
      <dl>
        <div><dt>My role</dt><dd>{p.stats.find((s) => s.label === 'My role')!.value}</dd></div>
        <div><dt>Made with</dt><dd>{p.tech.join(', ')}</dd></div>
        <div><dt>Code</dt><dd><a href={p.github} target="_blank" rel="noreferrer">{bare(p.github)}</a></dd></div>
      </dl>
      {p.shots.map((s) => <figure key={s.label}><img src={s.src} alt={`${p.title}: ${s.label.toLowerCase()} screen`} width="960" height="540" /><figcaption>{s.label}</figcaption></figure>)}
    </>
  );
}
