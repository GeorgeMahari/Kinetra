/**
 * Whether this app session is walking through the first-run tests. While it is, a saved result
 * leads to the next test of the battery, and the last one to the Physical Score; afterwards results
 * lead to the general next step again. Set by the screens that show an incomplete battery.
 */
let inFirstRun = false;

export function markFirstRun(active: boolean): void {
  inFirstRun = active;
}

export function isInFirstRun(): boolean {
  return inFirstRun;
}
