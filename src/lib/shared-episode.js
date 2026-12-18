// Episodes that appear on more than one show, and productions of the same script on other shows.
//   home          the show that owns a shared episode (The War of the Worlds #1 → Mercury Theatre #17)
//   presented_as  shows that present this episode as one of theirs (Mercury #17 → The War of the Worlds #1)
//   other_productions  the same script produced on another show (Mercury #17 ↔ Lux #910)
import { episodePath } from './episode-url.js';
import { formatDate } from './show-text.js';

const link = (show, ep) => ({
  show: show.title,
  showHref: `/shows/${show.slug}/`,
  number: ep.episode_number ?? null,
  title: ep.title || null,
  date: ep.released ? formatDate(ep.released, ep.released_precision || 'day') : '',
  href: episodePath(show.slug, { number: ep.episode_number, title: ep.title, id: ep.episode_id }),
});

export function sharedLinks(e) {
  const home = e.home ? link(e.home, { ...e, episode_number: e.home.episode_number }) : null;
  const presentedAs = (e.presented_as || []).filter((p) => p.show.slug !== e.show?.slug).map((p) => link(p.show, { ...e, episode_number: p.episode_number }));
  const others = (e.other_productions || []).map((o) => ({ ...link(o.show, o), relation: o.relation }));
  return { home, presentedAs, others };
}
