import { useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { validateProfile } from '../utils/profileUtils.js'
import { TemplateA, TemplateB, TemplateSwitcher } from './Templates.jsx'

function makeEmptyProfile(user, profile = {}) {
  return {
    displayName: profile.displayName || user.displayName || '',
    headline: profile.headline || '',
    bio: profile.bio || '',
    location: profile.location || '',
    photoUrl: profile.photoUrl || '',
    contactEmail: profile.contactEmail || user.email || '',
    templateName: profile.template?.name || profile.templateName || 'Canvas',
    projects: Array.isArray(profile.projects) ? profile.projects : [],
    skills: Array.isArray(profile.skills) ? profile.skills : [],
  }
}

export default function UserDashboard({ user, initialProfile, onBack, onLogout }) {
  const [savedProfile, setSavedProfile] = useState(() => makeEmptyProfile(user, initialProfile))
  const [profile, setProfile] = useState(() => makeEmptyProfile(user, initialProfile))
  const [template, setTemplate] = useState(() => (initialProfile?.template?.name || initialProfile?.templateName) === 'Index' ? 'index' : 'canvas')
  const [editMode, setEditMode] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState({ type: '', message: '' })
  const [certifications, setCertifications] = useState([])
  const [certificationDraft, setCertificationDraft] = useState({ title: '', issuer: '', issuedOn: '', expiresOn: '', credentialUrl: '', evidenceData: '', evidenceName: '' })
  const [subscription, setSubscription] = useState(null)
  const [verificationHistory, setVerificationHistory] = useState([])
  const [subscriptionBusy, setSubscriptionBusy] = useState(false)

  useEffect(() => {
    let active = true
    Promise.allSettled([api.certifications.list(), api.subscriptions.current(), api.verification.history()]).then((results) => {
      if (!active) return
      if (results[0].status === 'fulfilled') setCertifications(results[0].value.certifications || [])
      if (results[1].status === 'fulfilled') setSubscription(results[1].value.subscription)
      if (results[2].status === 'fulfilled') setVerificationHistory(results[2].value.history || [])
    })
    return () => { active = false }
  }, [])

  function updateProfile(patch) {
    setProfile((current) => ({ ...current, ...patch }))
    setStatus({ type: '', message: '' })
  }

  function updateProject(index, patch) {
    setProfile((current) => ({
      ...current,
      projects: current.projects.map((project, projectIndex) => projectIndex === index ? { ...project, ...patch } : project),
    }))
    setStatus({ type: '', message: '' })
  }

  function updateSkill(index, patch) {
    setProfile((current) => ({
      ...current,
      skills: current.skills.map((skill, skillIndex) => skillIndex === index ? { ...skill, ...patch } : skill),
    }))
    setStatus({ type: '', message: '' })
  }

  function addProject() {
    setProfile((current) => ({ ...current, projects: [...current.projects, { title: '', description: '', githubUrl: '', screenshotUrl: '' }] }))
  }

  function addSkill() {
    setProfile((current) => ({ ...current, skills: [...current.skills, { name: '', level: 70 }] }))
  }

  function removeProject(index) {
    setProfile((current) => ({ ...current, projects: current.projects.filter((_, projectIndex) => projectIndex !== index) }))
  }

  function removeSkill(index) {
    setProfile((current) => ({ ...current, skills: current.skills.filter((_, skillIndex) => skillIndex !== index) }))
  }

  function cancelEditing() {
    setProfile(savedProfile)
    setEditMode(false)
    setStatus({ type: '', message: '' })
  }

  async function requestVerification(index, projectId) {
    try {
      const result = await api.projects.requestVerification(projectId)
      setProfile((current) => ({
        ...current,
        projects: current.projects.map((project, projectIndex) => projectIndex === index ? { ...project, verificationStatus: result.project.verificationStatus } : project),
      }))
      setStatus({ type: 'success', message: 'Verification has been requested.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    }
  }

  async function addCertification() {
    if (!certificationDraft.credentialUrl && !certificationDraft.evidenceData) {
      setStatus({ type: 'error', message: 'Add a credential link or upload its evidence.' })
      return
    }
    try {
      const result = await api.certifications.create(certificationDraft)
      setCertifications((current) => [result.certification, ...current])
      setCertificationDraft({ title: '', issuer: '', issuedOn: '', expiresOn: '', credentialUrl: '', evidenceData: '', evidenceName: '' })
      setStatus({ type: 'success', message: 'Certification added to your portfolio.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    }
  }

  function readCertificationEvidence(event) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 700 * 1024) {
      setStatus({ type: 'error', message: 'Choose a PDF, JPG, PNG, or WebP file under 700 KB.' })
      event.target.value = ''
      return
    }
    const reader = new FileReader()
    reader.onload = () => setCertificationDraft((current) => ({ ...current, evidenceData: String(reader.result), evidenceName: file.name.slice(0, 160) }))
    reader.onerror = () => setStatus({ type: 'error', message: 'We could not read that file. Try another one.' })
    reader.readAsDataURL(file)
  }

  async function requestCertificationVerification(certificationId) {
    try {
      const result = await api.certifications.requestVerification(certificationId)
      setCertifications((current) => current.map((certification) => certification.id === certificationId ? { ...certification, verificationStatus: result.certification.verificationStatus } : certification))
      const historyResult = await api.verification.history()
      setVerificationHistory(historyResult.history || [])
      setStatus({ type: 'success', message: 'Certification verification has been requested.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    }
  }

  async function removeCertification(certificationId) {
    try {
      await api.certifications.remove(certificationId)
      setCertifications((current) => current.filter((certification) => certification.id !== certificationId))
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    }
  }

  async function requestSubscription(planCode) {
    setSubscriptionBusy(true)
    try {
      await api.subscriptions.request(planCode)
      const result = await api.subscriptions.current()
      setSubscription(result.subscription)
      const expiry = result.subscription?.individual?.currentPeriodEnd
      setStatus({ type: 'success', message: expiry ? `Prototype Credenza Verified is active until ${new Date(expiry).toLocaleDateString()}. No payment was collected.` : 'Credenza Verified is active.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setSubscriptionBusy(false)
    }
  }

  function selectTemplate(value) {
    setTemplate(value)
    setProfile((current) => ({ ...current, templateName: value === 'index' ? 'Index' : 'Canvas' }))
    setStatus({ type: '', message: '' })
  }

  async function copyPortfolioLink() {
    const link = `${window.location.origin}/portfolio/${user.id}`
    try {
      await navigator.clipboard.writeText(link)
      setStatus({ type: 'success', message: 'Shareable portfolio link copied.' })
    } catch {
      setStatus({ type: 'error', message: `Copy this portfolio link: ${link}` })
    }
  }

  async function saveProfile() {
    const validationMessage = validateProfile(profile)
    if (validationMessage) {
      setStatus({ type: 'error', message: validationMessage })
      return
    }

    setBusy(true)
    setStatus({ type: '', message: '' })
    try {
      const result = await api.profile.update({ ...profile, templateName: template === 'index' ? 'Index' : 'Canvas' })
      const nextProfile = makeEmptyProfile(user, result?.profile || profile)
      setProfile(nextProfile)
      setSavedProfile(nextProfile)
      setTemplate(nextProfile.templateName === 'Index' ? 'index' : 'canvas')
      setEditMode(false)
      setStatus({ type: 'success', message: 'Your portfolio is up to date.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setBusy(false)
    }
  }

  const templateProps = {
    profile,
    editMode,
    onChange: updateProfile,
    onProjectChange: updateProject,
    onAddProject: addProject,
    onRemoveProject: removeProject,
    onSkillChange: updateSkill,
    onAddSkill: addSkill,
    onRemoveSkill: removeSkill,
    onRequestVerification: requestVerification,
    certifications,
    certificationDraft,
    onCertificationDraftChange: (patch) => setCertificationDraft((current) => ({ ...current, ...patch })),
    onCertificationFileChange: readCertificationEvidence,
    onAddCertification: addCertification,
    onRemoveCertification: removeCertification,
    onRequestCertificationVerification: requestCertificationVerification,
    verificationEnabled: Boolean(subscription?.verification?.enabled),
  }
  const ActiveTemplate = template === 'canvas' ? TemplateA : TemplateB

  return (
    <main className="dashboard-page" aria-labelledby="dashboard-title">
      <div className="dashboard-toolbar">
        <div className="dashboard-title-group"><p className="block-kicker">YOUR CREDENZA / STUDIO</p><h1 id="dashboard-title">{user.displayName || 'Your portfolio'}<span className="bio-period">.</span></h1></div>
        <div className="dashboard-controls">
          <div className="dashboard-mode" role="group" aria-label="Portfolio editing mode">
            <button type="button" className={!editMode ? 'is-selected' : ''} aria-pressed={!editMode} onClick={() => setEditMode(false)}>Preview</button>
            <button type="button" className={editMode ? 'is-selected' : ''} aria-pressed={editMode} onClick={() => setEditMode(true)}>Edit</button>
          </div>
          <TemplateSwitcher value={template} onChange={selectTemplate} />
          {editMode ? <><button className="dashboard-secondary" type="button" onClick={cancelEditing} disabled={busy}>Cancel</button><button className="button button-primary" type="button" onClick={saveProfile} disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button></> : <><button className="dashboard-secondary" type="button" onClick={copyPortfolioLink}>Share portfolio</button><button className="dashboard-secondary" type="button" onClick={onBack}>Public page</button></>}
          <button className="dashboard-logout" type="button" onClick={onLogout}>Log out</button>
        </div>
      </div>
      {status.message && <p className={`dashboard-status ${status.type}`} role={status.type === 'error' ? 'alert' : 'status'} aria-live="polite">{status.message}</p>}
      <section className="subscription-access" aria-label="Portfolio and verification subscription">
        <div><p className="block-kicker">PORTFOLIO / FREE</p><h2>Portfolio creation is free.</h2><p>Profile, skills, projects, certifications, public sharing, and both templates are included.</p></div>
        <div className="subscription-entitlement"><span>Verification access</span><strong>{subscription?.verification?.sponsoredBy ? `Partner university: ${subscription.verification.sponsoredBy}` : subscription?.individual?.name ? `${subscription.individual.name}${subscription.individual.isPrototype ? ' · Prototype' : ''}` : 'Not active'}</strong>{subscription?.verification?.sponsoredBy && <small>Included through your university subscription.</small>}{subscription?.individual?.currentPeriodEnd && <small>Access through {new Date(subscription.individual.currentPeriodEnd).toLocaleDateString()}.</small>}</div>
        {!subscription?.verification?.enabled && subscription?.latestRequest?.status === 'pending' && <p className="subscription-pending">{subscription.latestRequest.planCode} request awaiting review</p>}
        {!subscription?.verification?.enabled && subscription?.latestRequest?.status !== 'pending' && <div className="subscription-actions"><button type="button" className="button button-primary" disabled={subscriptionBusy} onClick={() => requestSubscription('credenza-verified-monthly')}>Credenza Verified · ₱99/month</button><button type="button" className="dashboard-secondary" disabled={subscriptionBusy} onClick={() => requestSubscription('credenza-verified-annual')}>₱999/year</button></div>}
      </section>
      <div className="dashboard-workspace">
        <nav className="dashboard-sidebar" aria-label="Portfolio sections">
          <a href="#about"><span>01</span>Bio</a>
          <a href="#projects"><span>02</span>Projects</a>
          <a href="#skills"><span>03</span>Skills</a>
          <a href="#certifications"><span>04</span>Certifications</a>
          <a href="#contact"><span>05</span>Contact</a>
        </nav>
        <div className={`dashboard-preview${editMode ? ' is-editing' : ''}`} aria-busy={busy}>
          <ActiveTemplate {...templateProps} />
        </div>
      </div>
      {verificationHistory.length > 0 && <section className="verification-history"><div className="block-heading"><div><p className="block-kicker">CREDENZA / REVIEW RECORD</p><h2>Verification history</h2></div></div>{verificationHistory.map((item) => <article key={item.id}><div><strong>{item.projectTitle || item.certificationTitle || 'Evidence'}</strong><span className={`verification-badge ${item.status}`}>{item.status}</span></div><p>{item.reviewNotes || `Submitted for ${item.reviewChannel} review.`}</p><small>{item.reviewerName ? `Reviewed by ${item.reviewerName} · ` : ''}{new Date(item.requestedAt).toLocaleDateString()}</small></article>)}</section>}
    </main>
  )
}