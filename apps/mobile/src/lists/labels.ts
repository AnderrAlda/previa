import type { ListProblem } from '@previa/core';
import { ListFailure } from '../data/lists';

const FIELD_NAME = { title: 'el título', description: 'la descripción', note: 'la nota' } as const;

export function problemMessage(problem: ListProblem): string {
  switch (problem.kind) {
    case 'invalid':
      return problem.field === 'title'
        ? 'ponle título a la lista, hasta 80 letras.'
        : problem.field === 'description'
          ? 'la descripción llega hasta 500 letras.'
          : 'la nota llega hasta 280 letras.';
    case 'blocked':
      return `${FIELD_NAME[problem.field]} no pasa el filtro. sin etiquetas ni insultos.`;
    case 'duplicate':
      return 'ese sitio ya está en la lista.';
    case 'unknown':
      return 'no ha salido. prueba otra vez en un rato.';
  }
}

export function problemOf(error: unknown): ListProblem {
  return error instanceof ListFailure ? error.problem : { kind: 'unknown' };
}

export const AUDIENCE_NOTE = { public: null, followers: 'solo seguidores', chosen: 'secreto' } as const;
