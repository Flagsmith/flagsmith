import { FC, ReactNode } from 'react'

const DependenciesPanel: FC<{ children: ReactNode }> = ({ children }) => (
  <div className='border rounded-md overflow-hidden'>{children}</div>
)

export default DependenciesPanel
