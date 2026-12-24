import { focusTurn } from '../settings';
import { useStored } from '../stored';
import type { TimerState } from '../timer';

// Files in public/img/motiv and public/img/done, named 1.jpg, 2.jpg and so on.
const MOTIVATION_COUNT = 15;
const DONE_COUNT = 13;

/** The original look: a motivational picture and a miner digging toward the end of the session. */
export function PictureScene({ state, progress }: { state: TimerState; progress: number }) {
  const turn = useStored(focusTurn);
  // The start time picks the picture after a focus, so it stays the same through a break and a reload.
  const seed = 'startedAt' in state ? state.startedAt : state.phase === 'ready' ? state.at : 0;
  const image =
    state.phase === 'focus'
      ? `${import.meta.env.BASE_URL}img/motiv/${(turn % MOTIVATION_COUNT) + 1}.jpg`
      : `${import.meta.env.BASE_URL}img/done/${(seed % DONE_COUNT) + 1}.jpg`;
  const percent = `${progress * 100}%`;
  return (
    <div className="picture" style={{ backgroundImage: `url(${image})` }}>
      {state.phase === 'focus' && (
        <div className="miner">
          <img
            src={`${import.meta.env.BASE_URL}img/anim/girl-mining.gif`}
            alt=""
            style={{ left: percent }}
          />
          <div>
            <i style={{ width: percent }} />
          </div>
        </div>
      )}
    </div>
  );
}
