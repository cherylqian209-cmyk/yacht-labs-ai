import { normalizeAppSpec } from './normalize';
import type { AppSpec, SpecPatch } from './types';

export function mergeSpec(spec: AppSpec, patches: SpecPatch[]): AppSpec {
  return patches.reduce<AppSpec>((current, patch) => {
    switch (patch.op) {
      case 'set_metadata':
        return normalizeAppSpec({ ...current, metadata: { ...current.metadata, ...patch.payload } });
      case 'upsert_page':
        return normalizeAppSpec({
          ...current,
          pages: [...current.pages.filter((page) => page.id !== patch.payload.id), patch.payload],
        });
      case 'remove_page':
        return normalizeAppSpec({
          ...current,
          pages: current.pages.filter((page) => page.id !== patch.payload.id),
          navigation: current.navigation.filter((nav) => nav.pageId !== patch.payload.id),
        });
      case 'upsert_model':
        return normalizeAppSpec({
          ...current,
          models: [...current.models.filter((model) => model.name !== patch.payload.name), patch.payload],
        });
      case 'remove_model':
        return normalizeAppSpec({
          ...current,
          models: current.models.filter((model) => model.name !== patch.payload.name),
        });
      case 'set_navigation':
        return normalizeAppSpec({ ...current, navigation: patch.payload });
      default:
        return current;
    }
  }, normalizeAppSpec(spec));
}
