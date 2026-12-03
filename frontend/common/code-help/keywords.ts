// The placeholder names the code snippets are written with.
export const keywords = {
  FEATURE_FUNCTION: 'myCoolFeature',
  FEATURE_NAME: 'my_cool_feature',
  FEATURE_NAME_ALT: 'banner_size',
  FEATURE_NAME_ALT_VALUE: 'big',
  LIB_NAME: 'flagsmith',
  LIB_NAME_JAVA: 'FlagsmithClient',
  NPM_CLIENT: '@flagsmith/flagsmith',
  NPM_NODE_CLIENT: '@flagsmith/nodejs',
  SEGMENT_NAME: 'superUsers',
  TRAIT_NAME: 'age',
  USER_FEATURE_FUNCTION: 'myEvenCoolerFeature',
  USER_FEATURE_NAME: 'my_even_cooler_feature',
  USER_ID: 'user_123456',
}
export const keywordsReactNative = {
  ...keywords,
  NPM_CLIENT: '@flagsmith/react-native',
}

export type CodeHelpKeywords = typeof keywords
