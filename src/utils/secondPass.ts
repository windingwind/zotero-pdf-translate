/**
 * Sentinel used by the secondary-service menulist for "disabled".
 *
 * A native menulist treats an empty value/selection specially, which makes
 * `value=""` unreliable across programmatic re-renders. Keep the menu value
 * non-empty and map it to an empty preference at the UI boundary.
 */
export const SECOND_PASS_OFF = "__none__";

export function menuValueToServiceId(value: string) {
  return value === SECOND_PASS_OFF ? "" : value;
}

export function serviceIdToMenuValue(serviceId: string) {
  return serviceId || SECOND_PASS_OFF;
}
