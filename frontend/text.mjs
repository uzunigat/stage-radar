export const fold = (s) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
