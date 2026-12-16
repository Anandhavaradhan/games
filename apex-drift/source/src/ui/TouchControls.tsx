import { useEffect, useState, type PointerEvent } from 'react';
import { getGame } from '../game/instance';

type Key = 'left' | 'right' | 'throttle' | 'brake' | 'handbrake' | 'nitro';

const INITIAL: Record<Key, boolean> = {
  left: false,
  right: false,
  throttle: false,
  brake: false,
  handbrake: false,
  nitro: false,
};

export function TouchControls() {
  const [pressed, setPressed] = useState(INITIAL);
  const input = getGame()?.input;

  useEffect(() => {
    input?.setVirtual({
      throttle: pressed.throttle ? 1 : 0,
      brake: pressed.brake ? 1 : 0,
      steer: (pressed.left ? 1 : 0) - (pressed.right ? 1 : 0),
      handbrake: pressed.handbrake,
      nitro: pressed.nitro,
    });
  }, [pressed, input]);

  useEffect(
    () => () => {
      input?.setVirtual({ throttle: 0, brake: 0, steer: 0, handbrake: false, nitro: false });
    },
    [input],
  );

  const bind = (key: Key) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      setPressed((p) => ({ ...p, [key]: true }));
    },
    onPointerUp: () => setPressed((p) => ({ ...p, [key]: false })),
    onPointerCancel: () => setPressed((p) => ({ ...p, [key]: false })),
    onLostPointerCapture: () => setPressed((p) => ({ ...p, [key]: false })),
  });

  return (
    <div className="touch-controls">
      <button className={`touch-btn steer steer-left ${pressed.left ? 'on' : ''}`} {...bind('left')} aria-label="Steer left">
        ◀
      </button>
      <button className={`touch-btn steer steer-right ${pressed.right ? 'on' : ''}`} {...bind('right')} aria-label="Steer right">
        ▶
      </button>
      <button
        className="touch-btn reset"
        onPointerDown={(e) => {
          e.preventDefault();
          getGame()?.resetToTrack();
        }}
        aria-label="Reset to track"
      >
        RESET
      </button>

      <button className={`touch-btn gas ${pressed.throttle ? 'on' : ''}`} {...bind('throttle')} aria-label="Throttle">
        GAS
      </button>
      <button className={`touch-btn brake ${pressed.brake ? 'on' : ''}`} {...bind('brake')} aria-label="Brake">
        BRAKE
      </button>
      <button className={`touch-btn action drift ${pressed.handbrake ? 'on' : ''}`} {...bind('handbrake')} aria-label="Handbrake">
        DRIFT
      </button>
      <button className={`touch-btn action nitro ${pressed.nitro ? 'on' : ''}`} {...bind('nitro')} aria-label="Nitro">
        NITRO
      </button>
    </div>
  );
}
