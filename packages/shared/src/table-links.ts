export const demoBranchSlug = 'standin-demo';
export const demoTableCodes = ['TABLE-01', 'TABLE-02', 'TABLE-03', 'TABLE-04', 'TABLE-05'] as const;

export type TableRoute = { branchSlug: string; tableCode: string };

export function isDemoTableCode(value: string): value is typeof demoTableCodes[number] {
  return (demoTableCodes as readonly string[]).includes(value);
}

export function tableLink(origin: string, tableCode: string, branchSlug = demoBranchSlug) {
  return new URL(`/t/${branchSlug}/${tableCode}`, origin).toString();
}

export function tableRouteFromPath(pathname: string): TableRoute | null {
  const match = pathname.match(/^\/t\/([a-z0-9-]+)\/([A-Z0-9-]{2,32})\/?$/i);
  if (!match) return null;
  return { branchSlug: match[1].toLowerCase(), tableCode: match[2].toUpperCase() };
}

export function tableFromPath(pathname: string, branchSlug = demoBranchSlug) {
  const route = tableRouteFromPath(pathname);
  return route?.branchSlug === branchSlug && isDemoTableCode(route.tableCode) ? route.tableCode : null;
}
