/**
 * Fixed prompts. No decoration, no expansion.
 */

export const IMAGE_TO_360_PROMPT =
  "use reference images and create 360 equirectangular image of this scene";

export function buildPanoramaPrompt(userInput: string): string {
  return `360 equirectangular image of a ${userInput.trim()}`;
}
