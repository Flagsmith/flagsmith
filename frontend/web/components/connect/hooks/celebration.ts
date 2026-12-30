// Keyed by the environment id, which stays the same if its key is rotated.
export const celebratedStorageKey = (environmentId: number): string =>
  `first_evaluation_celebrated_${environmentId}`

// Once per environment. Keeps going for the environment this visit started
// on, so marking it as seen doesn't cut the confetti short.
export const isCelebrating = ({
  doneFor,
  environmentId,
  landed,
  seenBefore,
  startedFor,
}: {
  doneFor: number | null
  environmentId: number | null
  landed: boolean
  seenBefore: boolean
  startedFor: number | null
}): boolean =>
  landed &&
  environmentId !== null &&
  doneFor !== environmentId &&
  (startedFor === environmentId || !seenBefore)
