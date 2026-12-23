const isCoveredByWildcard = (host, hosts) =>
  hosts.some(
    (other) =>
      other.startsWith('*.') && other !== host && host.endsWith(other.slice(1)),
  )

const sourcesFor = (groups, directive) => {
  const hosts = [...new Set(groups.flatMap((group) => group[directive] ?? []))]
  return hosts.filter((host) => !isCoveredByWildcard(host, hosts))
}

module.exports = { sourcesFor }
