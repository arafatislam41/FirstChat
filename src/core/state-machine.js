export const STATES = Object.freeze({
  IDLE: 'IDLE',
  INITIALIZING: 'INITIALIZING',
  DETECTING_CONVERSATION: 'DETECTING_CONVERSATION',
  PREPARING_SEARCH: 'PREPARING_SEARCH',
  SEARCHING: 'SEARCHING',
  LOADING_RESULTS: 'LOADING_RESULTS',
  VALIDATING_RESULTS: 'VALIDATING_RESULTS',
  RANKING: 'RANKING',
  VERIFYING_JUMP: 'VERIFYING_JUMP',
  SCROLLING: 'SCROLLING',
  VERIFYING_HISTORY: 'VERIFYING_HISTORY',
  PAUSED: 'PAUSED',
  WAITING_FOR_NETWORK: 'WAITING_FOR_NETWORK',
  RECOVERING: 'RECOVERING',
  COMPLETED: 'COMPLETED',
  INCOMPLETE_HISTORY: 'INCOMPLETE_HISTORY',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
});

const TERMINAL = new Set([STATES.COMPLETED, STATES.INCOMPLETE_HISTORY, STATES.FAILED, STATES.CANCELLED]);
const ALLOWED = new Map([
  [STATES.IDLE, new Set([STATES.INITIALIZING])],
  [STATES.INITIALIZING, new Set([STATES.DETECTING_CONVERSATION])],
  [STATES.DETECTING_CONVERSATION, new Set([STATES.PREPARING_SEARCH])],
  [STATES.PREPARING_SEARCH, new Set([STATES.SEARCHING])],
  [STATES.SEARCHING, new Set([STATES.LOADING_RESULTS, STATES.RANKING])],
  [STATES.LOADING_RESULTS, new Set([STATES.VALIDATING_RESULTS, STATES.SEARCHING, STATES.RANKING])],
  [STATES.VALIDATING_RESULTS, new Set([STATES.SEARCHING, STATES.RANKING, STATES.VERIFYING_JUMP])],
  [STATES.RANKING, new Set([STATES.VERIFYING_JUMP, STATES.SCROLLING])],
  [STATES.VERIFYING_JUMP, new Set([STATES.SEARCHING, STATES.SCROLLING, STATES.RANKING])],
  [STATES.SCROLLING, new Set([STATES.VERIFYING_HISTORY])],
  [STATES.VERIFYING_HISTORY, new Set([STATES.SCROLLING])],
  [STATES.WAITING_FOR_NETWORK, new Set([STATES.RECOVERING, STATES.SEARCHING, STATES.SCROLLING])],
  [STATES.RECOVERING, new Set([STATES.SEARCHING, STATES.SCROLLING])],
]);

export class StateMachine {
  constructor(onChange = () => {}) {
    this.state = STATES.IDLE;
    this.resumeState = null;
    this.onChange = onChange;
    this.history = [STATES.IDLE];
  }
  transition(next, details = {}) {
    if (!Object.values(STATES).includes(next)) throw new Error(`Unknown FirstChat state: ${next}`);
    if (this.state === next) return this.state;
    if (TERMINAL.has(this.state)) throw new Error(`Cannot transition from terminal state ${this.state}`);
    if (next === STATES.PAUSED) return this.pause(details);
    if (this.state === STATES.PAUSED && !TERMINAL.has(next))
      throw new Error('Resume a paused run before changing state.');
    if (!TERMINAL.has(next) && !ALLOWED.get(this.state)?.has(next))
      throw new Error(`Illegal FirstChat transition: ${this.state} -> ${next}`);
    return this.#set(next, details);
  }
  pause(details = {}) {
    if (this.state === STATES.PAUSED) return this.state;
    if (TERMINAL.has(this.state) || this.state === STATES.IDLE)
      throw new Error(`Cannot pause state ${this.state}`);
    this.resumeState = this.state;
    return this.#set(STATES.PAUSED, details);
  }
  resume(details = {}) {
    if (this.state !== STATES.PAUSED || !this.resumeState) throw new Error('FirstChat is not paused.');
    const next = this.resumeState;
    this.resumeState = null;
    return this.#set(next, details);
  }
  isTerminal() {
    return TERMINAL.has(this.state);
  }
  isPaused() {
    return this.state === STATES.PAUSED;
  }
  #set(next, details) {
    const previous = this.state;
    this.state = next;
    this.history.push(next);
    if (this.history.length > 32) this.history.shift();
    this.onChange({ state: next, previous, details, history: [...this.history] });
    return next;
  }
}
