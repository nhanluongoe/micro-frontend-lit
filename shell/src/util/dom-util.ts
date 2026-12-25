export function getRequiredElement<T extends Element>(
  root: ParentNode,
  selector: string,
  errorMessage: string,
): T {
  const element = root.querySelector<T>(selector);

  if (!element) {
    throw new Error(errorMessage);
  }

  return element;
}

export function createTextElement<K extends keyof HTMLElementTagNameMap>(
  tagName: K,
  text: string,
  className = '',
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tagName);
  element.textContent = text;

  if (className) {
    element.className = className;
  }

  return element;
}
