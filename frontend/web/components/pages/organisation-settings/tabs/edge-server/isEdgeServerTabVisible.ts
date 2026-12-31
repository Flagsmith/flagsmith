import Utils from 'common/utils/utils'

const isEdgeServerTabVisible = (): boolean =>
  Utils.getFlagsmithHasFeature('edge_server_keys') &&
  !!Utils.isEnterpriseImage() &&
  Utils.isSaas() === false

export default isEdgeServerTabVisible
