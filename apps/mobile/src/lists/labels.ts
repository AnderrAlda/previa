import { t, type ListProblem } from '@previa/core';
import { live } from '../lib/live';

export function problemMessage(problem: ListProblem): string {
  switch (problem.kind) {
    case 'invalid':
      return t.lists.invalid[problem.field];
    case 'blocked':
      return t.lists.blocked[problem.field];
    case 'duplicate':
      return t.lists.duplicate;
    case 'unknown':
      return t.common.tryAgainLater;
  }
}

export const AUDIENCE_NOTE = live(() => ({ public: null, followers: t.lists.audience.followers, chosen: t.common.secret }));
