// What a visitor can hear of a show, for its card and its page. "Plays here" is only ever said of
// episodes with a stream that works; recordings on file without one are "in the collection".
const num = (n) => n.toLocaleString('en-US');

/** { kind: 'play' | 'have' | 'none', count, total, percent, label } */
export function stock({ logged = 0, onHand = 0, streams = 0 } = {}) {
  const count = streams || onHand;
  if (!count) return { kind: 'none', count: 0, total: logged, percent: 0, label: 'No audio yet' };
  const total = Math.max(logged, count);
  const amount = count === total ? (total === 1 ? '1 episode' : `All ${num(total)}`) : `${num(count)} of ${num(total)}`;
  return {
    kind: streams ? 'play' : 'have', count, total, percent: Math.round((count / total) * 100),
    label: `${amount} ${streams ? 'to play' : 'in collection'}`,
  };
}

/** What became of a show's episodes: { total, parts: [{ kind, count, label, x, width }] }. x and width are percent of the bar,
 *  at least 1 wide so a few episodes still show. Episodes nobody has recorded as surviving or lost are "Not Known". */
export function survival(logged, { episodes_surviving = 0, episodes_on_hand = 0, episodes_lost = 0 } = {}) {
  if (!logged) return { total: 0, parts: [] };
  const [surviving, have, lost] = [episodes_surviving, episodes_on_hand, episodes_lost].map((n) => Number(n) || 0);
  const parts = [
    { kind: 'have', count: have, label: 'In Our Collection' },
    { kind: 'elsewhere', count: Math.max(surviving - have, 0), label: 'Survive Elsewhere' },
    { kind: 'lost', count: lost, label: 'Known Lost' },
    { kind: 'unknown', count: Math.max(logged - Math.max(surviving, have) - lost, 0), label: 'Not Known' },
  ].filter((p) => p.count || p.kind === 'have');
  const size = (p) => (p.count ? Math.max(p.count / logged, 0.01) : 0);
  const all = parts.reduce((sum, p) => sum + size(p), 0) || 1;
  let x = 0;
  for (const p of parts) {
    p.x = Number(x.toFixed(2));
    p.width = Number(((size(p) / all) * 100).toFixed(2));
    x += (size(p) / all) * 100;
  }
  return { total: logged, parts };
}

/** The opening of a description: whole sentences, from 30 up to about 340 characters. */
export function lead(text) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  const m = /^.{30,340}?(?<!\b(?:[A-Z]|Mr|Mrs|Ms|Dr|St|Jr|Sr|Inc|Co|vs))[.!?]["”’)]*(?=\s+["“‘(]?[A-Z0-9]|$)/.exec(t);
  if (m) return m[0];
  return t.length <= 340 ? t : `${t.slice(0, 300).replace(/\s+\S*$/, '')}…`;
}

/** "56 shows, 1 in the collection"; a genre's own page names the kind: "56 detective radio shows, …" */
export const countLine = (shows, inCollection, [one, many] = ['show', 'shows']) => `${num(shows)} ${shows === 1 ? one : many}${inCollection ? `, ${num(inCollection)} in the collection` : ''}`;

const KINDS = {
  children: ["children's radio show", "children's radio shows"],
  soaps: ['radio soap opera', 'radio soap operas'],
  westerns: ['radio western', 'radio westerns'],
};
/** What a genre's shows are called in a sentence, [one, many]. */
export const genreKind = ({ slug, name }) => KINDS[slug] || [`${name.toLowerCase()} radio show`, `${name.toLowerCase()} radio shows`];

/** The sources to list on a page: each one once, though every fact cites its own. */
export function sourceList(sources) {
  const seen = new Set();
  // A note that names a database change is for the people who keep the data, not for visitors.
  return (sources || []).map((s) => (/\bV\d{4}\b/.test(s.notes || '') ? { ...s, notes: null } : s)).filter((s) => {
    const key = `${s.source || ''}|${s.url || ''}|${s.notes || ''}`;
    return (s.source || s.url) && !seen.has(key) && seen.add(key);
  });
}
