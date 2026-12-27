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
  return (sources || []).filter((s) => {
    const key = `${s.source || ''}|${s.url || ''}|${s.notes || ''}`;
    return (s.source || s.url) && !seen.has(key) && seen.add(key);
  });
}
