import type { Visibility } from './enums';
import { nightDateLabel } from './nights';

// What leaves the app when you share: a deep-link path (the app turns it into a url)
// and the words that go with it. Nothing here may carry what RLS would hide.

const LIST_LINES = 5;

type ShareableList = {
  id: string;
  title: string;
  visibility: Visibility;
  items: readonly { venue: { name: string } }[];
};

export type ListShare = {
  path: string;
  // A list that is not public shares only its hook: who it is from and how to see it.
  locked: boolean;
  title: string;
  lines: string[];
  more: number;
  message: string;
};

export function listShare(list: ShareableList, owner: string): ListShare {
  if (list.visibility !== 'public') {
    const title = `lista secreta de @${owner}`;
    const hook = list.visibility === 'followers' ? `sigue a @${owner} para verla.` : 'solo la enseña a su gente.';
    // The link goes where you can follow; the list itself would look empty to a stranger.
    return { path: `/u/${owner}`, locked: true, title, lines: [hook], more: 0, message: `${title}. ${hook}` };
  }
  const names = list.items.map((i) => i.venue.name);
  return {
    path: `/lists/${list.id}`,
    locked: false,
    title: list.title,
    lines: names.slice(0, LIST_LINES),
    more: Math.max(0, names.length - LIST_LINES),
    message: `«${list.title}», una lista de @${owner} en previa`,
  };
}

export function nightShare(night: { id: string; nightOf: string }, owner: string) {
  return { path: `/night/${night.id}`, message: `la noche del ${nightDateLabel(night.nightOf)} de @${owner} en previa` };
}

export function profileShare(username: string) {
  return { path: `/u/${username}`, message: `@${username} en previa` };
}

