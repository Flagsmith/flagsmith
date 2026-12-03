import React, { FC } from 'react'
import InfoMessage from './InfoMessage'
import flagsmith from '@flagsmith/flagsmith'
import Utils from 'common/utils/utils'

export type AnnouncementValueType = {
  id: string
  title: string
  description: string
  isClosable: boolean
  buttonText: string
  url: string
}

type AnnouncementType = {}

// The flag value is parsed JSON, so only trust it when it is an object.
export const isAnnouncementValue = (
  value: unknown,
): value is AnnouncementValueType =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const Announcement: FC<AnnouncementType> = () => {
  const closeAnnouncement = (id: string) => {
    flagsmith.setTrait(`dismissed_announcement`, id)
  }

  const announcementValue = Utils.getFlagsmithJSONValue('announcement', null)

  if (!isAnnouncementValue(announcementValue)) {
    return null
  }

  const { buttonText, description, id, isClosable, title, url } =
    announcementValue
  const dismissed = flagsmith.getTrait('dismissed_announcement')

  const showBanner =
    announcementValue &&
    (!dismissed || dismissed !== announcementValue.id) &&
    Utils.getFlagsmithHasFeature('announcement')

  return (
    <>
      {showBanner && (
        <div className='mt-4'>
          <InfoMessage
            title={title}
            isClosable={isClosable}
            close={() => closeAnnouncement(id)}
            buttonText={buttonText}
            url={url}
          >
            <div>
              <div>{description}</div>
            </div>
          </InfoMessage>
        </div>
      )}
    </>
  )
}

export default Announcement
