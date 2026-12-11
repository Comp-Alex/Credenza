import { useEffect, useState } from 'react'
import { api } from '../api/client.js'

export default function EcosystemWorkspace({ user, onBack, onLogout }) {
  const isUniversity = ['mentor', 'university', 'admin'].includes(user.role)
  const [requests, setRequests] = useState([])
  const [candidates, setCandidates] = useState([])
  const [savedCandidates, setSavedCandidates] = useState([])
  const [workspaceView, setWorkspaceView] = useState('search')
  const [filters, setFilters] = useState({ q: '', location: '', verified: false })
  const [status, setStatus] = useState({ type: '', message: '' })
  const [busy, setBusy] = useState(false)
  const [subscription, setSubscription] = useState(null)
  const [organizationName, setOrganizationName] = useState('')
  const [studentEmail, setStudentEmail] = useState('')
  const [students, setStudents] = useState([])
  const [reviewerEmail, setReviewerEmail] = useState('')
  const [reviewers, setReviewers] = useState([])
  const [universityAnalytics, setUniversityAnalytics] = useState(null)
  const [compareIds, setCompareIds] = useState([])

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
        const subscriptionResult = await api.subscriptions.current()
        const currentSubscription = subscriptionResult.subscription
        if (active) setSubscription(currentSubscription)
        if (isUniversity) {
          const hasUniversityPlan = currentSubscription?.organizations?.some((organization) => organization.type === 'university' && ['owner', 'reviewer'].includes(organization.memberRole) && ['active', 'trialing'].includes(organization.subscriptionStatus))
          if (!hasUniversityPlan) return
          const [requestResult, studentResult, reviewerResult, analyticsResult] = await Promise.all([api.ecosystem.universityRequests(), api.ecosystem.universityStudents(), api.ecosystem.universityReviewers(), api.ecosystem.universityAnalytics()])
          if (active) {
            setRequests(requestResult.requests || [])
            setStudents(studentResult.students || [])
            setReviewers(reviewerResult.reviewers || [])
            setUniversityAnalytics(analyticsResult.analytics)
          }
        } else {
          if (!currentSubscription?.recruiter?.allowed) return
          const [candidateResult, savedResult] = await Promise.all([
            api.ecosystem.candidates({}),
            api.ecosystem.savedCandidates(),
          ])
          if (active) {
            setCandidates(candidateResult.candidates || [])
            setSavedCandidates(savedResult.candidates || [])
          }
        }
      } catch (error) {
        if (active) setStatus({ type: 'error', message: error.message })
      }
    }

    loadInitialData()
    return () => { active = false }
  }, [isUniversity])

  const hasUniversityPlan = subscription?.organizations?.some((organization) => organization.type === 'university' && ['owner', 'reviewer'].includes(organization.memberRole) && ['active', 'trialing'].includes(organization.subscriptionStatus))
  const hasRecruiterPlan = Boolean(subscription?.recruiter?.allowed)
  const hasOrganizationPlan = isUniversity ? hasUniversityPlan : hasRecruiterPlan
  const universityHasReports = hasUniversityPlan
  const recruiterHasAnalytics = hasRecruiterPlan
  const comparedCandidates = candidates.filter((candidate) => compareIds.includes(candidate.id))

  async function requestOrganizationPlan(planCode) {
    setBusy(true)
    try {
      await api.subscriptions.request(planCode, organizationName)
      const result = await api.subscriptions.current()
      setSubscription(result.subscription)
      setStatus({ type: 'success', message: 'Your request is pending admin review and payment confirmation.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setBusy(false)
    }
  }

  async function enrollStudent(event) {
    event.preventDefault()
    setBusy(true)
    try {
      const organizationId = subscription?.organizations?.find((organization) => organization.type === 'university' && organization.subscriptionStatus === 'active')?.organizationId
      await api.ecosystem.enrollUniversityStudent(studentEmail, organizationId)
      const result = await api.ecosystem.universityStudents()
      setStudents(result.students || [])
      setStudentEmail('')
      setStatus({ type: 'success', message: 'Student enrolled in your university verification program.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setBusy(false)
    }
  }

  async function addReviewer(event) {
    event.preventDefault()
    setBusy(true)
    try {
      const organizationId = subscription?.organizations?.find((organization) => organization.type === 'university' && organization.subscriptionStatus === 'active')?.organizationId
      await api.ecosystem.addUniversityReviewer(reviewerEmail, organizationId)
      const result = await api.ecosystem.universityReviewers()
      setReviewers(result.reviewers || [])
      setReviewerEmail('')
      setStatus({ type: 'success', message: 'Reviewer added to your university account.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setBusy(false)
    }
  }

  function toggleCompare(candidateId) {
    setCompareIds((current) => current.includes(candidateId) ? current.filter((id) => id !== candidateId) : current.length < 3 ? [...current, candidateId] : current)
  }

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

  async function removeSavedCandidate(candidateId) {
    try {
      await api.ecosystem.removeSavedCandidate(candidateId)
      setSavedCandidates((current) => current.filter((candidate) => candidate.id !== candidateId))
      setCandidates((current) => current.map((candidate) => candidate.id === candidateId ? { ...candidate, saved: false } : candidate))
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    }
  }

  async function updateCandidateStage(candidateId, pipelineStage) {
    try {
      await api.ecosystem.updateCandidateStage(candidateId, pipelineStage)
      setSavedCandidates((current) => current.map((candidate) => candidate.id === candidateId ? { ...candidate, pipelineStage } : candidate))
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
        <div><p className="block-kicker">CREDENZA / {isUniversity ? (user.role === 'mentor' ? 'MENTOR WORKSPACE' : 'UNIVERSITY WORKSPACE') : 'RECRUITER WORKSPACE'}</p><h1>{isUniversity ? (user.role === 'mentor' ? 'Mentor review queue' : 'Verification requests') : 'Find verified talent'}<span className="bio-period">.</span></h1></div>
        <div className="ecosystem-actions">{!isUniversity && <button type="button" className={workspaceView === 'search' ? 'is-selected' : ''} onClick={() => setWorkspaceView('search')}>Search</button>} {!isUniversity && <button type="button" className={workspaceView === 'saved' ? 'is-selected' : ''} onClick={() => setWorkspaceView('saved')}>Saved / {savedCandidates.length}</button>}<button type="button" onClick={onBack}>Public page</button><button type="button" onClick={onLogout}>Log out</button></div>
      </header>
      {status.message && <p className={`dashboard-status ${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}>{status.message}</p>}

      {!hasOrganizationPlan ? <section className="organization-subscription-gate"><p className="block-kicker">CREDENZA / {isUniversity ? 'UNIVERSITY' : 'RECRUITER'} PLAN</p><h2>{isUniversity ? 'Verification for your students.' : 'Search verified talent.'}</h2><p>{isUniversity ? 'An annual university subscription includes reviewer seats and gives enrolled students verification at no extra cost.' : 'An annual recruiter subscription unlocks candidate search, verification filters, saved candidates, and verified project visibility.'}</p>{subscription?.latestRequest?.status === 'pending' ? <p className="subscription-pending">{subscription.latestRequest.planCode} request awaiting review</p> : <><label>Organization name<input value={organizationName} maxLength={160} required onChange={(event) => setOrganizationName(event.target.value)} placeholder={isUniversity ? 'University or college' : 'Company'} /></label><div className="organization-plan-options">{(isUniversity ? [{ code: 'university-starter', name: 'Starter', price: '₱25,000/year' }, { code: 'university-professional', name: 'Professional', price: '₱50,000/year' }, { code: 'university-enterprise', name: 'Enterprise', price: 'Negotiable' }] : [{ code: 'recruiter-basic', name: 'Basic Recruiter', price: '₱15,000/year' }, { code: 'recruiter-professional', name: 'Professional Recruiter', price: '₱35,000/year' }, { code: 'recruiter-enterprise', name: 'Enterprise Recruiter', price: 'Negotiable' }]).map((plan) => <button type="button" key={plan.code} disabled={busy || organizationName.trim().length < 2} onClick={() => requestOrganizationPlan(plan.code)}><strong>{plan.name}</strong><span>{plan.price}</span></button>)}</div><small>Plan requests are activated after external payment confirmation and admin review.</small></>}</section> : <>
      {isUniversity && <section className="ecosystem-role-summary"><article><span>Pending requests</span><strong>{requests.length}</strong></article><article><span>Verified institution badge</span><strong>Active</strong></article><article><span>Enrolled students</span><strong>{students.length}</strong></article></section>}
      {isUniversity && universityHasReports && universityAnalytics && <section className="ecosystem-role-summary"><article><span>Verified projects</span><strong>{universityAnalytics.verifiedProjectCount}</strong></article><article><span>Verified certifications</span><strong>{universityAnalytics.verifiedCertificationCount}</strong></article><article><span>Students with verified evidence</span><strong>{universityAnalytics.studentsWithVerifiedEvidence}</strong></article></section>}
      {!isUniversity && recruiterHasAnalytics && <section className="ecosystem-role-summary"><article><span>Search results</span><strong>{candidates.length}</strong></article><article><span>Credenza Verified</span><strong>{candidates.filter((candidate) => candidate.credenzaVerified).length}</strong></article><article><span>Saved pipeline</span><strong>{savedCandidates.length}</strong></article></section>}
      {isUniversity ? (
        <section className="review-queue">
          <form className="university-enrollment-form" onSubmit={enrollStudent}><label>Enroll student by account email<input type="email" value={studentEmail} required onChange={(event) => setStudentEmail(event.target.value)} placeholder="student@example.edu" /></label><button className="button button-primary" type="submit" disabled={busy}>Enroll student</button></form>
          <form className="university-enrollment-form" onSubmit={addReviewer}><label>Add reviewer account by email<input type="email" value={reviewerEmail} required onChange={(event) => setReviewerEmail(event.target.value)} placeholder="reviewer@university.edu" /></label><button className="button button-primary" type="submit" disabled={busy}>Add reviewer</button></form>
          {students.length > 0 && <p className="university-roster">Students receive verification through your active university subscription: {students.map((student) => student.displayName).join(', ')}</p>}
          {reviewers.length > 0 && <p className="university-roster">Reviewers: {reviewers.map((reviewer) => reviewer.displayName).join(', ')}</p>}
          {requests.length === 0 ? <div className="ecosystem-empty"><p className="block-kicker">QUEUE / CLEAR</p><h2>No requests awaiting review.</h2></div> : requests.map((request) => (
            <article className="review-card" key={request.id}>
              <div className="review-card-head"><div><p className="block-kicker">{request.studentName} / {request.certificationId ? 'CERTIFICATION' : 'PROJECT'}</p><h2>{request.projectTitle || request.certificationTitle}</h2></div><span className="verification-badge pending">Pending</span></div>
              <p>{request.projectDescription || request.certificationIssuer || 'Evidence submitted for review.'}</p>
              <div className="review-actions">{request.githubUrl && <a href={request.githubUrl} target="_blank" rel="noreferrer noopener">View project ↗</a>}{request.credentialUrl && <a href={request.credentialUrl} target="_blank" rel="noreferrer noopener">View credential ↗</a>}{request.evidenceData && <a href={request.evidenceData} download={request.evidenceName || 'credential-evidence'}>Download evidence ↗</a>}<button type="button" onClick={() => review(request.id, 'rejected')} disabled={busy}>Reject</button><button className="button button-primary" type="button" onClick={() => review(request.id, 'approved')} disabled={busy}>Approve credential</button></div>
            </article>
          ))}
        </section>
      ) : workspaceView === 'saved' ? (
        <section className="candidate-workspace"><div className="candidate-grid">{savedCandidates.length === 0 ? <div className="ecosystem-empty"><p className="block-kicker">SAVED / EMPTY</p><h2>No candidates saved yet.</h2></div> : savedCandidates.map((candidate) => <article className="candidate-card" key={candidate.id}><p className="block-kicker">{candidate.location || 'Location not added'}</p><h2>{candidate.displayName}</h2><p>{candidate.headline || 'Student or applicant portfolio'}</p><div className="candidate-actions"><span>Saved {new Date(candidate.savedAt).toLocaleDateString()}</span><button type="button" className="danger" onClick={() => removeSavedCandidate(candidate.id)}>Remove</button></div>{recruiterHasAnalytics && <label className="candidate-pipeline-stage">Talent pipeline<select value={candidate.pipelineStage || 'saved'} onChange={(event) => updateCandidateStage(candidate.id, event.target.value)}><option value="saved">Saved</option><option value="contacted">Contacted</option><option value="interview">Interview</option><option value="offer">Offer</option><option value="hired">Hired</option><option value="archived">Archived</option></select></label>}</article>)}</div></section>
      ) : (
        <section className="candidate-workspace">
          <form className="candidate-filters" onSubmit={submitSearch}>
            <label>Search<input value={filters.q} onChange={(event) => setFilters((current) => ({ ...current, q: event.target.value }))} placeholder="Skill or name" /></label>
            <label>Location<input value={filters.location} onChange={(event) => setFilters((current) => ({ ...current, location: event.target.value }))} placeholder="City or region" /></label>
            <label className="verified-filter"><input type="checkbox" checked={filters.verified} onChange={(event) => setFilters((current) => ({ ...current, verified: event.target.checked }))} />Verified only</label>
            <button className="button button-primary" type="submit" disabled={busy}>Search</button>
          </form>
          {recruiterHasAnalytics && <div className="recruiter-analytics"><span>{candidates.filter((candidate) => candidate.credenzaVerified).length} prioritized profiles</span><span>{candidates.reduce((total, candidate) => total + candidate.projects.filter((project) => ['admin_verified', 'mentor_verified', 'institution_verified'].includes(project.verificationStatus)).length, 0)} verified projects in results</span></div>}
          {recruiterHasAnalytics && comparedCandidates.length > 0 && <section className="candidate-comparison" aria-label="Candidate comparison"><div className="block-heading"><div><p className="block-kicker">RECRUITER / COMPARISON</p><h2>Compare candidates</h2></div><button type="button" className="dashboard-secondary" onClick={() => setCompareIds([])}>Clear</button></div><div className="candidate-comparison-grid">{comparedCandidates.map((candidate) => <article key={candidate.id}><h3>{candidate.displayName}</h3><p>{candidate.headline || 'No headline added'}</p><strong>{candidate.skills.length} skills · {candidate.projects.filter((project) => ['admin_verified', 'mentor_verified', 'institution_verified'].includes(project.verificationStatus)).length} verified projects</strong></article>)}</div></section>}
          <div className="candidate-grid">
            {candidates.length === 0 ? <div className="ecosystem-empty"><p className="block-kicker">SEARCH / READY</p><h2>No candidates found.</h2></div> : candidates.map((candidate) => (
              <article className="candidate-card" key={candidate.id}><p className="block-kicker">{candidate.location || 'Location not added'}{candidate.credenzaVerified ? ' / CREDENZA VERIFIED' : ''}</p><h2>{candidate.displayName}</h2><p>{candidate.headline || 'Student portfolio'}</p><div className="candidate-skills">{candidate.skills.slice(0, 5).map((skill) => <span key={`${candidate.id}-${skill.name}`}>{skill.name}</span>)}</div><div className="verified-project-list">{candidate.projects.filter((project) => ['admin_verified', 'mentor_verified', 'institution_verified'].includes(project.verificationStatus)).slice(0, 3).map((project) => <span key={project.id}>{project.title}</span>)}</div><div className="candidate-actions"><span>{candidate.projects.filter((project) => ['admin_verified', 'mentor_verified', 'institution_verified'].includes(project.verificationStatus)).length} verified projects</span><div>{recruiterHasAnalytics && <button type="button" onClick={() => toggleCompare(candidate.id)} disabled={!compareIds.includes(candidate.id) && compareIds.length >= 3}>{compareIds.includes(candidate.id) ? 'Comparing' : 'Compare'}</button>}<button type="button" onClick={() => saveCandidate(candidate.id)} disabled={candidate.saved}>{candidate.saved ? 'Saved' : 'Save candidate'}</button></div></div></article>
            ))}
          </div>
        </section>
      )}
      </>}
    </main>
  )
}
