import Constants from 'common/constants'

export default (envId: string) => `
curl -i '${Constants.getFlagsmithSDKUrl()}flags/' \\
     -H 'X-Environment-Key: ${envId}' | tee flagsmith.json
`
