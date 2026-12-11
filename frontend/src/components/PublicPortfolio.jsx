import { useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { TemplateA, TemplateB } from './Templates.jsx'

export default function PublicPortfolio({ userId }) {
  const [portfolio, setPortfolio] = useState(null)
  const [status, setStatus] = useState({ type: '', message: '' })
  const [flipped, setFlipped] = useState(false)

  useEffect(() => {
    let active = true
    api.profile.public(userId).then((result) => {
      if (active) {
        setPortfolio(result.portfolio)
        setFlipped(result.portfolio.template?.name === 'Index')
      }
    }).catch((error) => {
      if (active) setStatus({ type: 'error', message: error.message })
    })
    return () => { active = false }
  }, [userId])

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setStatus({ type: 'success', message: 'Portfolio link copied.' })
    } catch {
      setStatus({ type: 'error', message: 'Could not copy the link. Copy the address from your browser.' })
    }
  }

  if (!portfolio) return <main className="public-portfolio-status"><div className="portfolio-loader" role="status" aria-live="polite"><div className="portfolio-loader-mark"><span>C</span></div><p>{status.message || 'Loading portfolio'}</p><span className="portfolio-loader-line" /></div></main>

  const profile = {
    ...portfolio,
    templateName: portfolio.template?.name || 'Canvas',
  }

  return (
    <main className="public-portfolio-page" aria-label={`${portfolio.displayName || 'Portfolio'} public portfolio`}>
      <header className="public-portfolio-toolbar"><a className="public-brand" href="/" aria-label="Credenza home"><img src="/credenza-logo.svg" alt="Credenza" /></a><div><span className="public-template-name">{flipped ? 'INDEX / B' : 'CANVAS / A'}</span><button type="button" className="public-template-flip" aria-pressed={flipped} onClick={() => setFlipped((value) => !value)}>{flipped ? 'View Canvas' : 'Flip to Index'} <span aria-hidden="true">↻</span></button><button type="button" onClick={copyLink}>Copy portfolio link <span aria-hidden="true">↗</span></button><a href="/">Explore Credenza</a></div></header>
      {status.message && <p className={`public-portfolio-status-message ${status.type}`} role="status">{status.message}</p>}
      <div className={`public-portfolio-flip${flipped ? ' is-flipped' : ''}`}>
        <div className="public-portfolio-flip-inner">
          <div className="public-portfolio-face public-portfolio-front"><TemplateA profile={profile} editMode={false} publicView /></div>
          <div className="public-portfolio-face public-portfolio-back"><TemplateB profile={profile} editMode={false} publicView /></div>
        </div>
      </div>
    </main>
  )
}
