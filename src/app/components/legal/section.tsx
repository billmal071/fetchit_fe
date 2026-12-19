export function LegalHeader({ title, intro }: { title: string; intro: string }) {
  return (
    <header>
      <h1 className="font-heading text-strong text-2xl font-bold sm:text-3xl">{title}</h1>
      <p className="mt-3">{intro}</p>
      <p className="border-hairline bg-surface-subtle mt-5 rounded-xl border p-4 text-sm">
        This is an early summary while Fetchit is being tested. The full version will be published
        before launch.
      </p>
    </header>
  );
}

export function LegalSection({ title, points }: { title: string; points: string[] }) {
  return (
    <section>
      <h2 className="font-heading text-strong text-lg font-semibold">{title}</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5">
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </section>
  );
}
