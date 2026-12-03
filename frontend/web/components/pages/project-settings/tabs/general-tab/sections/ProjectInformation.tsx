import Button from 'components/base/forms/Button'
import Input from 'components/base/forms/Input'
import Flex from 'components/base/grid/Flex'
import FormGroup from 'components/base/grid/FormGroup'
import Row from 'components/base/grid/Row'
import React, { FormEvent, useState } from 'react'
import classNames from 'classnames'
import FieldLabel from 'components/base/forms/FieldLabel'
import Icon from 'components/icons/Icon'
import Tooltip from 'components/Tooltip'
import PlanBasedBanner from 'components/PlanBasedAccess'
import Utils from 'common/utils/utils'
import { Project } from 'common/types/responses'
import { useUpdateProjectWithToast } from 'components/pages/project-settings/hooks'

type ProjectInformationProps = {
  project: Project
}

export const ProjectInformation = ({ project }: ProjectInformationProps) => {
  const [updateProjectWithToast, { isLoading: isSaving }] =
    useUpdateProjectWithToast()
  const [name, setName] = useState(project.name)
  const [staleFlagsLimitDays, setStaleFlagsLimitDays] = useState(
    project.stale_flags_limit_days,
  )

  const hasStaleFlagsPermission = Utils.getPlansPermission('STALE_FLAGS')
  const hasVersioning = Utils.getFlagsmithHasFeature('feature_versioning')

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name || isSaving) return

    await updateProjectWithToast(
      {
        name,
        stale_flags_limit_days: staleFlagsLimitDays,
      },
      project.id,
      {
        errorMessage: 'Failed to save project. Please try again.',
        successMessage: 'Project Saved',
      },
    )
  }

  return (
    <FormGroup>
      <form onSubmit={handleSubmit}>
        <Row className='align-items-start'>
          <Flex className='ml-0'>
            <Input
              value={name}
              inputClassName='full-width'
              name='proj-name'
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setName(Utils.safeParseEventValue(e))
              }
              isValid={!!name && name.length > 0}
              type='text'
              placeholder='My Project Name'
            />
          </Flex>
        </Row>

        {hasVersioning && (
          <div className='d-flex  flex-column gap-2'>
            <div className='d-flex mt-4 gap-2 align-items-center'>
              <Tooltip
                title={
                  <div className='d-flex align-items-center gap-1'>
                    <label className='mb-0'>Stale Flag Detection</label>
                    <Icon name='info-outlined' />
                  </div>
                }
              >
                {`If no changes have been made to a feature in any environment within this threshold the feature will be tagged as stale. You will need to enable feature versioning in your environments for stale features to be detected.`}
              </Tooltip>
              <PlanBasedBanner feature={'STALE_FLAGS'} theme={'badge'} />
            </div>
            <div className='d-flex align-items-center gap-2'>
              <FieldLabel
                htmlFor='stale-flags-limit-days'
                className={classNames('mb-0', {
                  'opacity-50': !hasStaleFlagsPermission,
                })}
              >
                Mark as stale after
              </FieldLabel>
              <div style={{ width: 80 }} className='ml-0'>
                <Input
                  id='stale-flags-limit-days'
                  disabled={!hasStaleFlagsPermission}
                  value={staleFlagsLimitDays}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setStaleFlagsLimitDays(
                      parseInt(Utils.safeParseEventValue(e)) || 0,
                    )
                  }
                  isValid={!!staleFlagsLimitDays}
                  type='number'
                  placeholder='Number of Days'
                />
              </div>
              <label
                className={classNames('mb-0', {
                  'opacity-50': !hasStaleFlagsPermission,
                })}
              >
                Days
              </label>
            </div>
            {!hasStaleFlagsPermission && (
              <PlanBasedBanner
                className='mt-2'
                feature={'STALE_FLAGS'}
                theme={'description'}
              />
            )}
          </div>
        )}

        <div className={classNames('text-right', { 'mt-4': !hasVersioning })}>
          <Button
            type='submit'
            id='save-proj-btn'
            disabled={isSaving || !name}
            className='ml-3'
          >
            {isSaving ? 'Updating' : 'Update'}
          </Button>
        </div>
      </form>
    </FormGroup>
  )
}
