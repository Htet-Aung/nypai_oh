export type BoothView = "map" | "list";

let lastView: BoothView = "map";

/** Remembered while the app is open, so leaving a booth returns to the view the player chose. */
export function getBoothView(): BoothView {
  return lastView;
}

export function rememberBoothView(view: BoothView) {
  lastView = view;
}
