import { IncomingMessage, ServerResponse } from 'http'
import { Socket } from 'net'
import securityHeadersMiddleware from '../security-headers-middleware'

describe('securityHeadersMiddleware', () => {
  it('protects responses against framing, content sniffing, referrer leaks and server fingerprinting', () => {
    // Given
    const req = new IncomingMessage(new Socket())
    const res = new ServerResponse(req)
    res.setHeader('X-Powered-By', 'Express')
    const next = jest.fn()

    // When
    securityHeadersMiddleware({}).forEach((middleware) =>
      middleware(req, res, next),
    )

    // Then
    expect(res.getHeaders()).toEqual({
      'content-security-policy': "frame-ancestors 'none'",
      'referrer-policy': 'strict-origin-when-cross-origin',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
    })
    expect(next).toHaveBeenCalledTimes(5)
  })

  it('does not restrict which hosts a deployment outside production SaaS can reach', () => {
    // Given
    const req = new IncomingMessage(new Socket())
    req.headers.host = 'flagsmith.example.com'
    const res = new ServerResponse(req)
    const next = jest.fn()

    // When
    securityHeadersMiddleware(
      { SENTRY_API_KEY: 'https://examplePublicKey@o0.ingest.sentry.io/0' },
      'abc123',
    ).forEach((middleware) => middleware(req, res, next))

    // Then
    expect(res.getHeaders()).toEqual({
      'content-security-policy': "frame-ancestors 'none'",
      'referrer-policy': 'strict-origin-when-cross-origin',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
    })
  })

  it('blocks requests to unrecognised hosts on production SaaS, reporting violations to Sentry per release', () => {
    // Given
    const req = new IncomingMessage(new Socket())
    req.headers.host = 'app.flagsmith.com'
    const res = new ServerResponse(req)
    const next = jest.fn()

    // When
    securityHeadersMiddleware(
      { SENTRY_API_KEY: 'https://examplePublicKey@o0.ingest.sentry.io/0' },
      'abc123',
    ).forEach((middleware) => middleware(req, res, next))

    // Then
    expect(res.getHeaders()).toEqual({
      'content-security-policy': expect.stringContaining(
        ';report-uri https://o0.ingest.sentry.io/api/0/security/?sentry_key=examplePublicKey&sentry_environment=prod&sentry_release=abc123;',
      ),
      'referrer-policy': 'strict-origin-when-cross-origin',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
    })
    expect(res.getHeader('content-security-policy')).toContain(
      "default-src 'self';",
    )
    expect(next).toHaveBeenCalledTimes(5)
  })

  it('reports content security policy violations to Sentry without a release when the deployed commit is unknown', () => {
    // Given
    const req = new IncomingMessage(new Socket())
    req.headers.host = 'app.flagsmith.com'
    const res = new ServerResponse(req)
    const next = jest.fn()

    // When
    securityHeadersMiddleware({
      SENTRY_API_KEY: 'https://examplePublicKey@o0.ingest.sentry.io/0',
    }).forEach((middleware) => middleware(req, res, next))

    // Then
    expect(res.getHeader('content-security-policy')).toContain(
      ';report-uri https://o0.ingest.sentry.io/api/0/security/?sentry_key=examplePublicKey&sentry_environment=prod;',
    )
  })

  it('leaves out the Sentry report URI on production SaaS when no Sentry key is set', () => {
    // Given
    const req = new IncomingMessage(new Socket())
    req.headers.host = 'app.flagsmith.com'
    const res = new ServerResponse(req)
    const next = jest.fn()

    // When
    securityHeadersMiddleware({}).forEach((middleware) =>
      middleware(req, res, next),
    )

    // Then
    expect(res.getHeader('content-security-policy')).not.toContain(
      'report-uri',
    )
  })
})
