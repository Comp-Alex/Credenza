import { useRef, useState } from 'react'
import { api } from '../api/client.js'
import { initials, isGithubUrl, safeHttpUrl } from '../utils/profileUtils.js'

export function BioCard({ profile, editMode, onChange, publicView = false }) {
  const photoUrl = profile.photoUrl?.startsWith('data:image/') ? profile.photoUrl : safeHttpUrl(profile.photoUrl)
  const fileInputRef = useRef(null)
  const [photoError, setPhotoError] = useState('')
  const hasPublicContent = Boolean(profile.displayName?.trim() || profile.headline?.trim() || profile.bio?.trim() || profile.location?.trim() || photoUrl)

  async function handlePhotoUpload(event) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhotoError('Choose a JPG, PNG, or WebP image.')
      event.target.value = ''
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError('Choose an image smaller than 5 MB.')
      event.target.value = ''
      return
    }

    try {
      const bitmap = await createImageBitmap(file)
      const scale = Math.min(1, 800 / Math.max(bitmap.width, bitmap.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      const context = canvas.getContext('2d')
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      bitmap.close()
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82)
      if (dataUrl.length > 900_000) {
        setPhotoError('This image could not be compressed small enough. Choose a smaller photo.')
        return
      }
      setPhotoError('')
      onChange({ photoUrl: dataUrl })
    } catch {
      setPhotoError('We could not read that photo. Try another image.')
    }
  }

  if (publicView && !editMode && !hasPublicContent) return null

  return (
    <section className="portfolio-block bio-card" id="about" aria-labelledby="bio-title">
      <p className="block-kicker">01 / THE PERSON</p>
      <div className="bio-content">
        <div className="bio-avatar">
          {photoUrl ? <img src={photoUrl} alt={`${profile.displayName || 'Profile'} portrait`} /> : <span aria-label="Profile photo placeholder">{initials(profile.displayName)}</span>}
        </div>
        <div className="bio-copy">
          {editMode ? (
            <div className="editor-fields">
              <label>Display name<input value={profile.displayName || ''} maxLength={80} onChange={(event) => onChange({ displayName: event.target.value })} /></label>
              <label>Headline<input value={profile.headline || ''} maxLength={120} onChange={(event) => onChange({ headline: event.target.value })} /></label>
              <label>Bio<textarea value={profile.bio || ''} maxLength={1600} rows={5} onChange={(event) => onChange({ bio: event.target.value })} /></label>
              <label>Location<input value={profile.location || ''} maxLength={100} onChange={(event) => onChange({ location: event.target.value })} /></label>
              <label className="photo-upload-field">Profile photo
                <span className="photo-upload-preview">{photoUrl ? <img src={photoUrl} alt="Selected profile preview" /> : <span>{initials(profile.displayName)}</span>}</span>
                <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoUpload} />
                <button type="button" className="photo-upload-action" onClick={() => fileInputRef.current?.click()}>{photoUrl ? 'Change photo' : 'Upload photo'}</button>
                {photoError && <span className="field-error" role="alert">{photoError}</span>}
              </label>
            </div>
          ) : (
            <>
              <h2 id="bio-title">{profile.displayName?.trim() || 'About'}<span className="bio-period">.</span></h2>
              {profile.verificationBadge && <p className="portfolio-verification-badge">{profile.verificationBadge}</p>}
              {profile.headline?.trim() && <p className="bio-headline">{profile.headline}</p>}
              {profile.bio?.trim() && <p className="bio-description">{profile.bio}</p>}
              {profile.location && <p className="bio-location">{profile.location}</p>}
            </>
          )}
        </div>
      </div>
    </section>
  )
}

