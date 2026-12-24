import React, { Component } from 'react'
import sortBy from 'lodash/sortBy'
import _data from 'common/data/base/_data'
import Loader from './Loader'
import Project from 'common/project'
import { ProjectFlag } from 'common/types/responses'

type FlagSelectProps = {
  projectId: number | string
  value?: number
  onChange: (id: number, flag: ProjectFlag) => void
  ignore?: number[]
  onlyInclude?: number
  disabled?: boolean
  placeholder?: string
}

type FlagSelectState = {
  search: string
  isLoading?: boolean
  data?: ProjectFlag[]
}

type FlagOption = { flag: ProjectFlag; label: string; value: number }

class FlagSelect extends Component<FlagSelectProps, FlagSelectState> {
  state: FlagSelectState = {
    search: '',
  }

  componentDidMount() {
    this.fetch()
  }

  componentDidUpdate(prevProps: FlagSelectProps) {
    if (prevProps.projectId !== this.props.projectId) {
      this.fetch()
    }
  }

  fetch = () => {
    this.setState({ isLoading: true })
    _data
      .get(
        `${Project.api}projects/${
          this.props.projectId
        }/features/?page=${1}&page_size=${999}&search=${this.state.search}`,
      )
      .then((res: { results: ProjectFlag[] }) =>
        this.setState({ data: res.results, isLoading: false }),
      )
  }

  render() {
    if (!this.state.data || this.state.isLoading) {
      return (
        <div className='text-center'>
          <Loader />
        </div>
      )
    }
    const options = sortBy(
      this.state.data
        .map((v): FlagOption => ({ flag: v, label: v.name, value: v.id }))
        .filter((v) => !(this.props.ignore || []).includes(v.value))
        .filter((v) => {
          if (this.props.onlyInclude) {
            if (v.value !== this.props.onlyInclude) {
              return false
            }
          }
          return true
        }),
      (v) => v.label,
    )
    return (
      <Select
        aria-label='Feature'
        value={
          this.props.value
            ? options.find((v) => v.value === this.props.value)
            : null
        }
        isDisabled={this.props.disabled}
        placeholder={this.props.placeholder}
        onChange={(v: FlagOption) => this.props.onChange(v.value, v.flag)}
        options={options}
      />
    )
  }
}

export default FlagSelect
