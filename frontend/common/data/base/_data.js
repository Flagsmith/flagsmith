import Project from 'common/project'
import { getAmplitudeBaggage } from 'common/utils/amplitudeBaggage'
import { joinBaggage } from 'common/utils/automaticBaggage'
const getQueryString = (params) => {
  const esc = encodeURIComponent
  return Object.keys(params)
    .map((k) => `${esc(k)}=${esc(params[k])}`)
    .join('&')
}

export default {
  _request(method, _url, data, headers = {}) {
    const options = {
      credentials: Project.cookieAuthEnabled ? 'include' : undefined,
      headers: {
        'Accept': 'application/json',
        ...headers,
      },
      method,
      timeout: 60000,
    }
    const isExternal = !_url.startsWith(Project.api)

    if (method !== 'get')
      options.headers['Content-Type'] = 'application/json; charset=utf-8'

    if (
      (this.token && !isExternal && !Project.cookieAuthEnabled) ||
      (this.token && isExternal && method !== 'get')
    ) {
      // add auth tokens to headers of all requests
      options.headers.AUTHORIZATION = `Token ${this.token}`
    }

    if (!isExternal) {
      const baggage = joinBaggage(getAmplitudeBaggage(), headers.baggage)
      if (baggage) {
        options.headers.baggage = baggage
      }
    }

    let url = _url

    if (data) {
      if (method === 'get') {
        const qs = getQueryString(data)
        url += url.indexOf('?') !== -1 ? `&${qs}` : `?${qs}`
      } else {
        options.body = JSON.stringify(data)
      }
    } else if (method === 'post' || method === 'put') {
      options.body = '{}'
    }

    return fetch(url, options)
      .then((response) => this.status(response, isExternal))
      .then((response) => {
        // always return json
        let contentType = response.headers.get('content-type')
        if (!contentType) {
          contentType = response.headers.get('Content-Type')
        }
        if (contentType && contentType.indexOf('application/json') !== -1) {
          return response.json()
        }
        return {}
      })
      .then((response) => {
        return response
      })
  },
  delete(url, data, headers) {
    return this._request('delete', url, data, headers)
  },

  get(url, data, headers) {
    return this._request('get', url, data || null, headers)
  },

  post(url, data, headers) {
    return this._request('post', url, data, headers)
  },

  put(url, data, headers) {
    return this._request('put', url, data, headers)
  },

  setToken(_token) {
    // set the token for future requests
    this.token = _token
  },

  status(response, isExternal) {
    // handle ajax requests
    if (response.status >= 200 && response.status < 300) {
      return Promise.resolve(response)
    }
    // Without a token there is no session to end. The two-factor prompt
    // gets a 401 for a wrong code and still needs its login token.
    if (!isExternal && response.status === 401 && this.token) {
      AppActions.setUser(null)
    }
    return Promise.reject(response)
  },

  token: '',

  type: '',
}
