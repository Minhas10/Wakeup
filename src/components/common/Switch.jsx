/** On/off control. The label is read by TalkBack; the touch area is 48 px. */
export default function Switch({ label, ...props }) {
  return (
    <label className="relative grid size-14 shrink-0 cursor-pointer place-items-center">
      <span className="sr-only">{label}</span>
      <input type="checkbox" role="switch" className="peer sr-only" {...props} />
      <span aria-hidden className="h-8 w-13 rounded-full bg-muted/50 transition peer-checked:bg-primary peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent" />
      <span aria-hidden className="absolute left-1.5 size-6 rounded-full bg-white shadow transition peer-checked:translate-x-5 peer-checked:bg-on-primary" />
    </label>
  );
}
