import { useEffect, useState } from 'react'
import { api } from '../api/client.js'

export default function EcosystemWorkspace({ user, onBack, onLogout }) {
  const isUniversity = ['mentor', 'university', 'admin'].includes(user.role)
  const canManageReviewers = ['university', 'admin'].includes(user.role)
  const [requests, setRequests] = useState([])
  const [candidates, setCandidates] = useState([])
  const [savedCandidates, setSavedCandidates] = useState([])
  const [workspaceView, setWorkspaceView] = useState('search')
  const [filters, setFilters] = useState({ q: '', location: '', verified: false })
  const [status, setStatus] = useState({ type: '', message: '' })
  const [busy, setBusy] = useState(false)
  const [subscription, setSubscription] = useState(null)
  const [universityPlans, setUniversityPlans] = useState([])
  const [universityPlanCode, setUniversityPlanCode] = useState('')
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
          const planResult = await api.subscriptions.plans()
          const availablePlans = (planResult.plans || []).filter((plan) => plan.audience === 'university' && plan.availableForSignup)
          if (active) {
            setUniversityPlans(availablePlans)
            setUniversityPlanCode((current) => current || availablePlans[0]?.code || '')
          }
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

  async function requestUniversityPlan(event) {
    event.preventDefault()
    setBusy(true)
    setStatus({ type: '', message: '' })
    try {
      await api.subscriptions.request(universityPlanCode, organizationName.trim())
      const result = await api.subscriptions.current()
      setSubscription(result.subscription)
      setOrganizationName('')
      setStatus({ type: 'success', message: 'Your university plan request was sent for admin review.' })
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

      {isUniversity && <nav className="workspace-section-nav" aria-label="University workspace sections"><a href="#university-overview">Overview</a><a href="#university-review">Review queue</a><a href="#university-people">People</a></nav>}

      {!hasOrganizationPlan ? (
        <section className="organization-subscription-gate">
          <p className="block-kicker">CREDENZA / {isUniversity ? 'UNIVERSITY' : 'RECRUITER'} PLAN</p>
          <h2>{isUniversity ? 'University plans are available.' : 'Recruiter plans are coming soon.'}</h2>
          <p>{isUniversity ? 'Request an institution plan to activate verification, reviewer accounts, and sponsored student access.' : 'Candidate search, verification filters, comparison, and pipeline tools are planned for recruiter subscriptions.'}</p>
          {subscription?.latestRequest?.status === 'pending' ? <p className="subscription-pending">{subscription.latestRequest.planCode} request awaiting review</p> : isUniversity && user.role === 'university' ? universityPlans.length > 0 ? <form className="university-enrollment-form organization-plan-request" onSubmit={requestUniversityPlan}><label>University plan<select value={universityPlanCode} onChange={(event) => setUniversityPlanCode(event.target.value)} required>{universityPlans.map((plan) => <option key={plan.code} value={plan.code}>{plan.name} · {plan.amountMinor === null ? 'Negotiable' : `₱${(plan.amountMinor / 100).toLocaleString('en-PH')}/year`}</option>)}</select></label><label>Institution name<input value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} minLength={2} maxLength={160} required /></label><button className="button button-primary" type="submit" disabled={busy || !universityPlanCode}>{busy ? 'Submitting…' : 'Request plan'}</button></form> : <p className="subscription-pending">No university plans are open for requests right now.</p> : isUniversity ? <small>Plan requests can be submitted by university accounts. Ask your university administrator to request a plan.</small> : <div className="organization-plan-options">{[{ name: 'Basic Recruiter', price: '₱15,000/year' }, { name: 'Professional Recruiter', price: '₱35,000/year' }, { name: 'Enterprise Recruiter', price: 'Negotiable' }].map((plan) => <article key={plan.name}><strong>{plan.name}</strong><span>{plan.price}</span><small>Coming soon</small></article>)}</div>}
          {isUniversity && user.role === 'university' && subscription?.latestRequest?.status !== 'pending' && <small>Requests are reviewed by Credenza administrators. Payment arrangements are handled separately.</small>}
          {!isUniversity && <small>Plan enrollment is not open yet.</small>}
        </section>
      ) : <>
      {isUniversity && <section id="university-overview" className="ecosystem-role-summary workspace-summary"><article><span>Pending requests</span><strong>{requests.length}</strong></article><article><span>Verified institution badge</span><strong>Active</strong></article><article><span>Enrolled students</span><strong>{students.length}</strong></article></section>}
      {isUniversity && universityHasReports && universityAnalytics && <section className="ecosystem-role-summary"><article><span>Verified projects</span><strong>{universityAnalytics.verifiedProjectCount}</strong></article><article><span>Verified certifications</span><strong>{universityAnalytics.verifiedCertificationCount}</strong></article><article><span>Students with verified evidence</span><strong>{universityAnalytics.studentsWithVerifiedEvidence}</strong></article></section>}
      {!isUniversity && recruiterHasAnalytics && <section className="ecosystem-role-summary"><article><span>Search results</span><strong>{candidates.length}</strong></article><article><span>Credenza Verified</span><strong>{candidates.filter((candidate) => candidate.credenzaVerified).length}</strong></article><article><span>Saved pipeline</span><strong>{savedCandidates.length}</strong></article></section>}
      {isUniversity ? (
        <section id="university-review" className="review-queue">
          <div id="university-people" className="university-people-panel">
          <form className="university-enrollment-form" onSubmit={enrollStudent}><label>Enroll student by account email<input type="email" value={studentEmail} required onChange={(event) => setStudentEmail(event.target.value)} placeholder="student@example.edu" /></label><button className="button button-primary" type="submit" disabled={busy}>Enroll student</button></form>
          {canManageReviewers && <form className="university-enrollment-form" onSubmit={addReviewer}><label>Add reviewer account by email<input type="email" value={reviewerEmail} required onChange={(event) => setReviewerEmail(event.target.value)} placeholder="reviewer@university.edu" /></label><button className="button button-primary" type="submit" disabled={busy}>Add reviewer</button></form>}
          {students.length > 0 && <p className="university-roster">Students receive verification through your active university subscription: {students.map((student) => student.displayName).join(', ')}</p>}
          {canManageReviewers && reviewers.length > 0 && <p className="university-roster">Reviewers: {reviewers.map((reviewer) => reviewer.displayName).join(', ')}</p>}
          </div>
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
