// The switcher lists the organisation picked in it, else the current one
export const listedOrganisationId = (
  pickedId: number | undefined,
  currentId: number | undefined,
): number | undefined => pickedId ?? currentId
