interface DynamicFormField {
  name: string;
  label: string;
  type: 'text' | 'email' | 'number';
}

export function DynamicForm({ title, fields, submitLabel }: { title: string; fields: DynamicFormField[]; submitLabel: string }) {
  return (
    <form
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-4"
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      <h2 className="text-base font-medium text-slate-900">{title}</h2>
      {fields.map((field) => (
        <label key={field.name} className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">{field.label}</span>
          <input
            name={field.name}
            type={field.type}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            aria-label={field.label}
          />
        </label>
      ))}
      <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white">
        {submitLabel}
      </button>
    </form>
  );
}
