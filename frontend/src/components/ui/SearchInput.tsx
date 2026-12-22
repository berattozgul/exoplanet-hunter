import { Search, X } from 'lucide-react';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  shortcutHint?: string;
  className?: string;
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search targets, missions, IDs...',
  ariaLabel = 'Search',
  shortcutHint,
  className = '',
}: SearchInputProps) {
  return (
    <div className={`relative flex items-center ${className}`}>
      <Search
        className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#697183]"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="w-full rounded-md border border-[#262b36] bg-[#0e1015] py-1.5 pl-8 pr-8 text-[13px] text-[#e6e8ec] placeholder:text-[#636b7c] transition focus:border-[#5b8def] focus:outline-none"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2 rounded p-0.5 text-[#7c8496] transition hover:bg-[#1e222d] hover:text-[#e6e8ec]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : shortcutHint ? (
        <kbd className="pointer-events-none absolute right-2 hidden rounded border border-[#2b303c] bg-[#161920] px-1.5 py-0.5 font-mono text-[10px] text-[#7c8496] sm:inline-block">
          {shortcutHint}
        </kbd>
      ) : null}
    </div>
  );
}
