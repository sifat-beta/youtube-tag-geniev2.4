
import { NextResponse } from 'next/server'

export const runtime = 'nodejs'

function normalize(t: string) { return t.toLowerCase().trim().replace(/\s+/g, ' '); }
function tokens(s: string){ return s.toLowerCase().replace(/[^\p{L}\p{N}\s]+/gu,' ').split(/\s+/).filter(Boolean) }
const STOP = new Set(['the','a','an','and','or','but','with','without','of','for','to','in','on','at','by','from','as','is','are','be','how','what','why','when','where','your','my','our','you','we','i','it','this','that','these','those','vs']);
const OFFTOPIC = new Set(['roblox','minecraft','fortnite','anime','manga','valorant','pubg','gta','tiktok','shorts','http','https','www','com']);

const CATEGORY_HINTS: Record<string, string[]> = {
  history: ['king','queen','emperor','war','medieval','ancient','dynasty','pharaoh','empire','colony','battle','roman','greek','monarch','royal'],
  science: ['experiment','physics','chemistry','biology','medical','neuron','genome','space','nasa','astronomy','quantum','gravity','black hole'],
  tech: ['iphone','samsung','apple','google','ai','camera','laptop','gpu','android','ios','pixel','galaxy','review','vs','benchmark'],
  finance: ['stocks','market','bitcoin','crypto','invest','budget','money','bank','interest','loan','trading','recession'],
  true_story: ['true story','real story','documentary','explained','based on','history','bizarre','unbelievable','mystery'],
};

const EXPANDERS: Record<string, string[]> = {
  death: ['bizarre deaths','strange deaths','unusual deaths','weird deaths','deadly history','fatal history','unbelievable deaths'],
  king: ['royal history','monarchy','kings and queens','medieval kings','ancient kings','royal scandal','palace history'],
  pee: ['urinary retention','bladder','medical history','weird medical facts','human body facts'],
};

async function datamuseRelated(word: string): Promise<string[]> {
  try {
    const url = `https://api.datamuse.com/words?ml=${encodeURIComponent(word)}&max=8`;
    const r = await fetch(url, { next: { revalidate: 3600 } });
    const json = await r.json() as { word: string }[];
    return (json || []).map(x => x.word);
  } catch { return []; }
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';
  if (!q) return NextResponse.json({ candidates: [] }, { status: 200 });

  try {
    const nlp = (await import('compromise')).default as any;
    const doc = nlp(q);
    const nouns: string[] = doc.nouns().out('array') || [];
    const terms = Array.from(new Set(nouns.map((n: string) => n.toLowerCase()))).filter(w => w && !STOP.has(w) && w.length > 2);

    const categories: string[] = [];
    for (const [cat, keys] of Object.entries(CATEGORY_HINTS)) {
      if (keys.some(k => q.toLowerCase().includes(k))) categories.push(cat);
    }

    const bucket = new Map<string, number>();
    const bump = (t: string, s: number) => {
      const x = normalize(t);
      if (!x) return;
      if (x.split(' ').length > 4) return;
      if (OFFTOPIC.has(x)) return;
      bucket.set(x, (bucket.get(x) || 0) + s);
    };

    for (const t of terms) {
      if (EXPANDERS[t]) EXPANDERS[t].forEach(e => bump(e, 2.4));
      const rel = await datamuseRelated(t);
      rel.slice(0, 6).forEach(w => bump(`${w}`, 1.2));
      for (const cat of categories) bump(`${t} ${cat}`, 1.5);
      ['explained','documentary','true story','history facts','mystery'].forEach(sfx => bump(`${t} ${sfx}`, 1.6));
    }

    if (categories.includes('history') || categories.includes('true_story')) {
      ['bizarre history','weird facts','unbelievable true story','historical mystery','royal history','medieval history','history documentary','did you know'].forEach(t => bump(t, 2.0));
    }

    const candidates = Array.from(bucket.entries()).sort((a,b)=>b[1]-a[1]).slice(0,120).map(([term,score])=>({term,score}));
    return NextResponse.json({ candidates });
  } catch {
    return NextResponse.json({ candidates: [] }, { status: 200 });
  }
}
