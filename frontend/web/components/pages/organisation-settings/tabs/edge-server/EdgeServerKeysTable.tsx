import { FC } from 'react'
import moment from 'moment'
import { useDeleteEdgeServerKeyMutation } from 'common/services/useEdgeServerKey'
import { useGetUsersQuery } from 'common/services/useUser'
import { EdgeServerKey } from 'common/types/responses'
import Chip from 'components/base/Chip'
import IconButton from 'components/base/IconButton'
import Table, {
  TableBody,
  TableCell,
  TableColumnHeader,
  TableHeader,
  TableRow,
} from 'components/base/Table'
import Icon from 'components/icons/Icon'
import EdgeServerKeyModal from './EdgeServerKeyModal'
import getCreatedByName from './getCreatedByName'

const DATE_FORMAT = 'D MMM YYYY'

const MaskedKey: FC<{ prefix: string }> = ({ prefix }) => (
  <span className='font-monospace'>{prefix}••••</span>
)

type EdgeServerKeysTableProps = {
  edgeServerKeys: EdgeServerKey[]
  organisationId: number
}

const EdgeServerKeysTable: FC<EdgeServerKeysTableProps> = ({
  edgeServerKeys,
  organisationId,
}) => {
  const { currentData: organisationUsers } = useGetUsersQuery({
    organisationId,
  })
  const [deleteEdgeServerKey] = useDeleteEdgeServerKeyMutation()

  const edit = (edgeServerKey: EdgeServerKey) =>
    openModal(
      'Edit Edge Server key',
      <EdgeServerKeyModal
        edgeServerKey={edgeServerKey}
        organisationId={organisationId}
      />,
      'p-0 side-modal',
    )

  const revoke = ({ name, prefix }: EdgeServerKey) =>
    openConfirm({
      body: (
        <div>
          This will revoke <strong>{name}</strong> (
          <MaskedKey prefix={prefix} />
          ). Servers using it will stop getting flag changes. This cannot be
          undone.
        </div>
      ),
      destructive: true,
      onYes: () => {
        deleteEdgeServerKey({ organisation_id: organisationId, prefix })
          .unwrap()
          .then(() => toast('Edge Server key revoked'))
          .catch(() => toast('Could not revoke the key', 'danger'))
      },
      title: 'Revoke the key',
      yesText: 'Revoke',
    })

  return (
    <div className='table-responsive'>
      <Table>
        <TableHeader>
          <TableRow>
            <TableColumnHeader>Key</TableColumnHeader>
            <TableColumnHeader>Created</TableColumnHeader>
            <TableColumnHeader>Expires</TableColumnHeader>
            <TableColumnHeader>Status</TableColumnHeader>
            <TableColumnHeader className='text-end'>Actions</TableColumnHeader>
          </TableRow>
        </TableHeader>
        <TableBody>
          {edgeServerKeys.map((edgeServerKey) => (
            <TableRow key={edgeServerKey.prefix}>
              <TableCell>
                <div className='font-weight-medium text-break'>
                  {edgeServerKey.name}
                </div>
                <div className='fs-caption text-secondary'>
                  <MaskedKey prefix={edgeServerKey.prefix} />
                </div>
              </TableCell>
              <TableCell>
                <div>{moment(edgeServerKey.created).format(DATE_FORMAT)}</div>
                <div className='fs-caption text-secondary'>
                  {getCreatedByName(edgeServerKey, organisationUsers)}
                </div>
              </TableCell>
              <TableCell>
                {edgeServerKey.expiry_date
                  ? moment(edgeServerKey.expiry_date).format(DATE_FORMAT)
                  : 'Never'}
              </TableCell>
              <TableCell>
                {edgeServerKey.has_expired ? (
                  <Chip size='sm' variant='warning'>
                    Expired
                  </Chip>
                ) : (
                  <Chip size='sm' variant='success'>
                    Active
                  </Chip>
                )}
              </TableCell>
              <TableCell>
                <div className='d-flex justify-content-end gap-2'>
                  <IconButton
                    variant='secondary'
                    size='medium'
                    aria-label={`Edit ${edgeServerKey.name}`}
                    onClick={() => edit(edgeServerKey)}
                  >
                    <Icon width={16} name='edit' />
                  </IconButton>
                  <IconButton
                    variant='secondary'
                    size='medium'
                    aria-label={`Revoke ${edgeServerKey.name}`}
                    onClick={() => revoke(edgeServerKey)}
                  >
                    <Icon width={16} name='trash-2' />
                  </IconButton>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export default EdgeServerKeysTable
