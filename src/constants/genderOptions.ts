/** Valeurs alignées avec l’API profils (M / F). */
export const GENDER_OPTIONS = [
  { value: 'M', label: 'Masculin' },
  { value: 'F', label: 'Féminin' },
] as const

export type GenderValue = (typeof GENDER_OPTIONS)[number]['value']
