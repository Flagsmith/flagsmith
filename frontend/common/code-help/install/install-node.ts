import type { CodeHelpKeywords } from 'common/code-help/keywords'
export default ({
  NPM_NODE_CLIENT,
}: Pick<CodeHelpKeywords, 'NPM_NODE_CLIENT'>) => `// npm
npm i ${NPM_NODE_CLIENT} --save

// yarn
yarn add ${NPM_NODE_CLIENT}
`
