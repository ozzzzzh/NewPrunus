import { RichText } from './RichText';

/** Render the small subset of markdown used by tutor replies. */
export function MarkdownLite({ text }: { text: string }) {
  const blocks = text.split(/(```[\s\S]*?```)/g).filter(Boolean);

  return (
    <div className="space-y-2.5">
      {blocks.map((block, blockIndex) => {
        if (block.startsWith('```')) {
          const match = block.match(/^```([^\n]*)\n?([\s\S]*?)```$/);
          const language = match?.[1]?.trim() ?? '';
          const code = (match?.[2] ?? block.slice(3, -3)).replace(/\s+$/, '');
          return (
            <pre
              key={`code-${blockIndex}`}
              className="custom-scroll overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface-code-2)] p-3 text-[12px] leading-5 text-slate-200"
            >
              <code data-language={language || undefined}>{code}</code>
            </pre>
          );
        }

        return block.split(/\n{2,}/).map((paragraph, paragraphIndex) => (
          <p
            key={`text-${blockIndex}-${paragraphIndex}`}
            className="whitespace-pre-wrap text-sm leading-6"
          >
            <RichText text={paragraph} />
          </p>
        ));
      })}
    </div>
  );
}
