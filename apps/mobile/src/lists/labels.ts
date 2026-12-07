import type { ListProblem } from '@previa/core';

const INVALID = {
  title: 'ponle título a la lista, hasta 80 letras.',
  description: 'la descripción llega hasta 500 letras.',
  note: 'la nota llega hasta 280 letras.',
} as const;

const FIELD_NAME = { title: 'el título', description: 'la descripción', note: 'la nota' } as const;

export function problemMessage(problem: ListProblem): string {
  switch (problem.kind) {
    case 'invalid':
      return INVALID[problem.field];
    case 'blocked':
      return `${FIELD_NAME[problem.field]} no pasa el filtro. sin etiquetas ni insultos.`;
    case 'duplicate':
      return 'ese sitio ya está en la lista.';
    case 'unknown':
      return 'no ha salido. prueba otra vez en un rato.';
  }
}

export const AUDIENCE_NOTE = { public: null, followers: 'solo seguidores', chosen: 'secreto' } as const;
