import type { SceneManager } from './SceneManager';

// The Viewport publishes its imperative SceneManager here so panels (export,
// timeline) can reach it without prop-drilling through the component tree.
export function getManager(): SceneManager | undefined {
  return (window as unknown as { __scene?: SceneManager }).__scene;
}
