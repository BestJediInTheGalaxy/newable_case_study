import type { TextStreamPart, ToolSet } from 'ai';

/**
 * gpt-oss on Nebius sometimes writes its final answer twice in one step (answer, a bit of
 * reasoning, the same answer again). A step's answer is one text block, so later ones are dropped.
 * Pass it as streamText's experimental_transform.
 */
export function keepFirstTextPerStep<TOOLS extends ToolSet>(): TransformStream<TextStreamPart<TOOLS>, TextStreamPart<TOOLS>> {
  let stepHasText = false;
  const dropped = new Set<string>();

  return new TransformStream({
    transform(part, controller) {
      if (part.type === 'start-step') stepHasText = false;

      if (part.type === 'text-start') {
        if (stepHasText) {
          dropped.add(part.id);
          console.warn('[chat] dropped a repeated text block from the model');
          return;
        }
        stepHasText = true;
      }
      if ((part.type === 'text-delta' || part.type === 'text-end') && dropped.has(part.id)) return;

      controller.enqueue(part);
    },
  });
}
