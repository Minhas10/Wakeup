export default function EmptyState({ icon: Icon, title, body }) {
  return (
    <section className="card px-6 py-10 text-center">
      <span className="orb mx-auto mb-5 grid size-16 place-items-center [--tone:#7c3aed]">
        <Icon aria-hidden className="size-8" />
      </span>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mx-auto mt-2 max-w-sm leading-relaxed text-muted">{body}</p>
    </section>
  );
}
