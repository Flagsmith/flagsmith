import type { CodeHelpKeywords } from 'common/code-help/keywords'
export default (
  envId: string,
  { TRAIT_NAME }: Pick<CodeHelpKeywords, 'TRAIT_NAME'>,
  userId?: string,
) => `do {
    let trait = Trait(key: "${TRAIT_NAME}", value: 42)
    try await flagsmith.setTrait(trait, forIdentity: "${userId}")
} catch {
    print(error)
}
`
