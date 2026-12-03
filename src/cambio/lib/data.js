export const toArray = (result) => {
  if (Array.isArray(result)) return result;
  return result?.items || [];
};