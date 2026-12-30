export default function Select({ label, options, format, ...props }) {
  return (
    <label className="flex min-h-14 items-center justify-between gap-4 py-1">
      <span className="font-medium">{label}</span>
      <select className="min-h-12 max-w-[55%] rounded-2xl border border-line bg-canvas px-3" {...props}>
        {options.map((option) => <option key={option} value={option}>{format(option)}</option>)}
      </select>
    </label>
  );
}
