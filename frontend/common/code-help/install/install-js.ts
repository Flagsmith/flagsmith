import type { CodeHelpKeywords } from 'common/code-help/keywords'
export default ({ NPM_CLIENT }: Pick<CodeHelpKeywords, 'NPM_CLIENT'>) => `// npm
npm i ${NPM_CLIENT} --save

// yarn
yarn add ${NPM_CLIENT}
`
