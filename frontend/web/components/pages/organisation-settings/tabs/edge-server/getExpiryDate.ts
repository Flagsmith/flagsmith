const MINIMUM_LIFETIME_MILLISECONDS = 60 * 60 * 1000

const getExpiryDate = (pickedDate: Date, now: Date): Date => {
  const earliestExpiryDate = new Date(
    now.getTime() + MINIMUM_LIFETIME_MILLISECONDS,
  )
  return pickedDate < earliestExpiryDate ? earliestExpiryDate : pickedDate
}

export default getExpiryDate
