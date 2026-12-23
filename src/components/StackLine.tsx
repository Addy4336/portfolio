/** The stack as one plain, comma-separated line that is still a list to screen readers. */
export function StackLine({ stack, className }: { stack: readonly string[]; className: string }) {
  return (
    <ul role="list" aria-label="Stack" className={className}>
      {stack.map((s, i) => (
        <li key={s} className="inline">
          {s}
          {i < stack.length - 1 && ", "}
        </li>
      ))}
    </ul>
  );
}
