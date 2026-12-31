import React, { useState } from 'react'
import type { Meta, StoryObj } from 'storybook'

import Button from 'components/base/forms/Button'
import Modal, { ConfirmModal, ModalSize } from 'components/base/Modal'
import Select from 'components/base/select/Select'
import { BodyText } from 'components/base/typography'

const meta: Meta<typeof Modal> = {
  component: Modal,
  parameters: {
    docs: { story: { height: '560px' } },
    layout: 'padded',
  },
  title: 'Components/Overlays/Modal (DS)',
}
export default meta

type Story = StoryObj<typeof Modal>

const Example = ({ size }: { size: ModalSize }) => {
  const [open, setOpen] = useState(true)
  const [plan, setPlan] = useState<string | null>('gradual')
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open modal</Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        size={size}
        title='Start a rollout'
        footer={
          <>
            <Button theme='secondary' onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setOpen(false)}>Start rollout</Button>
          </>
        }
      >
        <Select
          aria-label='Plan'
          value={plan}
          onChange={setPlan}
          options={[
            { label: 'Gradual rollout 10%', value: 'gradual' },
            { label: 'Careful rollout', value: 'careful' },
          ]}
        />
        <BodyText muted>
          The Select opens above the modal: both sit in the browser&apos;s top
          layer, in the order they open.
        </BodyText>
      </Modal>
    </>
  )
}

export const Medium: Story = { render: () => <Example size='md' /> }

export const Small: Story = { render: () => <Example size='sm' /> }

export const Large: Story = { render: () => <Example size='lg' /> }

const LongContent = () => {
  const [open, setOpen] = useState(true)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open modal</Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title='Long content'
        description='The body scrolls; the header and actions stay in view.'
        footer={<Button onClick={() => setOpen(false)}>Done</Button>}
      >
        {Array.from({ length: 30 }, (_, i) => (
          <BodyText key={i}>Line {i + 1}</BodyText>
        ))}
      </Modal>
    </>
  )
}

export const ScrollingBody: Story = { render: () => <LongContent /> }

const Confirm = ({ destructive }: { destructive?: boolean }) => {
  const [open, setOpen] = useState(true)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open confirmation</Button>
      <ConfirmModal
        open={open}
        onOpenChange={setOpen}
        title={destructive ? 'Delete plan?' : 'Pause rollout?'}
        body={
          destructive
            ? "This permanently deletes Gradual rollout 10%. You can't undo this."
            : 'dark_mode stays at 20% of users until you resume.'
        }
        confirmLabel={destructive ? 'Delete plan' : 'Pause rollout'}
        destructive={destructive}
        onConfirm={() => undefined}
      />
    </>
  )
}

export const Confirmation: Story = { render: () => <Confirm /> }

export const DestructiveConfirmation: Story = {
  render: () => <Confirm destructive />,
}
