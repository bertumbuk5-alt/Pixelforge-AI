interface StudioToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  id?: string;
}

export function StudioToggle({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  id,
}: StudioToggleProps) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label
          htmlFor={id}
          className={`block text-xs font-medium ${
            disabled ? 'text-[#737A8C]' : 'text-[#E0E3EC] cursor-pointer'
          }`}
        >
          {label}
        </label>
        {description && (
          <p className="mt-0.5 text-xs leading-relaxed text-[#888FA0]">{description}</p>
        )}
      </div>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F6EF7] disabled:cursor-not-allowed disabled:opacity-45 ${
          checked
            ? 'border-[#5E7BF8] bg-[#4F6EF7]'
            : 'border-[#333847] bg-[#1E212B] hover:border-[#43495C]'
        }`}
      >
        <span
          aria-hidden="true"
          className={`inline-block h-3.5 w-3.5 rounded-full bg-[#F1F3F8] shadow-sm transition-transform duration-200 ${
            checked ? 'translate-x-[18px]' : 'translate-x-[2px]'
          }`}
        />
      </button>
    </div>
  );
}
