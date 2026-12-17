export function match<
  T extends Record<string, any>,
  K extends keyof T,
  M extends { [V in T[K] & PropertyKey]: (val: V) => unknown },
>(obj: T, key: K, matcher: M): ReturnType<M[keyof M]>;
export function match(
  obj: Record<string, any>,
  key: string,
  matcher: Record<PropertyKey, (val: any) => unknown>,
) {
  const v = obj[key];
  return matcher[v](v);
}
