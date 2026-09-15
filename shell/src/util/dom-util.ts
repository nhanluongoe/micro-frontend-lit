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
