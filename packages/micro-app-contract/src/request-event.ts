/**
 * Builds the event a micro-app sends to ask the shell for something.
 *
 * It can be cancelled, because that is how the shell refuses: it calls
 * preventDefault(), which makes dispatchEvent() return false in the micro-app.
 */
export function createRequestEvent<TDetail>(
  type: string,
  detail: TDetail,
): CustomEvent<TDetail> {
  return new CustomEvent(type, {
    detail,
    bubbles: true,
    composed: true,
    cancelable: true,
  });
}
