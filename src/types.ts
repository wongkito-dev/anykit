import type { ResourceScope } from './utils/memory';

/** Every page/tool view mounts into a container and registers its cleanup in the scope. */
export interface View {
  title: string;
  mount(container: HTMLElement, scope: ResourceScope): void | Promise<void>;
}
