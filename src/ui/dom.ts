/** Atajo para crear elementos: `h('div.clase', { title }, hijo, 'texto')`. */
export function h<K extends keyof HTMLElementTagNameMap>(
  spec: K | `${K}.${string}`, props: Partial<Omit<HTMLElementTagNameMap[K], 'style'>> & { style?: string } = {}, ...children: (Node | string | null)[]
): HTMLElementTagNameMap[K] {
  const [tag, ...classes] = spec.split('.');
  const node = document.createElement(tag as K);
  if (classes.length > 0) node.className = classes.join(' ');
  const { style, ...rest } = props;
  Object.assign(node, rest);
  if (style) node.setAttribute('style', style);
  node.append(...children.filter((c): c is Node | string => c !== null));
  return node;
}

/** Escribe solo si cambia, para no invalidar el diseño en cada pasada. */
export function put(node: Element, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

export const keycap = (name: string): HTMLElement => h('kbd', {}, name);
