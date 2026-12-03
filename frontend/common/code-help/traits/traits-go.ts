import type { CodeHelpKeywords } from 'common/code-help/keywords'
export default (
  envId: string,
  { TRAIT_NAME, USER_ID }: Pick<CodeHelpKeywords, 'TRAIT_NAME' | 'USER_ID'>,
  userId?: string,
) => `trait := flagsmith.Trait{TraitKey: "${TRAIT_NAME}", TraitValue: "42"}
traits = []*flagsmith.Trait{&trait}

// Identify a user, set their traits and retrieve the flags
flags, _ := client.GetIdentityFlags("${userId || USER_ID}", traits)
`
