import { MarkdownBlocks } from './MarkdownBlocks';

/** Render the markdown subset used by tutor replies, node notes and chain views. */
export function MarkdownLite({ text }: { text: string }) {
  return <MarkdownBlocks text={text} />;
}
