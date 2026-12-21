// The core rule under a second name, so some patterns can be errors while
// no-restricted-syntax keeps the rest as warnings
const { builtinRules } = require('eslint/use-at-your-own-risk')

module.exports = {
  'restricted-syntax': builtinRules.get('no-restricted-syntax'),
}
