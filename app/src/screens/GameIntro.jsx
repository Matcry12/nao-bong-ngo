import Button from '../components/Button.jsx'
import Mascot from '../components/Mascot.jsx'
import PopcornBg from '../components/PopcornBg.jsx'
import ProgressBar from '../components/ProgressBar.jsx'
import { content } from '../lib/content.js'

export default function GameIntro({ index = 0, progress = 10, data, onNext, onClose }) {
  const c = data ?? content.intros[index]
  return (
    <div className="screen">
      <PopcornBg />
      <ProgressBar value={progress} onClose={onClose} />
      <div className="screen__body screen__body--center">
        <div className="pill">{c.tag}</div>
        <Mascot mood="calm" size={168} />
        <h1 className="h2" style={{ lineHeight: 1.35 }}>{c.title}</h1>
      </div>
      <div className="screen__foot">
        <Button onClick={onNext}>{c.cta}</Button>
      </div>
    </div>
  )
}
