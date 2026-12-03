import Row from 'components/base/grid/Row'
import { toast } from 'project/toast'
import React, { useState } from 'react'
import cloneDeep from 'lodash/cloneDeep'
import { setModalTitle } from 'components/modals/base/ModalDefault'
import FeatureModalTitle from 'components/feature-summary/FeatureModalTitle'
import { getFeatureList } from 'common/features/save/shared'
import { useSaveContext } from 'common/hooks/useSaveContext'
import { useOnFeatureSaved } from 'common/hooks/useFeatureList'
import { FeatureSavedPayload } from 'common/featureListSlice'

const toastSaveResult = ({
  changeRequest,
  createdFlag,
  error,
  isCreate,
}: FeatureSavedPayload & { error?: any }) => {
  if (error?.data?.metadata) {
    error.data.metadata.forEach((m: any) => {
      if (Object.keys(m).length > 0) {
        toast(m.non_field_errors[0], 'danger')
      }
    })
    return true
  }
  if (error?.data) {
    toast('Error updating the Flag', 'danger')
    return false
  }
  // The modal toasts a change request once its dependencies are staged.
  if (!changeRequest) {
    toast(
      `${createdFlag || isCreate ? 'Created' : 'Updated'} Feature`,
      'success',
    )
  }
  return true
}

// Keeps the modal's feature in step with what each save stored.
export default function withFeatureProvider(
  WrappedComponent: React.ComponentType<any>,
) {
  const FeatureProvider = (props: any) => {
    const [state, setState] = useState<any>(props)
    const saveContext = useSaveContext()

    useOnFeatureSaved((payload) => {
      if (!toastSaveResult(payload)) return
      // Store state is frozen, and the modal edits what it is given.
      const { environmentFlags, features } = cloneDeep(
        getFeatureList(saveContext),
      )
      const projectFlag = payload.createdFlag
        ? features?.find((flag) => flag.name === payload.createdFlag)
        : features?.find((flag) => flag.id === props.projectFlag?.id)
      if (payload.createdFlag && projectFlag) {
        window.history.replaceState(
          {},
          `${document.location.pathname}?feature=${projectFlag.id}`,
        )
        setModalTitle(
          <Row noWrap className='align-items-center'>
            <FeatureModalTitle name={projectFlag.name} label='Edit Feature' />
          </Row>,
        )
      } else if (!props.projectFlag) {
        return
      }
      setState((prev: any) => ({
        ...prev,
        environmentFlag: {
          ...prev.environmentFlag,
          ...(projectFlag ? environmentFlags?.[projectFlag.id] : {}),
        },
        projectFlag,
        segmentsChanged: false,
        settingsChanged: false,
        valueChanged: false,
      }))
    })

    return <WrappedComponent key={state.projectFlag?.id || 'new'} {...state} />
  }

  return FeatureProvider
}
