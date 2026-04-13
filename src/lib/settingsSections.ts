export const SETTINGS_SECTIONS = ['profile', 'billing', 'api-keys', 'usage', 'security'] as const;

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

export const DEFAULT_SETTINGS_SECTION: SettingsSection = 'profile';

export function isSettingsSection(value: string | null | undefined): value is SettingsSection {
  return !!value && SETTINGS_SECTIONS.includes(value as SettingsSection);
}

export function resolveSettingsSection(value: string | null | undefined): SettingsSection {
  return isSettingsSection(value) ? value : DEFAULT_SETTINGS_SECTION;
}
