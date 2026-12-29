import { useEffect, useRef, useState } from 'react'
import { useTheme } from '../theme'
import { reducedMotion } from '../ui'
import { createStudentScene, type StudentScene, type View } from './scene'
import handUrl from './student-hand.webp'
import pictureUrl from './student.webp'

async function loadImage(src: string) {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

/** The living picture of the student. `view` must be a constant: it is read once. */
export default function Student({ className, view }: { className: string; view: View }) {
  const { dark } = useTheme()
  const holder = useRef<HTMLDivElement>(null)
  const scene = useRef<StudentScene | null>(null)
  const darkNow = useRef(dark)
  const [ready, setReady] = useState(false)

  useEffect(() => { darkNow.current = dark; scene.current?.setDark(dark) }, [dark])

  useEffect(() => {
    let gone = false
    // a canvas of its own for every run: a released WebGL context cannot be used again
    const canvas = document.createElement('canvas')
    holder.current?.append(canvas)
    Promise.all([loadImage(pictureUrl), loadImage(handUrl)]).then(([picture, hand]) => {
      if (gone) return
      scene.current = createStudentScene(canvas, picture, hand, darkNow.current, reducedMotion(), view)
      setReady(true)
    }).catch(() => canvas.remove()) // no WebGL: the flat picture underneath stays
    return () => { gone = true; scene.current?.dispose(); scene.current = null; canvas.remove() }
  }, [view])

  return <div ref={holder} className={`student ${className} ${ready ? 'ready' : ''}`} aria-hidden><img src={pictureUrl} alt="" /></div>
}
