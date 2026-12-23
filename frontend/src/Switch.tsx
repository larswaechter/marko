type Props = { label: string; checked: boolean; onChange: (checked: boolean) => void };

export function Switch({ label, checked, onChange }: Props) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-neutral-500 dark:text-neutral-400">
      <input
        type="checkbox"
        role="switch"
        className="peer sr-only"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span
        aria-hidden
        className="h-5 w-9 rounded-full bg-neutral-300 p-0.5 transition-colors peer-checked:bg-emerald-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-emerald-600 after:block after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4 dark:bg-neutral-600 dark:peer-checked:bg-emerald-600"
      />
      {label}
    </label>
  );
}
