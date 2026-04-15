import React from 'react';
import EditableText from '../EditableText';
import { Github, Chrome, ArrowRight } from 'lucide-react';
import type { PaletteKey } from '../../../lib/playgroundSchema';

export interface PreviewProps {
  props: Record<string, unknown>;
  onUpdateProp: (path: string, value: string) => void;
  palette: PaletteKey;
  isDark: boolean;
}

// ---------------------------------------------------------------------------
// LoginFormPreview
// ---------------------------------------------------------------------------
export function LoginFormPreview({ props, onUpdateProp }: PreviewProps) {
  const headline = props.headline as string;
  const subheadline = props.subheadline as string;
  const ctaText = props.ctaText as string;
  const altText = props.altText as string;
  const altCta = props.altCta as string;
  const providers = (props.providers as string[]) ?? [];

  return (
    <section className="bg-gray-50 px-6 py-20">
      <div className="max-w-sm mx-auto">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-lg p-8">
          <div className="text-center mb-8">
            <EditableText
              value={headline}
              onChange={(v) => onUpdateProp('headline', v)}
              tag="h2"
              className="text-2xl font-bold text-gray-900"
            />
            <EditableText
              value={subheadline}
              onChange={(v) => onUpdateProp('subheadline', v)}
              tag="p"
              className="mt-1 text-sm text-gray-400"
            />
          </div>

          {/* OAuth providers */}
          {providers.length > 0 && (
            <div className="space-y-2 mb-6">
              {providers.includes('Google') && (
                <button className="w-full flex items-center justify-center gap-2 px-4 py-2.5 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors">
                  <Chrome size={16} className="text-red-500" />
                  Continue with Google
                </button>
              )}
              {providers.includes('GitHub') && (
                <button className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gray-900 rounded-xl text-sm font-medium text-white hover:bg-gray-800 transition-colors">
                  <Github size={16} />
                  Continue with GitHub
                </button>
              )}
            </div>
          )}

          {providers.length > 0 && (
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-100" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-white px-3 text-xs text-gray-400">or continue with email</span>
              </div>
            </div>
          )}

          {/* Email/password fields */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1.5">Email</label>
              <input
                type="email"
                placeholder="you@example.com"
                className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 placeholder:text-gray-300 transition"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-gray-700">Password</label>
                <span className="text-xs text-indigo-600 hover:text-indigo-700 cursor-pointer">Forgot?</span>
              </div>
              <input
                type="password"
                placeholder="••••••••"
                className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 placeholder:text-gray-300 transition"
              />
            </div>
          </div>

          <button className="mt-5 w-full flex items-center justify-center gap-2 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition-colors">
            <EditableText
              value={ctaText}
              onChange={(v) => onUpdateProp('ctaText', v)}
              tag="span"
              className="text-white"
            />
            <ArrowRight size={15} />
          </button>

          <p className="mt-4 text-center text-xs text-gray-400">
            <EditableText
              value={altText}
              onChange={(v) => onUpdateProp('altText', v)}
              tag="span"
            />
            {' '}
            <span className="text-indigo-600 hover:text-indigo-700 cursor-pointer font-medium">
              <EditableText
                value={altCta}
                onChange={(v) => onUpdateProp('altCta', v)}
                tag="span"
              />
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// ContactFormPreview
// ---------------------------------------------------------------------------
export function ContactFormPreview({ props, onUpdateProp }: PreviewProps) {
  const headline = props.headline as string;
  const subheadline = props.subheadline as string;
  const ctaText = props.ctaText as string;
  const fields = (props.fields as string[]) ?? ['Name', 'Email', 'Message'];

  return (
    <section className="bg-white px-6 py-20">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-10">
          <EditableText
            value={headline}
            onChange={(v) => onUpdateProp('headline', v)}
            tag="h2"
            className="text-3xl font-bold text-gray-900"
          />
          <EditableText
            value={subheadline}
            onChange={(v) => onUpdateProp('subheadline', v)}
            tag="p"
            multiline
            className="mt-3 text-gray-500"
          />
        </div>

        <div className="bg-gray-50 rounded-2xl border border-gray-100 p-8 space-y-5">
          {fields.map((field, i) => (
            <div key={i}>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{field}</label>
              {field === 'Message' ? (
                <textarea
                  rows={4}
                  placeholder={`Your ${field.toLowerCase()}...`}
                  className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 placeholder:text-gray-300 resize-none transition"
                />
              ) : (
                <input
                  type={field === 'Email' ? 'email' : 'text'}
                  placeholder={field === 'Email' ? 'you@example.com' : `Your ${field.toLowerCase()}`}
                  className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 placeholder:text-gray-300 transition"
                />
              )}
            </div>
          ))}

          <button className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition-colors">
            <EditableText
              value={ctaText}
              onChange={(v) => onUpdateProp('ctaText', v)}
              tag="span"
              className="text-white"
            />
          </button>
        </div>
      </div>
    </section>
  );
}
