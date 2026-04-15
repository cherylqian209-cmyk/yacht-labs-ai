import React, { useRef, useEffect, useState } from 'react';

type Tag = 'span' | 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'li' | 'div';

interface EditableTextProps {
  value: string;
  onChange: (value: string) => void;
  tag?: Tag;
  className?: string;
  multiline?: boolean;
  placeholder?: string;
}

export default function EditableText({
  value,
  onChange,
  tag = 'span',
  className = '',
  multiline = false,
  placeholder = 'Click to edit',
}: EditableTextProps) {
  const [editing, setEditing] = useState(false);
  const [localValue, setLocalValue] = useState(value);
  const ref = useRef<HTMLElement>(null);

  // Sync external value changes when not editing
  useEffect(() => {
    if (!editing) setLocalValue(value);
  }, [value, editing]);

  // Auto-focus and select all on edit start
  useEffect(() => {
    if (editing && ref.current) {
      ref.current.focus();
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(ref.current);
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
  }, [editing]);

  const commit = () => {
    const text = ref.current?.textContent ?? localValue;
    setEditing(false);
    if (text !== value) {
      setLocalValue(text);
      onChange(text);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !multiline) {
      e.preventDefault();
      commit();
    }
    if (e.key === 'Escape') {
      if (ref.current) ref.current.textContent = value;
      setEditing(false);
    }
  };

  const Tag = tag as React.ElementType;

  const baseClass = className;
  const hoverClass = 'cursor-text transition-all duration-100';
  const ringClass = editing
    ? 'outline-none ring-2 ring-indigo-500/70 ring-offset-1 rounded'
    : 'hover:ring-2 hover:ring-indigo-400/40 hover:ring-offset-1 rounded';

  return (
    <Tag
      ref={ref as React.Ref<HTMLElement>}
      contentEditable={editing}
      suppressContentEditableWarning
      className={`${baseClass} ${hoverClass} ${ringClass}`}
      onClick={(e: React.MouseEvent) => {
        e.stopPropagation();
        if (!editing) setEditing(true);
      }}
      onBlur={commit}
      onKeyDown={handleKeyDown}
      title={editing ? undefined : 'Click to edit'}
      data-placeholder={placeholder}
    >
      {localValue || (editing ? '' : <span className="opacity-30">{placeholder}</span>)}
    </Tag>
  );
}
