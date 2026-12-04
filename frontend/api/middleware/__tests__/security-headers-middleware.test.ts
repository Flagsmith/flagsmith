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

  it('reports content security policy violations on production SaaS to Sentry, per release, without blocking them', () => {
    // Given
    const req = new IncomingMessage(new Socket())
    const res = new ServerResponse(req)
    const next = jest.fn()

    // When
    securityHeadersMiddleware({
      SENTRY_API_KEY: 'https://examplePublicKey@o0.ingest.sentry.io/0',
      VERCEL_ENV: 'production',
      VERCEL_GIT_COMMIT_SHA: 'abc123',
    }).forEach((middleware) => middleware(req, res, next))

    // Then
    expect(res.getHeaders()).toEqual({
      'content-security-policy': "frame-ancestors 'none'",
      'content-security-policy-report-only': expect.stringContaining(
        ';report-uri https://o0.ingest.sentry.io/api/0/security/?sentry_key=examplePublicKey&sentry_environment=prod&sentry_release=abc123;',
      ),
      'referrer-policy': 'strict-origin-when-cross-origin',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
    })
    expect(next).toHaveBeenCalledTimes(6)
  })

  it('reports content security policy violations to Sentry without a release when the deployed commit is unknown', () => {
    // Given
    const req = new IncomingMessage(new Socket())
    const res = new ServerResponse(req)
    const next = jest.fn()

    // When
    securityHeadersMiddleware({
      SENTRY_API_KEY: 'https://examplePublicKey@o0.ingest.sentry.io/0',
      VERCEL_ENV: 'production',
    }).forEach((middleware) => middleware(req, res, next))

    // Then
    expect(res.getHeader('content-security-policy-report-only')).toContain(
      ';report-uri https://o0.ingest.sentry.io/api/0/security/?sentry_key=examplePublicKey&sentry_environment=prod;',
    )
  })

  it('observes the content security policy on production SaaS without reporting violations when Sentry is not configured', () => {
    // Given
    const req = new IncomingMessage(new Socket())
    const res = new ServerResponse(req)
    const next = jest.fn()

    // When
    securityHeadersMiddleware({ VERCEL_ENV: 'production' }).forEach(
      (middleware) => middleware(req, res, next),
    )

    // Then
    const reportOnlyPolicy = res.getHeader(
      'content-security-policy-report-only',
    )
    expect(reportOnlyPolicy).toContain("default-src 'self'")
    expect(reportOnlyPolicy).not.toContain('report-uri')
    expect(next).toHaveBeenCalledTimes(6)
  })
})
