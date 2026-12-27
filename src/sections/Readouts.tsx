export type Readout = { label: string; value: string };

/** About's facts, as a ticket torn at the fold. Server-rendered, so it adds no script. */
export function Readouts({ readouts }: { readouts: Readout[] }) {
  return (
    <dl className="ticket mt-3 grid auto-rows-fr grid-cols-2 bg-void/90 px-5 sm:mt-4">
      {readouts.map((r, i) => (
        <div
          key={r.label}
          // a lone last fact takes the whole row
          className={`border-dashed border-paper/25 py-2.5 not-nth-[-n+2]:border-t sm:py-3 ${
            readouts.length % 2 && i === readouts.length - 1 ? "col-span-2" : ""
          }`}
        >
          <dt className="text-[13px] text-paper-dim">{r.label}</dt>
          <dd className="mt-0.5 text-sm text-paper sm:text-[15px]">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}
