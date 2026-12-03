import Constants from 'common/constants'

export default (serversideEnvironmentKey: string) => `
curl -i '${Constants.getFlagsmithSDKUrl()}environment-document/' \\
     -H 'X-Environment-Key: ${serversideEnvironmentKey}' | tee flagsmith.json
`
