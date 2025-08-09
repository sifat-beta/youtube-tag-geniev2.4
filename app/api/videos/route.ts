
import { NextResponse } from 'next/server'

function norm(t: string) { return t.toLowerCase().trim().replace(/\s+/g, ' '); }
function tokenize(s: string) { return s.toLowerCase().replace(/[^\p{L}\p{N}\s]+/gu,' ').split(/\s+/).filter(Boolean); }
const STOP = new Set(['the','a','an','and','or','but','with','without','of','for','to','in','on','at','by','from','as','is','are','be','how','what','why','when','where','your','my','our','you','we','i','it','this','that','these','those','vs','&','-','—','–','official','video','new','season','episode','http','https','www','com','net','org','youtube','youtu','tiktok','shorts']);
const OFFTOPIC = new Set(['roblox','minecraft','fortnite','anime','manga','kpop','valorant','pubg','gta','tiktok','shorts']);

export const runtime = 'edge';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';
  const hl = 'en';
  const gl = 'US';
  if (!process.env.YT_API_KEY || !q) return NextResponse.json({ candidates: [] }, { status: 200 });
  try {
    const titleWords = tokenize(q).filter(w => !STOP.has(w));
    const titleSet = new Set(titleWords);
    const publishedAfter = new Date(Date.now() - 1000 * 60 * 60 * 24 * 120).toISOString();
    const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search');
    searchUrl.searchParams.set('part', 'snippet');
    searchUrl.searchParams.set('q', q);
    searchUrl.searchParams.set('type', 'video');
    searchUrl.searchParams.set('order', 'relevance');
    searchUrl.searchParams.set('maxResults', '25');
    searchUrl.searchParams.set('relevanceLanguage', hl);
    searchUrl.searchParams.set('publishedAfter', publishedAfter);
    searchUrl.searchParams.set('key', process.env.YT_API_KEY!);
    if (gl) searchUrl.searchParams.set('regionCode', gl);
    const sres = await fetch(searchUrl.toString());
    if (!sres.ok) return NextResponse.json({ candidates: [] });
    const sjson = await sres.json() as any;
    const ids: string[] = (sjson.items || []).map((it: any) => it.id?.videoId).filter(Boolean);
    if (!ids.length) return NextResponse.json({ candidates: [] });
    const vidsUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
    vidsUrl.searchParams.set('part', 'snippet,statistics');
    vidsUrl.searchParams.set('id', ids.slice(0, 25).join(','));
    vidsUrl.searchParams.set('key', process.env.YT_API_KEY!);
    const vres = await fetch(vidsUrl.toString());
    if (!vres.ok) return NextResponse.json({ candidates: [] });
    const vjson = await vres.json() as any;
    const bucket = new Map<string, number>();
    const bump = (t: string, s: number) => {
      const x = norm(t); if (!x) return; const wc = x.split(' ').length; if (wc > 4) return;
      if (STOP.has(x)) return; if (OFFTOPIC.has(x) && !titleSet.has(x)) return;
      bucket.set(x, (bucket.get(x) || 0) + s);
    };
    const overlapRatio = (textTokens: string[]) => {
      const set = new Set(textTokens.filter(w => !STOP.has(w))); let overlap = 0;
      for (const w of set) if (titleSet.has(w)) overlap++; const denom = Math.max(1, set.size); return overlap / denom;
    };
    for (const it of vjson.items || []) {
      const sn = it.snippet; const st = it.statistics || {}; const views = Number(st.viewCount || 0);
      const text = `${sn?.title || ''} ${(sn?.description || '')}`; const w = tokenize(text); const rel = overlapRatio(w);
      if (rel < 0.05) continue; const viewWeight = Math.log10((views || 1) + 9); const base = 2.0 * rel * viewWeight;
      (sn?.tags ?? []).forEach((t: string) => bump(t, base * 1.6));
      for (let i = 0; i < w.length; i++) bump(w[i], base * 0.4);
      for (let i = 0; i < w.length - 1; i++) bump(`${w[i]} ${w[i+1]}`, base * 0.9);
      for (let i = 0; i < w.length - 2; i++) bump(`${w[i]} ${w[i+1]} ${w[i+2]}`, base * 1.0);
    }
    const candidates = Array.from(bucket.entries()).sort((a,b)=>b[1]-a[1]).slice(0,140).map(([term,score])=>({term,score}));
    return NextResponse.json({ candidates });
  } catch {
    return NextResponse.json({ candidates: [] }, { status: 200 });
  }
}
