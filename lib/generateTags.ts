
import { STOP, tokens, normalize } from './text'

async function getSuggest(q: string) {
  const res = await fetch(`/api/suggest?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
  const data = await res.json() as { suggestions: string[] };
  return data.suggestions ?? [];
}
async function getVideoCandidates(q: string) {
  const res = await fetch(`/api/videos?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
  const data = await res.json() as { candidates?: { term:string, score:number }[] };
  return data.candidates ?? [];
}
async function getSemantic(q: string) {
  const res = await fetch(`/api/semantic?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
  const data = await res.json() as { candidates?: { term:string, score:number }[] };
  return data.candidates ?? [];
}

export async function generateTags({ title, count = 18 }:{title:string,count?:number}) {
  const titleWords = tokens(title).filter(w=>!STOP.has(w));
  const titleSet = new Set(titleWords);

  const [sugg, mined, semantic] = await Promise.all([
    getSuggest(title),
    getVideoCandidates(title),
    getSemantic(title)
  ]);

  const keepSuggest = (s:string) => tokens(s).some(x => titleSet.has(x));

  const scores = new Map<string, number>();
  const bump = (t:string, s:number) => {
    const x = normalize(t);
    if (!x) return;
    const wc = x.split(' ').length;
    if (wc>4) return;
    scores.set(x, (scores.get(x)||0) + s);
  };

  titleWords.forEach(w => bump(w, 0.2));
  sugg.filter(keepSuggest).forEach(s => bump(s, 2.0));
  mined.forEach(({term, score}) => bump(term, score));
  semantic.forEach(({term, score}) => bump(term, score));

  const ranked = Array.from(scores.entries())
    .filter(([t]) => t.length>=2)
    .sort((a,b)=> b[1]-a[1])
    .map(([t])=>t);

  const out:string[]=[]; const seen=new Set<string>();
  for (const t of ranked) {
    if (out.length>=count) break;
    if (!seen.has(t)) { seen.add(t); out.push(t); }
  }
  return out;
}
