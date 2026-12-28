export const celebratedStorageKey = (environmentKey: string): string =>
  `first_evaluation_celebrated_${environmentKey}`

// Once per environment. Keeps going for the environment this visit started
// on, so marking it as seen doesn't cut the confetti short.
export const isCelebrating = ({
  done,
  environmentKey,
  landed,
  seenBefore,
  startedFor,
}: {
  done: boolean
  environmentKey: string
  landed: boolean
  seenBefore: boolean
  startedFor: string | null
}): boolean =>
  landed &&
  !!environmentKey &&
  !done &&
  (startedFor === environmentKey || !seenBefore)