export function ProjectGrid({ projects = [], editMode, onProjectChange, onAddProject, onRemoveProject, onRequestVerification, publicView = false, verificationEnabled = false, list = false }) {
  const displayProjects = publicView
    ? projects.filter((project) => [project.title, project.description, project.screenshotUrl, project.githubUrl].some((value) => typeof value === 'string' && value.trim()))
    : projects

  if (publicView && displayProjects.length === 0) return null

  async function handleScreenshotUpload(event, index) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      onProjectChange(index, { screenshotError: 'Choose a JPG, PNG, or WebP image.' })
      event.target.value = ''
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      onProjectChange(index, { screenshotError: 'Choose an image smaller than 5 MB.' })
      event.target.value = ''
      return
    }
    try {
      const bitmap = await createImageBitmap(file)
      const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      bitmap.close()
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82)
      if (dataUrl.length > 900_000) {
        onProjectChange(index, { screenshotError: 'This image could not be compressed small enough.' })
        return
      }
      onProjectChange(index, { screenshotUrl: dataUrl, screenshotError: '' })
    } catch {
      onProjectChange(index, { screenshotError: 'We could not read that screenshot.' })
    }
  }

  return (
    <section className={`portfolio-block project-grid-block${list ? ' project-list-layout' : ''}`} id="projects" aria-labelledby="portfolio-projects-title">
      <div className="block-heading"><div><p className="block-kicker">02 / SELECTED WORK</p><h2 id="portfolio-projects-title">Projects<span className="bio-period">.</span></h2></div>{editMode && <button className="small-action" type="button" onClick={onAddProject}>+ Add project</button>}</div>
      <div className="editable-project-grid">
        {projects.length === 0 && !publicView && <p className="empty-content">Your next project can start here.</p>}
        {displayProjects.map((project, index) => {
          const screenshotUrl = project.screenshotUrl?.startsWith('data:image/') ? project.screenshotUrl : safeHttpUrl(project.screenshotUrl)
          const githubUrl = isGithubUrl(project.githubUrl) ? safeHttpUrl(project.githubUrl) : ''
          return (
            <article className="editable-project" key={project.id || index}>
              {screenshotUrl ? <img className="project-screenshot" src={screenshotUrl} alt={`${project.title || 'Project'} screenshot`} loading="lazy" /> : !publicView && <div className="project-placeholder" aria-hidden="true"><span>PROJECT / {String(index + 1).padStart(2, '0')}</span><i /></div>}
              {editMode ? (
                <div className="editor-fields project-editor">
                  <label>Title<input value={project.title || ''} maxLength={100} onChange={(event) => onProjectChange(index, { title: event.target.value })} /></label>
                  <label>Description<textarea value={project.description || ''} maxLength={600} rows={3} onChange={(event) => onProjectChange(index, { description: event.target.value })} /></label>
                  <label>GitHub URL<input type="url" value={project.githubUrl || ''} maxLength={500} placeholder="https://github.com/…" onChange={(event) => onProjectChange(index, { githubUrl: event.target.value })} /></label>
                  <label className="project-screenshot-upload">Project screenshot
                    <span className="project-screenshot-preview">{project.screenshotUrl?.startsWith('data:image/') ? <img src={project.screenshotUrl} alt="Selected project screenshot" /> : <span>Upload preview</span>}</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => handleScreenshotUpload(event, index)} />
                    {project.screenshotError && <span className="field-error" role="alert">{project.screenshotError}</span>}
                  </label>
                  <button className="remove-action" type="button" onClick={() => onRemoveProject(index)}>Remove project</button>
                </div>
              ) : (
                <div className="editable-project-copy">
                  <div className="project-card-kicker"><span>PROJECT / {String(index + 1).padStart(2, '0')}</span>{project.verificationStatus && project.verificationStatus !== 'draft' && <span className={`verification-badge ${project.verificationStatus}`}>{project.verificationStatus === 'pending' ? 'Pending verification' : project.verificationStatus === 'mentor_verified' ? 'Mentor verified' : 'Institution verified'}</span>}</div>
                  {project.title?.trim() && <h3>{project.title}</h3>}
                  {project.description?.trim() && <p>{project.description}</p>}
                  <div className="project-card-actions">
                    {githubUrl && <a className="github-link" href={githubUrl} target="_blank" rel="noreferrer noopener">View on GitHub <span aria-hidden="true">↗</span></a>}
                    {!publicView && verificationEnabled && project.id && !['admin_verified', 'mentor_verified', 'institution_verified'].includes(project.verificationStatus) && <button className="verification-action" type="button" disabled={project.verificationStatus === 'pending'} onClick={() => onRequestVerification?.(index, project.id)}>{project.verificationStatus === 'pending' ? 'Requested' : 'Request verification'}</button>}
                  </div>
                </div>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}

export function CertificationsBlock({ certifications = [], editMode = false, publicView = false, draft = {}, onDraftChange, onFileChange, onAdd, onRemove, onRequestVerification, verificationEnabled = false }) {
  if (publicView && certifications.length === 0) return null

  return (
    <section className="portfolio-block certification-block" id="certifications" aria-labelledby="certifications-title">
      <div className="block-heading"><div><p className="block-kicker">04 / CREDENTIALS</p><h2 id="certifications-title">Certifications<span className="bio-period">.</span></h2></div></div>
      {editMode && <form className="editor-fields certification-editor" onSubmit={(event) => { event.preventDefault(); onAdd?.() }}>
        <label>Certification title<input value={draft.title || ''} maxLength={120} required onChange={(event) => onDraftChange({ title: event.target.value })} /></label>
        <label>Issuing organization<input value={draft.issuer || ''} maxLength={120} required onChange={(event) => onDraftChange({ issuer: event.target.value })} /></label>
        <label>Credential link<input type="url" value={draft.credentialUrl || ''} maxLength={500} placeholder="https://" onChange={(event) => onDraftChange({ credentialUrl: event.target.value })} /></label>
        <label>Issued on<input type="date" value={draft.issuedOn || ''} onChange={(event) => onDraftChange({ issuedOn: event.target.value })} /></label>
        <label>Expires on<input type="date" value={draft.expiresOn || ''} onChange={(event) => onDraftChange({ expiresOn: event.target.value })} /></label>
        <label>Evidence file (PDF, JPG, PNG, WebP)<input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={onFileChange} /></label>
        {draft.evidenceName && <p className="certification-file-name">{draft.evidenceName}</p>}
        <button className="small-action" type="submit">Add certification</button>
      </form>}
      {editMode && !verificationEnabled && <p className="empty-content">Certification uploads are free. Verification is available with Credenza Verified or a subscribed university.</p>}
      <div className="certification-list">
        {certifications.length === 0 && !publicView && !editMode && <p className="empty-content">No certifications added yet.</p>}
        {certifications.map((certification) => {
          const credentialUrl = safeHttpUrl(certification.credentialUrl)
          const verified = ['admin_verified', 'mentor_verified', 'institution_verified'].includes(certification.verificationStatus)
          return <article className="certification-item" key={certification.id}>
            <div><p className="block-kicker">{certification.issuer}</p><h3>{certification.title}</h3><p>{certification.issuedOn ? `Issued ${certification.issuedOn}` : ''}{certification.expiresOn ? ` · Expires ${certification.expiresOn}` : ''}</p></div>
            {certification.verificationStatus && certification.verificationStatus !== 'draft' && <span className={`verification-badge ${certification.verificationStatus}`}>{verified ? certification.verificationStatus.replace('_', ' ') : certification.verificationStatus}</span>}
            {credentialUrl && <a href={credentialUrl} target="_blank" rel="noreferrer noopener">View credential ↗</a>}
            {editMode && certification.verificationStatus === 'draft' && <div className="certification-actions">{verificationEnabled && <button className="verification-action" type="button" onClick={() => onRequestVerification?.(certification.id)}>Request verification</button>}<button className="remove-action" type="button" onClick={() => onRemove?.(certification.id)}>Remove</button></div>}
          </article>
        })}
      </div>
    </section>
  )
}

export function SkillTags({ skills = [], editMode, onSkillChange, onAddSkill, onRemoveSkill, publicView = false }) {
  if (publicView && skills.length === 0) return null

  return (
    <section className="portfolio-block skill-tags-block" id="skills" aria-labelledby="portfolio-skills-title">
      <div className="block-heading"><div><p className="block-kicker">03 / WHAT I BRING</p><h2 id="portfolio-skills-title">Skills<span className="bio-period">.</span></h2></div>{editMode && <button className="small-action" type="button" onClick={onAddSkill}>+ Add skill</button>}</div>
      <div className="skill-tag-list">
        {skills.length === 0 && !publicView && <p className="empty-content">Add the skills you want people to remember.</p>}
        {skills.map((skill, index) => <div className="profile-skill" key={skill.id || index}>
          {editMode ? <div className="skill-editor"><label>Skill<input value={skill.name || ''} maxLength={50} onChange={(event) => onSkillChange(index, { name: event.target.value })} /></label><label>Level<input type="number" min="0" max="100" value={skill.level ?? 70} onChange={(event) => onSkillChange(index, { level: Math.max(0, Math.min(100, Number(event.target.value))) })} /></label><button className="remove-action" type="button" aria-label={`Remove ${skill.name || 'skill'}`} onClick={() => onRemoveSkill(index)}>×</button></div> : <><div className="skill-tag-label"><span>{skill.name}</span><span>{Math.max(0, Math.min(100, Number(skill.level) || 0))}%</span></div><div className="skill-meter" role="meter" aria-label={`${skill.name} proficiency`} aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.max(0, Math.min(100, Number(skill.level) || 0))}><span style={{ width: `${Math.max(0, Math.min(100, Number(skill.level) || 0))}%` }} /></div></>}
        </div>)}
      </div>
    </section>
  )
}

export function ContactForm({ sectionId = 'contact', editMode = false, profile = null, onChange = null, publicView = false, kicker = '04 / SAY HELLO' }) {
  const [values, setValues] = useState({ name: '', email: '', message: '' })
  const [status, setStatus] = useState({ type: '', message: '' })
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    const message = String(formData.get('message') || '').trim()
    const email = String(formData.get('email') || '').trim()
    if (message.length < 10 || message.length > 3000 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setStatus({ type: 'error', message: 'Add a valid email and a message between 10 and 3,000 characters.' })
      return
    }

    setBusy(true)
    setStatus({ type: '', message: '' })
    try {
      await api.contact.send({ name: String(formData.get('name') || '').trim(), email, message, recipientEmail: publicView && profile?.contactEmail ? profile.contactEmail : '2320633@ub.edu.ph', ...(publicView && profile?.id ? { recipientUserId: profile.id } : {}) })
      setValues({ name: '', email: '', message: '' })
      setStatus({ type: 'success', message: 'Message received. Thanks for reaching out.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="portfolio-block contact-form-block" id={sectionId || undefined} aria-labelledby="portfolio-contact-title">
      {kicker && <p className="block-kicker">{kicker}</p>}<h2 id="portfolio-contact-title">Start a conversation<span className="bio-period">.</span></h2>
      {editMode && <div className="editor-fields contact-email-editor"><label>Public contact email<input type="email" value={profile?.contactEmail || ''} maxLength={254} placeholder="you@example.com" onChange={(event) => onChange?.({ contactEmail: event.target.value })} /></label></div>}
      {publicView && !editMode && profile?.contactEmail && <p className="public-contact-email"><a href={`mailto:${profile.contactEmail}`}>{profile.contactEmail}</a></p>}
      <form className="contact-form" onSubmit={handleSubmit} noValidate>
        <label>Your name<input name="name" autoComplete="name" maxLength={80} value={values.name} onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))} /></label>
        <label>Email<input name="email" type="email" autoComplete="email" maxLength={254} required value={values.email} onChange={(event) => setValues((current) => ({ ...current, email: event.target.value }))} /></label>
        <label className="contact-message-field">Message<textarea name="message" minLength={10} maxLength={3000} rows={4} required value={values.message} onChange={(event) => setValues((current) => ({ ...current, message: event.target.value }))} /></label>
        <div className="contact-submit-row"><button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send message'}<span aria-hidden="true">↗</span></button><p className={`form-status ${status.type}`} role={status.type === 'error' ? 'alert' : 'status'} aria-live="polite">{status.message}</p></div>
      </form>
    </section>
  )
}