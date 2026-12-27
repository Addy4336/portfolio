/** What else I've shipped with, under the pipeline. */
export function Toolbox({ tools }: { tools: readonly string[] }) {
  return (
    <section aria-label="Toolbox" className="relative px-4 pb-24 pt-4 sm:px-8">
      <div className="mx-auto max-w-7xl">
        {/* a floor for the text: the city moves behind it */}
        <div className="max-w-3xl rounded-2xl bg-void/88 p-5">
          <p className="text-paper">Also in the toolbox</p>
          <p className="mt-1.5 leading-relaxed text-paper-dim">{tools.join(", ")}</p>
        </div>
      </div>
    </section>
  );
}
