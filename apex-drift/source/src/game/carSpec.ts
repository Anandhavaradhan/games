// Shared dimensions of the Apex GT car, used by both the physics model and the
// visual model so wheels, body and contact patches always line up.
//
// Local car space: +Z forward, +Y up, +X to the car's left.

export const CAR = {
  length: 4.46,
  width: 1.9,
  height: 1.24,
  wheelbase: 2.62,
  frontAxleZ: 1.36,
  rearAxleZ: -1.26,
  trackFront: 1.62,
  trackRear: 1.64,
  wheelRadius: 0.335,
  tyreWidthFront: 0.255,
  tyreWidthRear: 0.295,
  rideHeight: 0.62, // physics body centre height (body is kept level)
};

/** Wheel centre offsets in car space: FL, FR, RL, RR. */
export const WHEEL_OFFSETS: [number, number, number][] = [
  [CAR.trackFront / 2, CAR.wheelRadius, CAR.frontAxleZ],
  [-CAR.trackFront / 2, CAR.wheelRadius, CAR.frontAxleZ],
  [CAR.trackRear / 2, CAR.wheelRadius, CAR.rearAxleZ],
  [-CAR.trackRear / 2, CAR.wheelRadius, CAR.rearAxleZ],
];
