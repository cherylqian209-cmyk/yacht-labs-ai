import type { AppSpec } from '../appspec/types';

export interface GeneratedRoute {
  id: string;
  path: string;
  pageType: string;
  title: string;
}

export function renderRouteMap(spec: AppSpec): GeneratedRoute[] {
  return spec.pages.map((page) => ({
    id: page.id,
    path: page.path,
    pageType: page.type,
    title: page.title,
  }));
}

export function renderRouteMapModule(spec: AppSpec): string {
  return `export const generatedRouteMap = ${JSON.stringify(renderRouteMap(spec), null, 2)} as const;\n`;
}
