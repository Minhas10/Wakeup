const LOOKS = {
  primary: 'brand-fill',
  ghost: 'text-muted',
  outline: 'border border-line bg-surface text-ink',
  danger: 'bg-[#dc2626] text-white',
};

export default function Button({ variant = 'primary', className = '', ...props }) {
  return (
    <button
      type="button"
      className={`flex min-h-12 items-center justify-center gap-2 rounded-full px-6 font-semibold transition active:scale-[0.98] disabled:opacity-60 ${LOOKS[variant]} ${className}`}
      {...props}
    />
  );
}
