import React, { FC } from 'react'
import WarningMessage from 'components/WarningMessage'
import { TrustRelationship } from 'common/types/responses'

const DOCS_URL =
  'https://docs.flagsmith.com/integrating-with-flagsmith/flagsmith-api-overview/management-api/authentication#exchanging-a-token'

type LegacyAudienceWarningProps = {
  trustRelationship?: TrustRelationship
}

const LegacyAudienceWarning: FC<LegacyAudienceWarningProps> = ({
  trustRelationship,
}) =>
  trustRelationship?.audience ? (
    <div className='mb-3'>
      <WarningMessage
        warningMessage={
          // One element, as the warning lays its children out in a row.
          <span>
            Trust relationships with the{' '}
            <code>{trustRelationship.audience}</code> audience are deprecated.{' '}
            <a href={DOCS_URL} target='_blank' rel='noreferrer'>
              See docs
            </a>
          </span>
        }
      />
    </div>
  ) : null

export default LegacyAudienceWarning
