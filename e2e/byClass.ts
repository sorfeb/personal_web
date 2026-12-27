/**
 * Finds an element by the local name of its CSS module class. The bundler decides the rest of
 * the generated name, so nothing else in it can be relied on.
 */
export const byClass = (name: string) => `:is([class$="_${name}"], [class*="_${name} "])`;
