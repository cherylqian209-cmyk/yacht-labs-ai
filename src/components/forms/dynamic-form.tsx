'use client';

import { useState } from 'react';

export interface DynamicFormField {
  name: string;
  label: string;
  type: 'text' | 'number' | 'email';
  required?: boolean;
}

export function DynamicForm({
  fields = [
    { name: 'name', label: 'Name', type: 'text', required: true },
    { name: 'email', label: 'Email', type: 'email' },
  ],
  onSubmit,
}: {
  fields?: DynamicFormField[];
  onSubmit?: (values: Record<string, string>) => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});

  return (
    <form
      className="space-y-4 rounded-lg border border-slate-200 bg-white p-5"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.(values);
      }}
    >
      {fields.map((field) => (
        <label key={field.name} className="block space-y-1">
          <span className="text-sm font-medium text-slate-700">{field.label}</span>
          <input
            type={field.type}
            required={field.required}
            value={values[field.name] ?? ''}
            onChange={(event) => setValues((prev) => ({ ...prev, [field.name]: event.target.value }))}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </label>
      ))}
      <button className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white" type="submit">
        Save
      </button>
    </form>
  );
}
