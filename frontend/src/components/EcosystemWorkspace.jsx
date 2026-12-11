import { useEffect, useState } from 'react'
import { api } from '../api/client.js'

export default function EcosystemWorkspace({ user, onBack, onLogout }) {
  const isUniversity = ['mentor', 'department', 'university', 'admin'].includes(user.role)
  const [requests, setRequests] = useState([])
  const [candidates, setCandidates] = useState([])
  const [filters, setFilters] = useState({ q: '', location: '', verified: false })
  const [status, setStatus] = useState({ type: '', message: '' })
  const [busy, setBusy] = useState(false)

  async function loadCandidates(nextFilters = filters) {
    setBusy(true)
    try {
      const result = await api.ecosystem.candidates(nextFilters)
      setCandidates(result.candidates || [])
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    let active = true

    async function loadInitialData() {
      try {
        if (isUniversity) {
          const result = await api.ecosystem.universityRequests()
          if (active) setRequests(result.requests || [])
        } else {
          const result = await api.ecosystem.candidates({})
          if (active) setCandidates(result.candidates || [])
        }
      } catch (error) {
        if (active) setStatus({ type: 'error', message: error.message })
      }
    }

    loadInitialData()
    return () => { active = false }
  }, [isUniversity])

  async function review(requestId, decision) {
    setBusy(true)
    setStatus({ type: '', message: '' })
    try {
      await api.ecosystem.reviewRequest(requestId, decision)
      setRequests((current) => current.filter((item) => item.id !== requestId))
      setStatus({ type: 'success', message: decision === 'approved' ? 'Credential approved.' : 'Request returned for revision.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setBusy(false)
    }
  }

  async function saveCandidate(candidateId) {
    try {
      await api.ecosystem.saveCandidate(candidateId)
      setCandidates((current) => current.map((candidate) => candidate.id === candidateId ? { ...candidate, saved: true } : candidate))
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    }
  }

  function submitSearch(event) {
    event.preventDefault()
    loadCandidates(filters)
  }

  return (
    <main className="ecosystem-page" aria-busy={busy}>
      <header className="ecosystem-toolbar">
        <div><p className="block-kicker">CREDENZA / {isUniversity ? 'VERIFICATION WORKSPACE' : 'RECRUITER WORKSPACE'}</p><h1>{isUniversity ? 'Review requests' : 'Find verified talent'}<span className="bio-period">.</span></h1></div>
        <div className="ecosystem-actions"><button type="button" onClick={onBack}>Public page</button><button type="button" onClick={onLogout}>Log out</button></div>
      </header>
      {status.message && <p className={`dashboard-status ${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}>{status.message}</p>}

      {isUniversity ? (
        <section className="review-queue">
          {requests.length === 0 ? <div className="ecosystem-empty"><p className="block-kicker">QUEUE / CLEAR</p><h2>No requests awaiting review.</h2></div> : requests.map((request) => (
            <article className="review-card" key={request.id}>
              <div className="review-card-head"><div><p className="block-kicker">{request.studentName}</p><h2>{request.projectTitle}</h2></div><span className="verification-badge pending">Pending</span></div>
              <p>{request.projectDescription || 'No project description provided.'}</p>
              <div className="review-actions">{request.githubUrl && <a href={request.githubUrl} target="_blank" rel="noreferrer noopener">View evidence ↗</a>}<button type="button" onClick={() => review(request.id, 'rejected')} disabled={busy}>Reject</button><button className="button button-primary" type="button" onClick={() => review(request.id, 'approved')} disabled={busy}>Approve credential</button></div>
            </article>
          ))}
        </section>
      ) : (
        <section className="candidate-workspace">
          <form className="candidate-filters" onSubmit={submitSearch}>
            <label>Search<input value={filters.q} onChange={(event) => setFilters((current) => ({ ...current, q: event.target.value }))} placeholder="Skill or name" /></label>
            <label>Location<input value={filters.location} onChange={(event) => setFilters((current) => ({ ...current, location: event.target.value }))} placeholder="City or region" /></label>
            <label className="verified-filter"><input type="checkbox" checked={filters.verified} onChange={(event) => setFilters((current) => ({ ...current, verified: event.target.checked }))} />Verified only</label>
            <button className="button button-primary" type="submit" disabled={busy}>Search</button>
          </form>
          <div className="candidate-grid">
            {candidates.length === 0 ? <div className="ecosystem-empty"><p className="block-kicker">SEARCH / READY</p><h2>No candidates found.</h2></div> : candidates.map((candidate) => (
              <article className="candidate-card" key={candidate.id}><p className="block-kicker">{candidate.location || 'Location not added'}</p><h2>{candidate.displayName}</h2><p>{candidate.headline || 'Student portfolio'}</p><div className="candidate-skills">{candidate.skills.slice(0, 5).map((skill) => <span key={`${candidate.id}-${skill.name}`}>{skill.name}</span>)}</div><div className="candidate-actions"><span>{candidate.projects.filter((project) => ['mentor_verified', 'institution_verified'].includes(project.verificationStatus)).length} verified projects</span><button type="button" onClick={() => saveCandidate(candidate.id)} disabled={candidate.saved}>{candidate.saved ? 'Saved' : 'Save candidate'}</button></div></article>
            ))}
          </div>
        </section>
      )}
    </main>
  )
}
