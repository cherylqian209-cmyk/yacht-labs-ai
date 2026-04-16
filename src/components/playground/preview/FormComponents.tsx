import React from 'react';
import EditableText from '../EditableText';
import { Github, Globe, ArrowRight } from 'lucide-react';
import type { PaletteKey } from '../../../lib/playgroundSchema';
import type { DesignMode } from '../../../lib/design-matrix';
import { getDesign } from '../../../lib/design-matrix';
import { PageHeader, DynamicForm } from './DesignSystemComponents';

export interface PreviewProps {
  props: Record<string, unknown>;
  onUpdateProp: (path: string, value: string) => void;
  palette: PaletteKey;
  isDark: boolean;
  designMode: DesignMode;
}

export function LoginFormPreview({ props, onUpdateProp, designMode }: PreviewProps) {
  const headline = props.headline as string;
  const subheadline = props.subheadline as string;
  const ctaText = props.ctaText as string;
  const altText = props.altText as string;
  const altCta = props.altCta as string;
  const providers = (props.providers as string[]) ?? [];
  const design = getDesign(designMode);

  return (
    <section className={design.spacing.stack}>
      <PageHeader mode={designMode} title={<EditableText value={headline} onChange={(v) => onUpdateProp('headline', v)} tag="h2" className="text-current" />} subtitle={<EditableText value={subheadline} onChange={(v) => onUpdateProp('subheadline', v)} tag="p" className="text-current" />} />
      <DynamicForm mode={designMode} fields={['Email', 'Password']} ctaText={<EditableText value={ctaText} onChange={(v) => onUpdateProp('ctaText', v)} tag="span" className="text-current" />} />
      {providers.length > 0 && (
        <div className="flex items-center gap-2">
          {providers.includes('Google') ? <button className={design.buttonStyle.secondary}><Globe size={14} />Google</button> : null}
          {providers.includes('GitHub') ? <button className={design.buttonStyle.secondary}><Github size={14} />GitHub</button> : null}
        </div>
      )}
      <p className={`text-xs ${design.tone.muted}`}>
        <EditableText value={altText} onChange={(v) => onUpdateProp('altText', v)} tag="span" />{' '}
        <EditableText value={altCta} onChange={(v) => onUpdateProp('altCta', v)} tag="span" className="font-semibold" />
      </p>
    </section>
  );
}

export function ContactFormPreview({ props, onUpdateProp, designMode }: PreviewProps) {
  const headline = props.headline as string;
  const subheadline = props.subheadline as string;
  const ctaText = props.ctaText as string;
  const fields = (props.fields as string[]) ?? ['Name', 'Email', 'Message'];
  const design = getDesign(designMode);

  return (
    <section className={design.spacing.stack}>
      <PageHeader mode={designMode} title={<EditableText value={headline} onChange={(v) => onUpdateProp('headline', v)} tag="h2" className="text-current" />} subtitle={<EditableText value={subheadline} onChange={(v) => onUpdateProp('subheadline', v)} tag="p" className="text-current" />} action={<button className={design.buttonStyle.secondary}><ArrowRight size={14} /></button>} />
      <DynamicForm mode={designMode} fields={fields} ctaText={<EditableText value={ctaText} onChange={(v) => onUpdateProp('ctaText', v)} tag="span" className="text-current" />} />
    </section>
  );
}
