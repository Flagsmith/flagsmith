import React, {
  CSSProperties,
  ElementType,
  FC,
  FormEvent,
  ReactElement,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import hljs from 'highlight.js'
import Button from './base/forms/Button'

type Html = { __html: string }

type HighlightProps = {
  children?: string
  className?: string | null
  element?: ElementType | null
  embedded?: boolean
  innerHTML?: boolean
  forceExpanded?: boolean
  disabled?: boolean
  onChange?: ((value: string) => void) | null
  onBlur?: (() => void) | null
  style?: CSSProperties
  role?: string
  'aria-readonly'?: boolean
  'aria-labelledby'?: string
  'data-test'?: string
}

type RenderCache = {
  deps: unknown[]
  output: ReactElement
}

function escapeHtml(unsafe: Html): Html {
  if (!unsafe.__html) return unsafe
  return {
    __html: `${unsafe.__html}`
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;'),
  }
}
const defaultValue: Html = { __html: 'Enter a value...' }
const defaultDisabledValue: Html = { __html: ' ' }
const collapsedHeight = 110

const Highlight: FC<HighlightProps> = (props) => {
  const {
    children,
    className = null,
    disabled,
    element: Element = null,
    embedded,
    forceExpanded,
    innerHTML = false,
    onChange,
    role,
    style,
  } = props
  const dataTest = props['data-test']
  const ariaReadonly = props['aria-readonly']
  const ariaLabelledby = props['aria-labelledby']

  const [focus, setFocus] = useState<boolean>()
  const [expandable, setExpandable] = useState<boolean>()
  const [expanded, setExpanded] = useState<boolean>()

  const propsRef = useRef(props)
  propsRef.current = props
  const expandableRef = useRef(expandable)
  expandableRef.current = expandable
  // The live text. Typing writes here without a re-render, so the caret
  // stays where it is.
  const valueRef = useRef(children)
  const elRef = useRef<HTMLElement | null>(null)
  const cacheRef = useRef<RenderCache | null>(null)
  const prevClassNameRef = useRef(className)

  const highlightCode = useCallback(() => {
    if (!elRef.current) return
    const nodes = elRef.current.querySelectorAll<HTMLElement>('pre code')
    if (typeof hljs !== 'undefined') {
      for (let i = 0; i < nodes.length; i++) {
        hljs.highlightBlock(nodes[i])
      }
    }
  }, [])

  const measure = useCallback(() => {
    if (propsRef.current.forceExpanded) return
    if (!elRef.current) return
    const height = elRef.current.clientHeight
    if (!expandableRef.current && height > collapsedHeight) {
      setExpandable(true)
      setExpanded(false)
    }
    if (typeof expandableRef.current !== 'boolean') {
      if (height > collapsedHeight) {
        setExpandable(true)
        setExpanded(false)
      } else if (!height) {
        setTimeout(() => {
          measure()
        }, 50)
      } else {
        setExpandable(false)
      }
    }
  }, [])

  const setEl = useCallback(
    (el: HTMLElement | null) => {
      elRef.current = el
      measure()
    },
    [measure],
  )

  const handleInput = (event: FormEvent<HTMLElement>) => {
    const value = event.currentTarget.innerText
    valueRef.current = value
    propsRef.current.onChange?.(value)
  }

  const onFocus = () => {
    setFocus(true)
  }

  const onBlur = () => {
    setFocus(false)
    propsRef.current.onBlur?.()
  }

  // The value to render before escaping: the live edit while focused, the
  // current value when there's content, otherwise a disabled/empty placeholder.
  const getRawHtml = (): Html => {
    if (focus || children) return { __html: valueRef.current ?? '' }
    return disabled ? defaultDisabledValue : defaultValue
  }

  const renderOutput = (): ReactElement => {
    const elementProps = { className: className ?? undefined, ref: setEl }

    if (innerHTML) {
      const html = { __html: children ?? '' }
      if (Element) {
        return <Element {...elementProps} dangerouslySetInnerHTML={html} />
      }
      return <div {...elementProps} dangerouslySetInnerHTML={html} />
    }

    if (Element) {
      return <Element {...elementProps}>{children}</Element>
    }

    const html = escapeHtml(getRawHtml())
    return (
      <div className={expandable ? 'expandable' : ''}>
        <pre
          className='mb-2'
          style={{
            ...(style || {}),
            height: expanded || !expandable ? 'auto' : collapsedHeight,
            opacity: typeof expandable === 'boolean' || forceExpanded ? 1 : 0,
          }}
          ref={setEl}
        >
          <code
            style={style}
            data-test={dataTest}
            aria-labelledby={ariaLabelledby}
            // Set by the caller: a value field wants role=textbox so its label
            // names it, while the code blocks that also use Highlight are not
            // form controls and pass nothing.
            role={role}
            aria-readonly={ariaReadonly}
            aria-multiline={role === 'textbox' ? true : undefined}
            contentEditable={!!onChange}
            onBlur={onBlur}
            onFocus={onFocus}
            onInput={handleInput}
            className={`${className}${embedded ? ' hljs--embedded' : ''} ${
              !valueRef.current ? 'empty' : ''
            }`}
            dangerouslySetInnerHTML={html}
          />
        </pre>
        {expandable && (
          <div className='expand text-center mb-2'>
            <Button
              className='h-auto'
              theme='text'
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? 'Hide' : 'Show More'}
              <span
                className={`icon ml-2 ion icon-action ${
                  expanded ? 'ion-ios-arrow-up' : 'ion-ios-arrow-down'
                }`}
              />
            </Button>
          </div>
        )}
      </div>
    )
  }

  // Re-render only when one of these changes or the value differs from the
  // live text. Otherwise React would rewrite the editable markup on every
  // keystroke and move the caret. A read-only value editor still needs the
  // disabled and aria props here, as its text and className stay the same.
  const valueChanged = valueRef.current !== `${children}`
  if (valueChanged) {
    valueRef.current = children
  }
  const deps = [
    focus,
    className,
    expandable,
    expanded,
    dataTest,
    disabled,
    role,
    ariaReadonly,
    ariaLabelledby,
    !onChange,
  ]
  const cached = cacheRef.current
  let output: ReactElement
  if (cached && !valueChanged && deps.every((d, i) => d === cached.deps[i])) {
    output = cached.output
  } else {
    output = renderOutput()
    cacheRef.current = { deps, output }
  }

  useLayoutEffect(() => {
    highlightCode()
  }, [output, highlightCode])

  useLayoutEffect(() => {
    if (prevClassNameRef.current === className) return
    prevClassNameRef.current = className
    setTimeout(() => {
      highlightCode()
    }, 100)
  }, [className, highlightCode])

  return output
}

export default Highlight
